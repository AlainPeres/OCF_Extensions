// The first edition fantasy sheet (ogl-1e): one page, two modes, Create (pf1-create.html) and Play
// (pf1-play.html), each framed, the character passed from one to the other. The server is
// universal-lib.ts with the routes of pf1-lib.ts.
//
//   node --import tsx --conditions @opencharacter/source scripts/extensions/PF1_SRD/pf1.ts [--port 5183] [--no-open]

import { serve } from '../universal-lib.ts';
import { PACK, sheetRoutes } from './pf1-lib.ts';

serve('First edition fantasy sheet', 'PF1_SRD/pf1.html', 5183, {
  pack: PACK,
  routes: sheetRoutes,
  pages: { '/create': 'PF1_SRD/pf1-create.html', '/play': 'PF1_SRD/pf1-play.html' },
});
