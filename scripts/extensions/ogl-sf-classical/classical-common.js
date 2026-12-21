// What the classical SF sheet's two pages (classical-create.html, classical-play.html) share:
// the server calls, the character as they read it (the UPP, careers and their rank titles,
// skills, equipment, the creation history), the pause form and the file buttons. Each page
// defines `render(view)`.
//
// A classic script: its functions are the pages' (they call them), and the pages re-render their
// forms, replacing each handler (`onclick`), on every view.
/* oxlint-disable no-unused-vars, unicorn/prefer-add-event-listener */

const PACK = 'ogl-sf-classical';
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
const local = (id) => String(id ?? '').replace(/^[^:]+:/, '');
const qid = (id) => (String(id).includes(':') ? id : `${PACK}:${id}`);
let DATA = { items: {}, law: {}, connections: [], world: [], animal: {} };

async function api(path, body) {
  const res = await fetch(
    path,
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : await res.text();
  if (!res.ok) throw new Error(data.error || data || res.statusText);
  return data;
}
const flash = (text, kind = 'ok') =>
  ($('messages').innerHTML = text ? `<div class="msg ${kind}">${esc(text)}</div>` : '');
async function call(path, body) {
  try {
    const v = await api(path, body);
    render(v);
    return v;
  } catch (e) {
    flash(e.message, 'err');
  }
}
const item = (id) => DATA.items[qid(id)] ?? { fields: {}, name: local(id), type: '' };

// The pseudo-hexadecimal digit of a characteristic in the Universal Persona Profile (no I, no O).
const HEX = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CHARS = [
  ['str', 'Str'],
  ['dex', 'Dex'],
  ['end', 'End'],
  ['int', 'Int'],
  ['edu', 'Edu'],
  ['soc', 'Soc'],
];
// The creation history's entries ("3:mishap-2": the term, then what happened).
const HISTORY = {
  'mishap-1': 'Mishap: injured',
  'mishap-2': 'Mishap: honorably discharged',
  'mishap-3': 'Mishap: honorably discharged after a legal battle (Cr10,000 of debt)',
  'mishap-4': 'Mishap: dishonorably discharged, no benefits',
  'mishap-5': 'Mishap: dishonorably discharged after four years in prison, no benefits',
  'mishap-6': 'Mishap: medically discharged',
  'injury-1': 'Injury: nearly killed',
  'injury-2': 'Injury: severely injured',
  'injury-3': 'Injury: missing eye or limb',
  'injury-4': 'Injury: scarred',
  'injury-5': 'Injury: injured',
  'injury-6': 'Injury: lightly injured',
  crisis: 'Crisis: medical care paid for, qualifications fail from now on',
};

/** The character of a view as the pages show it. */
function sheetOf(v) {
  const raw = (k) => v.values?.[qid(k)];
  const val = (k) => {
    const x = raw(k);
    return x === undefined || x === null ? '' : x;
  };
  const ch = v.character ?? {};
  const feats = ch.features ?? [];
  const inv = ch.inventory ?? [];
  const ofType = (list, type) => list.filter((c) => item(c.item).type === type);
  // An animal's Education is its Instinct, its Social Standing its Pack.
  const isAnimal = !!val('animal.kind') && val('animal.kind') !== 'none';
  const chars = CHARS.map(([k, label]) => ({
    k,
    label: isAnimal && k === 'edu' ? 'Ins' : isAnimal && k === 'soc' ? 'Pack' : label,
    score: Number(val(`characteristics.${k}.score`)) || 0,
    dm: Number(val(`characteristics.${k}.dm`)) || 0,
    damage: Number(val(`characteristics.${k}.damage`)) || 0,
  }));
  const species = ofType(feats, 'species')[0];
  return {
    val,
    raw,
    chars,
    upp: chars.map((c) => HEX[Math.max(0, Math.min(HEX.length - 1, c.score))]).join(''),
    species: species ? item(species.item).name : '',
    // A robot or drone's sheet: its model, from robot.model (an item id).
    robot: val('robot.model') ? item(val('robot.model')).name : '',
    // An animal's sheet (animal.kind).
    animal: isAnimal,
    // A vehicle design's sheet (design.active).
    design: val('design.active') === true,
    shipDesign: val('shipDesign.active') === true,
    careers: ofType(feats, 'career').map((c) => {
      const it = item(c.item);
      const rank = c.state?.rank ?? 0;
      return {
        id: c.id,
        item: c.item,
        name: it.name,
        rank,
        title: it.ranks?.[rank] ?? '',
        terms: c.state?.terms ?? 0,
        noBenefits: !!c.state?.noBenefits,
      };
    }),
    skills: ofType(feats, 'skill')
      .map((c) => ({ id: c.id, item: c.item, name: item(c.item).name, level: c.state?.level ?? 0 }))
      .toSorted((a, b) => a.name.localeCompare(b.name)),
    traits: ofType(feats, 'alienTrait').map((c) => item(c.item).name),
    talents: ofType(feats, 'psionicTalent').map((c) => ({
      id: c.id,
      item: c.item,
      name: item(c.item).name,
      level: c.state?.level ?? 0,
    })),
    inventory: inv.map((c) => ({
      id: c.id,
      item: c.item,
      type: item(c.item).type,
      name: item(c.item).name,
      quantity: c.quantity ?? 1,
      equipped: !!c.equipped,
      accessories: (c.state?.accessories ?? []).map((a) => item(a).name),
      state: c.state ?? {},
    })),
    history: (raw('char.history') ?? []).map((h) => {
      const [term, code] = String(h).split(':');
      return `Term ${term}: ${HISTORY[code] ?? code}`;
    }),
  };
}

const signed = (n) => (Number(n) >= 0 ? '+' : '') + n;
/** The six characteristics (and Psionic Strength once tested): score, DM, damage. */
function renderChars(c, clickable = false) {
  const cells = c.chars.map(
    (x) =>
      `<div${clickable ? ` class="click" data-char="${x.k}" title="A ${x.label} check"` : ''}><small>${x.label}</small><b>${x.score}</b><small>${signed(x.dm)}${x.damage ? ` · −${x.damage}` : ''}</small></div>`,
  );
  const tested = c.val('psi.tested') === true;
  cells.push(
    `<div><small>Psi</small><b>${tested ? esc(c.val('psi.current')) : '—'}</b><small>${tested ? `of ${esc(c.val('psi.max'))} · ${signed(c.val('psi.dm'))}` : 'untested'}</small></div>`,
  );
  return cells.join('');
}
function renderCareers(c) {
  return c.careers.length
    ? c.careers
        .map(
          (x) =>
            `<tr><td>${esc(x.name)}</td><td class="num">${esc(x.terms)} term(s)</td><td>${x.title ? esc(x.title) : ''} <span class="muted">rank ${esc(x.rank)}</span>${x.noBenefits ? ' <span class="muted">· no benefits</span>' : ''}</td></tr>`,
        )
        .join('')
    : '<tr><td class="muted">None yet.</td></tr>';
}
function renderSkills(c) {
  return c.skills.map((x) => `${esc(x.name)}-${esc(x.level)}`).join(', ');
}
const row = (label, value) => `<tr><td>${esc(label)}</td><td class="num">${esc(value)}</td></tr>`;
const cr = (n) => `Cr${Number(n || 0).toLocaleString('en')}`;
function renderMoney(c) {
  const yes = (k) => c.val(k) === true;
  const rows = [row('Cash', cr(c.val('money.cash')))];
  if (Number(c.val('money.debt'))) rows.push(row('Debt', cr(c.val('money.debt'))));
  if (Number(c.val('money.pension')))
    rows.push(row('Retirement pay (a year)', cr(c.val('money.pension'))));
  const passages = ['low', 'mid', 'high']
    .map((p) => [p, Number(c.val(`benefits.${p}Passages`)) || 0])
    .filter(([, n]) => n)
    .map(([p, n]) => `${n} ${p}`);
  if (passages.length) rows.push(row('Passages', passages.join(', ')));
  if (Number(c.val('benefits.shipShares')))
    rows.push(row('Ship shares', c.val('benefits.shipShares')));
  const other = [
    yes('benefits.explorersSociety') && "Explorers' Society",
    yes('benefits.courierVessel') && 'Courier vessel',
    yes('benefits.researchVessel') && 'Research vessel',
  ].filter(Boolean);
  if (other.length) rows.push(row('Benefits', other.join(', ')));
  if (Number(c.val('char.anagathicTerms')))
    rows.push(row('Terms on anagathics', c.val('char.anagathicTerms')));
  return rows.join('');
}

// The identity: free text, set as it is typed.
const IDENTITY = ['identity.name', 'identity.gender', 'char.homeworld'];
function identityRows(v) {
  const inputs = v.inputs.filter((i) => IDENTITY.includes(local(i.id)));
  inputs.sort((a, b) => IDENTITY.indexOf(local(a.id)) - IDENTITY.indexOf(local(b.id)));
  return inputs
    .map(
      (i) =>
        `<tr><td>${esc(i.label)}</td><td><input data-field="${esc(i.id)}" value="${esc(i.value)}"></td></tr>`,
    )
    .join('');
}
// The homeworld: its profile (UWP) as inputs, then the profile, law and trade codes it gives.
const HOMEWORLD = [
  'homeworld.starport',
  'homeworld.size',
  'homeworld.atmosphere',
  'homeworld.hydrographics',
  'homeworld.population',
  'homeworld.government',
  'homeworld.lawLevel',
  'homeworld.techLevel',
];
function homeworldLine(c, pre = 'homeworld') {
  const k = (f) => f.replace(/^homeworld\./, `${pre}.`);
  const d = (f) => HEX[Math.max(0, Math.min(HEX.length - 1, Number(c.val(k(f)) ?? 0)))];
  const uwp =
    String(c.val(k('homeworld.starport')) ?? '').toUpperCase() +
    HOMEWORLD.slice(1, 7).map(d).join('') +
    '-' +
    d('homeworld.techLevel');
  const law = DATA.law?.[c.raw(k('homeworld.law'))] ?? c.raw(k('homeworld.law'));
  const codes = (c.val(k('homeworld.tradeCodes')) ?? []).map(
    (x) => x[0].toUpperCase() + x.slice(1),
  );
  return `UWP <b>${esc(uwp)}</b>${law ? ` · ${esc(law)}` : ''}${codes.length ? ` · ${esc(codes.join(' '))}` : ''}`;
}
function homeworldRows(v, pre = 'homeworld') {
  return HOMEWORLD.map((k) =>
    v.inputs.find((i) => local(i.id) === k.replace(/^homeworld\./, `${pre}.`)),
  )
    .filter(Boolean)
    .map(
      (i) =>
        `<tr><td>${esc(i.label)}</td><td>${
          i.type === 'enum'
            ? `<select data-hw="${esc(i.id)}">${i.values.map((o) => `<option value="${esc(o.id)}" ${o.id === i.value ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`
            : `<input type="number" data-hw="${esc(i.id)}" data-num="1" value="${esc(i.value)}"${i.min !== undefined ? ` min="${i.min}"` : ''}${i.max !== undefined ? ` max="${i.max}"` : ''}>`
        }</td></tr>`,
    )
    .join('');
}
function bindHomeworld(v, el) {
  el.querySelectorAll('[data-hw]').forEach(
    (x) =>
      (x.onchange = () =>
        call('/api/set', {
          sid: v.sid,
          field: x.dataset.hw,
          value: x.dataset.num ? Number(x.value) : x.value,
        })),
  );
}
// A vehicle design (Vehicle Design System): its choices as inputs, then what they give and the
// design's problems.
const DESIGN = [
  'design.chassis',
  'design.open',
  'design.armor',
  'design.armorSteps',
  'design.reinforcedHull',
  'design.reinforcedStructure',
  'design.motive',
  'design.propulsion',
  'design.performance',
  'design.propulsionCode',
  'design.plant',
  'design.plantCode',
  'design.fuelHours',
  'design.animalStr',
  'design.animalWalk',
  'design.animalEnd',
  'design.gait',
  'design.windSpeed',
  'design.secondaryPropulsion',
  'design.jumpJets',
  'design.trailer',
  'design.control',
  'design.agilityMod',
  'design.environment',
  'design.openCargoBed',
  'design.openFrame',
  'design.selfSealing',
  'design.streamlined',
  'design.submersible',
  'design.hydrofoils',
  'design.wavePiercing',
  'design.electrostatic',
  'design.reflec',
  'design.stealth',
  'design.fuelEfficiency',
  'design.extraWheelPairs',
  'design.extraLegs',
  'design.offRoad',
  'design.tiltRotors',
  'design.autopilot',
  'design.comms',
  'design.commsType',
  'design.sensors',
  'design.underwaterSensors',
  'design.computer',
  'design.computerHardened',
  'design.lifeSupport',
  'design.lifeSupportPeople',
  'design.floats',
  'design.foldingWings',
  'design.galleyFull',
  'design.operatingTheater',
  'design.holdingTank',
  'design.hotTub',
  'design.refrigerated',
  'design.armStr',
  'design.armDex',
  'design.refuelingTons',
  'design.labDm',
  'design.labResearchers',
  'design.gunPorts',
  'design.ordnanceBay',
  'design.standard',
];
// The vehicle ammunition kinds (Vehicle Weapon Ammunition), for the rounds left.
const AMMO_KINDS = [
  ['artilleryGun', 'artillery gun'],
  ['autocannon', 'autocannon'],
  ['ballista', 'ballista'],
  ['gaussCannon', 'gauss cannon'],
  ['howitzer', 'howitzer'],
  ['machineGun', 'machine gun'],
  ['massDriver', 'mass driver'],
  ['mortar', 'mortar'],
  ['railgun', 'railgun'],
  ['rocketArtillery', 'rocket artillery'],
];
// The design's counted parts (accommodations, components), after its choices.
const DESIGN_FAMILIES = [
  'design.accommodation.',
  'design.component.',
  'design.ammo.',
  'design.missile.',
  'design.ordnance.',
];
function designRank(keys, x) {
  return keys.includes(local(x.id)) ? keys.indexOf(local(x.id)) : 999;
}
function designRows(v, keys = DESIGN, prefixes = DESIGN_FAMILIES) {
  const inputs = v.inputs.filter(
    (i) => keys.includes(local(i.id)) || prefixes.some((p) => local(i.id).startsWith(p)),
  );
  inputs.sort((a, b) => designRank(keys, a) - designRank(keys, b));
  return inputs
    .map(
      (i) =>
        `<tr><td>${esc(i.label)}</td><td>${
          i.type === 'enum'
            ? `<select data-dz="${esc(i.id)}">${i.values.map((o) => `<option value="${esc(o.id)}" ${o.id === i.value ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`
            : i.type === 'boolean'
              ? `<input type="checkbox" data-dz="${esc(i.id)}" data-bool="1" ${i.value === true || i.value === 'true' ? 'checked' : ''}>`
              : `<input type="number" data-dz="${esc(i.id)}" data-num="1" value="${esc(i.value)}"${i.min !== undefined ? ` min="${i.min}"` : ''}${i.max !== undefined ? ` max="${i.max}"` : ''}>`
        }</td></tr>`,
    )
    .join('');
}
function bindDesign(v, el) {
  el.querySelectorAll('[data-dz]').forEach(
    (x) =>
      (x.onchange = () =>
        call('/api/set', {
          sid: v.sid,
          field: x.dataset.dz,
          value: x.dataset.bool ? x.checked : x.dataset.num ? Number(x.value) : x.value,
        })),
  );
}
// An animal in the Universal Animal Format: weight, subtype (type), terrain and locomotion, its
// profile (Instinct and Pack in Education's and Social Standing's places), the number appearing,
// then its weapons and their damage, armor and speed.
function animalSummary(c) {
  const t = (k) => DATA.animal?.[k]?.[c.val(`animal.${k}`)] ?? c.val(`animal.${k}`);
  return [
    `<b>${esc(Number(c.val('animal.weight') || 0).toLocaleString('en'))}kg ${esc(t('subtype'))} (${esc(t('kind'))})</b>`,
    `${esc(t('terrain'))} ${esc(t('locomotion'))}`,
    `<b>${esc(c.upp)}</b>`,
    `#App: ${esc(t('appearing'))}`,
    `${esc(t('weapons'))} (${esc(c.val('animal.damageDice'))}D6)`,
    `armor ${esc(c.val('animal.armor'))}`,
    `speed ${esc(c.val('animal.speed'))} m`,
  ].join(' · ');
}

function designSummary(c) {
  const n = (k) => Number(c.val(k) ?? 0);
  const yes = (k) => c.val(k) === true;
  const money = (k) => `Cr${n(k).toLocaleString('en')}`;
  const problems = [
    yes('design.underpowered') && 'power plant smaller than the propulsion',
    yes('design.immobile') && 'cannot move',
    yes('design.overloaded') && 'more parts than spaces',
    yes('design.noCrew') && 'no cockpit or control cabin',
    yes('design.wrongOption') && 'an option on the wrong vehicle',
    yes('design.noLifeSupport') && 'environmental protection without life support',
    yes('design.tooManyWeapons') && 'more weapons than weapon points',
    yes('design.mountTooSmall') && 'a weapon too big for its mount',
    yes('design.missilesWithoutRack') && 'missiles without a missile rack',
    yes('design.mixedOrdnance') && 'more than one ordnance type in a dedicated bay',
  ].filter(Boolean);
  const weapons = (c.inventory ?? [])
    .filter((e) => e.state?.mount)
    .map(
      (e) =>
        `${e.quantity > 1 ? `${e.quantity} × ` : ''}${e.name} (${String(e.state.mount).replace('-', ' ')}${e.state.popUp ? ', pop-up' : ''}${e.state.coaxial ? ', coaxial' : ''}${e.state.gunShield ? ', gun shield' : ''}${e.state.variant ? `, ${e.state.variant}` : ''})`,
    );
  return [
    `${esc(c.val('design.tons'))} tons (${esc(c.val('design.spaces'))} spaces) · Hull ${esc(c.val('design.hull'))} · Structure ${esc(c.val('design.structure'))} · armor ${esc(c.val('design.armorValue'))} · TL ${esc(c.val('design.techLevel'))}`,
    `Speed <b>${esc(c.val('design.speed'))}</b> kph (cruising ${esc(c.val('design.cruise'))}) ${c.val('design.motive') === 'wind' ? '' : ` · range ${esc(c.val('design.range'))} km${c.val('design.motive') === 'animal' ? '' : ` (${esc(c.val('design.cruiseRange'))} cruising)`}`} · Agility <b>${n('design.agility') >= 0 ? '+' : ''}${n('design.agility')}</b>${n('design.initiative') ? ` · initiative +${n('design.initiative')}` : ''}`,
    c.val('design.motive') === 'animal'
      ? `Animal-drawn: ${n('design.animalStr')} Strength of ${n('design.animalStrNeeded')} needed, ${esc(c.val('design.gait'))}`
      : c.val('design.motive') === 'wind'
        ? `Sailing: ${n('design.windSpeed')} kph wind`
        : `Drives: propulsion ${esc(DRIVE_CODES[n('design.propCodeIndex')] ?? '?')} (performance ${esc(c.val('design.drivePerformance'))}), power plant ${esc(DRIVE_CODES[n('design.plantCodeIndex')] ?? '?')}`,
    [
      n('design.secondaryIndex') >= 0 &&
        `secondary drive ${DRIVE_CODES[n('design.secondaryCodeIndex')]} (performance ${n('design.secondaryPerformance')}, ${n('design.secondarySpeed')} kph)`,
      c.val('design.jumpJets') === true && `jump jets ${DRIVE_CODES[n('design.jumpJetCodeIndex')]}`,
      n('design.trailerIndex') > 0 &&
        `cargo trailer ${n('design.trailerCapacity')} spaces (towing ${n('design.towingSpeed')} kph)`,
      n('design.refuelingSpaces') > 0 &&
        `refueling station ${n('design.refuelingSpaces')} spaces (${n('design.refuelingHours')} hours to refuel)`,
      n('design.labSpaces') > 0 &&
        `research lab DM +${n('design.labDm')}, ${n('design.labResearchers')} researchers`,
      n('design.component.manipulatorArm') > 0 &&
        `manipulator arms Str ${n('design.armStr')}, Dex ${n('design.armDex')}`,
    ]
      .filter(Boolean)
      .map(esc)
      .join(' · '),
    `Spaces: armor ${esc(c.val('design.armorSpaces'))}, drives ${(n('design.plantSpaces') + n('design.propSpaces')).toFixed(2)}, fuel ${n('design.fuelSpaces').toFixed(2)}, controls ${esc(c.val('design.controlSpaces'))}, accommodations ${esc(c.val('design.accommodationSpaces'))}, options ${esc(c.val('design.optionSpaces'))}, electronics ${(n('design.commsSpaces') + n('design.sensorSpaces') + n('design.computerSpaces')).toFixed(2)}, life support ${esc(c.val('design.lifeSupportSpaces'))}, components ${n('design.componentSpaces').toFixed(2)}, other systems ${n('design.extraSpaces').toFixed(2)}, weapons ${n('design.weaponSpaces').toFixed(2)}, munitions ${(n('design.ammoSpaces') + n('design.missileCount') + n('design.ordnanceSpaces')).toFixed(2)} · cargo <b>${n('design.cargoSpaces').toFixed(2)}</b> spaces (${n('design.cargoTons').toFixed(2)} t)`,
    [
      c.val('design.reflec') === true && `armor ${n('design.armorLaser')} against lasers`,
      n('design.sensorIndex') > 0 &&
        `sensors Comms DM ${n('design.sensorDm') >= 0 ? '+' : ''}${n('design.sensorDm')}`,
      n('design.autopilotLevel') >= 0 && `autopilot skill ${n('design.autopilotLevel')}`,
      n('design.safeDepth') > 0 &&
        `safe dive depth ${n('design.safeDepth')} m (crush ${n('design.crushDepth')} m)`,
    ]
      .filter(Boolean)
      .map(esc)
      .join(' · '),
    `Weapons (${esc(c.val('design.weaponPointsUsed'))}/${esc(c.val('design.weaponPoints'))} weapon points): ${weapons.length ? esc(weapons.join(', ')) : 'none'}${n('design.gunPorts') ? ` · ${n('design.gunPorts')} gun ports` : ''}`,
    n('design.ammoSpaces') + n('design.missileCount') + n('design.ordnanceSpaces') > 0 &&
      `Munitions: ${[
        n('design.ammoSpaces') > 0 &&
          `ammunition ${n('design.ammoSpaces')} spaces (rounds left: ${AMMO_KINDS.filter(
            ([k]) => n('design.ammo.' + k) > 0,
          )
            .map(([k, name]) => `${name} ${n('design.roundsLeft.' + k)}`)
            .join(', ')})`,
        n('design.missileCount') > 0 && `${n('design.missileCount')} missiles`,
        n('design.ordnanceSpaces') > 0 &&
          `ordnance bay ${n('design.ordnanceSpaces')} spaces (${n('design.ordnancePoints')} weapon point${n('design.ordnancePoints') === 1 ? '' : 's'})`,
      ]
        .filter(Boolean)
        .map(esc)
        .join(', ')}`,
    `Price <b>${money('design.price')}</b> (chassis ${money('design.chassisNet')}, weapons ${money('design.weaponPrice')}, munitions Cr${(n('design.ammoPrice') + n('design.missilePrice') + n('design.ordnancePrice')).toLocaleString('en')}, fuel ${money('design.fuelPrice')}) · built in ${esc(c.val('design.buildHours'))} hours · design TL ${esc(c.val('design.designTl'))}`,
    problems.length ? `<b>Problems:</b> ${esc(problems.join(', '))}` : '',
  ]
    .filter(Boolean)
    .join('<br>');
}
const DRIVE_CODES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
// A ship design (Ship Design and Construction): its choices in the checklist's order, then what
// they give and the design's problems.
const SHIP_DESIGN = [
  'hull',
  'configuration',
  'techLevel',
  'armor',
  'armorSteps',
  'thrust',
  'mCode',
  'jump',
  'jCode',
  'pCode',
  'jumps',
  'weeks',
  'cockpit',
  'extraCabin',
  'computer',
  'jumpSpecialized',
  'hardened',
  'electronics',
  'staterooms',
  'lowBerths',
  'emergencyLowBerths',
  'marines',
  'detentionCells',
  'fuelScoops',
  'fuelProcessors',
  'laboratories',
  'library',
  'luxuries',
  'vaults',
  'airlocks',
  'singleTurrets',
  'doubleTurrets',
  'tripleTurrets',
  'popUpTurrets',
  'fixedMountings',
  'fireControl',
  'missileRacks',
  'pulseLasers',
  'sandcasters',
  'particleBeams',
  'missileBanks',
  'particleBeamBays',
  'mesonGuns',
  'fusionGuns',
  'mesonScreens',
  'nuclearDampers',
  'standardMissiles',
  'smartMissiles',
  'nuclearMissiles',
  'sandBarrels',
  'reflec',
  'selfSealing',
  'stealth',
  'starDrive',
  'plantType',
  'autoRepair',
  'evade',
  'fireControlSoftware',
  'jumpControl',
  'armories',
  'launchTubes',
  'launchTubeCraft',
  'escapePods',
  'repairDrones',
  'customHangar',
  'standard',
].map((k) => `shipDesign.${k}`);
function shipDesignSummary(c) {
  const v = (k) => c.val(`shipDesign.${k}`);
  const n = (k) => Number(v(k) ?? 0);
  const t = (k) => String(Math.round(n(k) * 100) / 100);
  const code = (k) => (n(k) < 0 ? '–' : (v('small') === true ? 's' : '') + DRIVE_CODES[n(k)]);
  const flags = [
    ['underpowered', 'power plant smaller than a drive'],
    ['overloaded', 'more parts than tons'],
    ['tooManyMounts', 'more turrets and bays than hardpoints'],
    ['tooManyWeapons', 'more weapons than turret places'],
    ['tooMuchArmor', 'more armor than a small craft may have'],
    ['tooLittleFuel', 'less power plant fuel than the minimum'],
    ['smallCraftLimits', 'beyond a small craft (jump drive, bays, energy weapons)'],
    ['noScoops', 'fuel scoops on a distributed hull'],
    ['cannotMove', 'neither Thrust nor Jump'],
    ['softwareTooBig', 'software rated above the computer'],
    ['portalTooSmall', "a hull too big for the hyperspace drive's portal"],
  ]
    .filter(([k]) => v(k) === true)
    .map(([, l]) => l);
  return [
    `${esc(t('tons'))} tons${v('small') === true ? ' (small craft)' : ''} · Hull ${esc(v('hullPoints'))} · Structure ${esc(v('structure'))} · armor ${esc(v('armorValue'))} · TL ${esc(v('requiredTechLevel'))}`,
    `Jump-${esc(v('jumpRating'))} · Thrust ${esc(v('thrustRating'))} · drives J ${code('jIndex')}, M ${code('mIndex')}, P ${code('pIndex')} (${esc(t('driveTons'))} tons)`,
    `Fuel ${esc(t('fuelTons'))} tons (jump ${esc(t('jumpFuel'))}, power plant ${esc(t('plantFuel'))}) · bridge ${esc(t('bridgeTons'))} tons · computer rating ${esc(v('computerRating'))} · electronics DM ${esc(v('electronicsDm'))}`,
    `Hardpoints ${esc(v('turrets'))} + ${esc(v('bays'))} of ${esc(v('hardpoints'))} · crew ${esc(v('crew'))} (engineers in full ${esc(v('engineers'))}) · cargo <b>${esc(t('cargo'))}</b> tons`,
    [
      v('starDrive') !== 'jump' && `${v('starDrive')} drive`,
      v('starDrive') === 'hyperspace' && n('jIndex') >= 0 && `portal ${n('portalSize')} tons`,
      v('plantType') !== 'fusion' && `${v('plantType')} power plant`,
      n('antimatterRefuel') > 0 &&
        `refueled monthly for Cr${n('antimatterRefuel').toLocaleString('en')}`,
      v('reflec') === true && `armor ${n('armorLaser')} against lasers`,
      v('stealth') === true && 'stealth (DM -4 to detect)',
      n('softwareRating') > 0 &&
        `software rating ${n('softwareRating')} (MCr${t('softwarePrice')})`,
      n('hangarTons') > 0 &&
        `hangars and launch tubes ${t('hangarTons')} tons (MCr${t('hangarPrice')})`,
    ]
      .filter(Boolean)
      .map(esc)
      .join(' · '),
    `Price <b>MCr${esc(t('price'))}</b> · built in ${esc(v('buildWeeks'))} weeks`,
    flags.length ? `<b>Problems:</b> ${esc(flags.join(', '))}` : '',
  ]
    .filter(Boolean)
    .join('<br>');
}
// Connections (the SRD has none: the table's own, free text): each list with its entries, one
// removed by its ×, one added by its field.
function connectionsHtml(c) {
  return DATA.connections
    .map((k) => {
      const list = c.val(k.id) || [];
      return `<div class="conn"><b>${esc(k.label)}</b>${
        list.length
          ? `<ul>${list.map((x, i) => `<li>${esc(x)} <button data-conn-del="${esc(k.id)}" data-i="${i}" title="Remove">×</button></li>`).join('')}</ul>`
          : ' <span class="muted">none</span>'
      }<div class="row"><input data-conn-new="${esc(k.id)}" placeholder="Name, and what links you"><button data-conn-add="${esc(k.id)}">Add</button></div></div>`;
    })
    .join('');
}
function bindConnections(v, el, c) {
  const save = (id, list) => call('/api/set', { sid: v.sid, field: qid(id), value: list });
  el.querySelectorAll('[data-conn-del]').forEach(
    (b) =>
      (b.onclick = () =>
        save(
          b.dataset.connDel,
          (c.val(b.dataset.connDel) || []).filter((_, i) => i !== Number(b.dataset.i)),
        )),
  );
  el.querySelectorAll('[data-conn-add]').forEach((b) => {
    const input = el.querySelector(`[data-conn-new="${b.dataset.connAdd}"]`);
    const add = () => {
      const text = input.value.trim();
      const list = c.val(b.dataset.connAdd) || [];
      if (text && !list.includes(text)) save(b.dataset.connAdd, [...list, text]);
    };
    b.onclick = add;
    input.onkeydown = (e) => e.key === 'Enter' && add();
  });
}
function bindIdentity(v, el) {
  el.querySelectorAll('[data-field]').forEach(
    (x) =>
      (x.onchange = () => call('/api/set', { sid: v.sid, field: x.dataset.field, value: x.value })),
  );
}

/** A pause: a choice (the recommended one marked), points to spend, or dice to roll. */
function renderPause(v, sec, title, body, identitySec, identity) {
  const p = v.paused;
  sec.classList.toggle('hidden', !p);
  if (identitySec) {
    identitySec.append(identity);
    identitySec.classList.toggle('hidden', !!p?.identity);
  }
  if (!p) return;
  title.textContent = p.title || p.action;
  const answer = (a, auto = false) => call('/api/answer', { sid: v.sid, answer: a, auto });
  const rest = `<button data-auto title="Take this recommendation and every later one">Recommended for the rest</button>`;
  if (p.kind === 'choice') {
    body.innerHTML = `${p.options.length > 12 ? '<input data-filter placeholder="filter…" style="width:100%;margin-bottom:6px">' : ''}
      <div class="options">${p.options.map((o) => `<button data-id="${esc(o.id)}" class="${o.id === p.recommended ? 'rec' : ''}">${esc(o.id === '#done' ? 'Done' : o.label)}</button>`).join('')}</div>
      <div class="row">${p.recommended ? rest : ''}<button data-cancel>Cancel</button></div>`;
    body
      .querySelectorAll('[data-id]')
      .forEach((b) => (b.onclick = () => answer({ option: b.dataset.id })));
    const filter = body.querySelector('[data-filter]');
    if (filter)
      filter.oninput = (e) => {
        const q = e.target.value.toLowerCase();
        body
          .querySelectorAll('[data-id]')
          .forEach((b) => b.classList.toggle('hidden', !b.textContent.toLowerCase().includes(q)));
      };
    const auto = body.querySelector('[data-auto]');
    if (auto) auto.onclick = () => answer({ option: p.recommended }, true);
    if (p.identity && identity) body.prepend(identity);
  } else if (p.kind === 'allocate') {
    const a = p.allocate;
    const rec = a.recommended || {};
    body.innerHTML = `<table>${a.fields.map((x) => `<tr><td>${esc(x.label)}</td><td class="num muted">${esc(x.value)}</td><td><input type="number" min="0" style="width:70px" value="${rec[x.id] ?? 0}" data-alloc="${esc(x.id)}"></td></tr>`).join('')}</table>
      <div class="row"><button data-ok class="primary">Confirm</button><button data-rec>Recommended</button><button data-cancel>Cancel</button></div>`;
    const amounts = () => {
      const out = {};
      body
        .querySelectorAll('input[data-alloc]')
        .forEach(
          (i) => Number(i.value) > 0 && (out[i.dataset.alloc] = Math.trunc(Number(i.value))),
        );
      return out;
    };
    body.querySelector('[data-ok]').onclick = () => answer({ amounts: amounts() });
    body.querySelector('[data-rec]').onclick = () => answer({ amounts: rec });
  } else if (p.kind === 'dice') {
    body.innerHTML = `<p>${esc(p.dice?.label ?? 'Roll the dice')}</p><div class="row"><button data-roll class="primary">Roll</button><button data-cancel>Cancel</button></div>`;
    body.querySelector('[data-roll]').onclick = () => answer({ roll: 'auto' });
  } else
    body.innerHTML = `<p class="muted">This page can't answer a ${esc(p.kind)} pause.</p><div class="row"><button data-cancel>Cancel</button></div>`;
  body.querySelector('[data-cancel]').onclick = () => call('/api/cancel', { sid: v.sid });
}

// The header's buttons: a new character, the saved ones, save (a new file's name asked), YAML.
async function showYaml() {
  $('yaml').textContent = await api('/api/yaml', { sid: state.sid });
}
async function listCharacters() {
  const list = await api('/api/characters?pack=' + PACK);
  $('charList').innerHTML = list.length
    ? list.map((f) => `<option>${esc(f)}</option>`).join('')
    : '<option value="">(no character yet)</option>';
}
async function saveNew() {
  const suffix = prompt(
    `File name: ${state.pack}-<suffix>.yaml\nWhich suffix?`,
    state.suffix || '',
  );
  if (suffix === null) return null;
  const r = await api('/api/save', { sid: state.sid, suffix }).catch(async (e) => {
    if (!/already exists/.test(e.message) || !confirm(e.message + '. Overwrite?')) throw e;
    return api('/api/save', { sid: state.sid, suffix, overwrite: true });
  });
  state.file = r.file;
  state.character.id = r.file.replace(/^.*\/|\.yaml$/g, '');
  return r;
}
function setupFiles() {
  $('btnYaml').onclick = () => {
    if (!state) return;
    $('secYaml').classList.toggle('hidden');
    if (!$('secYaml').classList.contains('hidden')) showYaml();
  };
  $('btnNew').onclick = () => call('/api/new', { pack: PACK });
  $('btnSave').onclick = async () => {
    if (!state) return;
    try {
      const r = state.file
        ? await api('/api/save', { sid: state.sid, file: state.file })
        : await saveNew();
      if (!r) return;
      flash('Saved: ' + r.saved);
      listCharacters();
    } catch (e) {
      flash(e.message, 'err');
    }
  };
  $('btnLoad').onclick = () =>
    $('charList').value && call('/api/load', { pack: PACK, file: $('charList').value });
  (async () => {
    try {
      DATA = await api('/api/data', {});
    } catch (e) {
      flash(e.message, 'err');
    }
    await listCharacters().catch((e) => flash(e.message, 'err'));
  })();
}
