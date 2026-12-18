// The open superhero sheet (ogl-supers): one page, two modes, Create (supers-create.html) and Play
// (supers-play.html), each framed, the character passed from one to the other. The server is
// universal-lib.ts with the routes of supers-lib.ts.
//
//   node --import tsx --conditions @opencharacter/source scripts/extensions/ogl_supers/supers.ts [--port 5184] [--no-open]

import { serve } from '../universal-lib.ts';
import { PACK, sheetRoutes } from './supers-lib.ts';

serve('Open superhero sheet', 'ogl_supers/supers.html', 5184, {
  pack: PACK,
  routes: sheetRoutes,
  pages: { '/create': 'ogl_supers/supers-create.html', '/play': 'ogl_supers/supers-play.html' },
});
