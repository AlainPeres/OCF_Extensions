// The first edition fantasy sheet (ogl-1e): one page, two modes, Create and Play. It is the
// universal sheet (universal.html) served for this pack alone: /api/sheet names the pack and the
// title, and the page then hides the pack's list. Pages of its own may follow with later lots.
//
//   node --import tsx --conditions @opencharacter/source scripts/extensions/PF1_SRD/pf1.ts [--port 5183] [--no-open]

import { serve } from '../universal-lib.ts';

const PACK = 'ogl-1e';

serve('First edition fantasy sheet', 'universal.html', 5183, {
  pack: PACK,
  routes: (path) =>
    path === '/api/sheet' ? { pack: PACK, title: 'First Edition Fantasy Sheet' } : undefined,
});
