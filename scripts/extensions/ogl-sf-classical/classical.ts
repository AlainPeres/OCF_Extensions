// The classical SF sheet (ogl-sf-classical): one page, two modes, Create (classical-create.html)
// and Play (classical-play.html), each framed, the character passed from one to the other. The
// server is universal-lib.ts with the routes of classical-lib.ts.
//
//   node --import tsx --conditions @opencharacter/source scripts/extensions/ogl-sf-classical/classical.ts [--port 5185] [--no-open]

import { serve } from '../universal-lib.ts';
import { PACK, sheetRoutes } from './classical-lib.ts';

serve('Classical SF sheet', 'ogl-sf-classical/classical.html', 5185, {
  pack: PACK,
  routes: sheetRoutes,
  pages: {
    '/create': 'ogl-sf-classical/classical-create.html',
    '/play': 'ogl-sf-classical/classical-play.html',
    // What both pages share (their helpers, the sheet as they read it), as a script.
    '/classical-common.js': 'ogl-sf-classical/classical-common.js',
  },
});
