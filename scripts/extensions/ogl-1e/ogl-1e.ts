// The first edition fantasy sheet (ogl-1e): one page, two modes, Create (ogl-1e-create.html) and
// Play (ogl-1e-play.html), each framed, the character passed from one to the other. The server is
// universal-lib.ts with the routes of ogl-1e-lib.ts.
//
//   node --import tsx --conditions @opencharacter/source scripts/extensions/ogl-1e/ogl-1e.ts [--port 5183] [--no-open]

import { serve } from '../universal-lib.ts';
import { PACK, sheetRoutes } from './ogl-1e-lib.ts';

serve('First edition fantasy sheet', 'ogl-1e/ogl-1e.html', 5183, {
  pack: PACK,
  routes: sheetRoutes,
  pages: { '/create': 'ogl-1e/ogl-1e-create.html', '/play': 'ogl-1e/ogl-1e-play.html' },
});
