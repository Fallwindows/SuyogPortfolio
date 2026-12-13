// Static import map so Vercel bundles every game's logic into the API functions.
import * as cascade from '../../games/cascade/logic.js';
import * as crowddaily from '../../games/crowd-daily/logic.js';
import * as darkroom from '../../games/dark-room/logic.js';
import * as datemath from '../../games/date-math/logic.js';
import * as digdeep from '../../games/dig-deep/logic.js';
import * as goalline from '../../games/goal-line/logic.js';
import * as homingsequence from '../../games/homing-sequence/logic.js';
import * as joinfive from '../../games/join-five/logic.js';
import * as kingsway from '../../games/kings-way/logic.js';
import * as loopers from '../../games/loopers/logic.js';
import * as oneroom from '../../games/one-room/logic.js';
import * as overhang from '../../games/overhang/logic.js';
import * as predecessor from '../../games/predecessor/logic.js';
import * as probe from '../../games/probe/logic.js';
import * as rewrite from '../../games/rewrite/logic.js';
import * as ripple from '../../games/ripple/logic.js';
import * as secretrule from '../../games/secret-rule/logic.js';
import * as slidemolecule from '../../games/slide-molecule/logic.js';
import * as walkers from '../../games/walkers/logic.js';
import * as wallbuilder from '../../games/wall-builder/logic.js';
export const LOGIC = {
  'cascade': cascade,
  'crowd-daily': crowddaily,
  'dark-room': darkroom,
  'date-math': datemath,
  'dig-deep': digdeep,
  'goal-line': goalline,
  'homing-sequence': homingsequence,
  'join-five': joinfive,
  'kings-way': kingsway,
  'loopers': loopers,
  'one-room': oneroom,
  'overhang': overhang,
  'predecessor': predecessor,
  'probe': probe,
  'rewrite': rewrite,
  'ripple': ripple,
  'secret-rule': secretrule,
  'slide-molecule': slidemolecule,
  'walkers': walkers,
  'wall-builder': wallbuilder,
};
