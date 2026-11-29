// The Jazz Age sheet (lovecraft-jazz-age): one page, two modes, Create (jazz-create.html) and Play
// (jazz-play.html), each framed, the character passed from one to the other. The server is
// universal-lib.ts with the routes of jazz-lib.ts.
//
//   node --import tsx --conditions @opencharacter/source scripts/extensions/Eternal_C_Jazz/jazz.ts [--port 5182] [--no-open]

import { serve } from '../universal-lib.ts';
import { PACK, sheetRoutes } from './jazz-lib.ts';

serve('Jazz Age sheet', 'Eternal_C_Jazz/jazz.html', 5182, {
  pack: PACK,
  routes: sheetRoutes,
  pages: { '/create': 'Eternal_C_Jazz/jazz-create.html', '/play': 'Eternal_C_Jazz/jazz-play.html' },
});
