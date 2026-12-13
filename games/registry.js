// Public catalogue (no logic imports, safe for the browser hub).
export const GAMES = [
  { id: 'slide-molecule', n: 1, name: 'Slide Molecule', kind: 'Sliding / planning', blurb: 'Slide atoms until they stop. Build the target shape.' },
  { id: 'dark-room', n: 2, name: 'Dark Room', kind: 'Deduction', blurb: 'Fire rays into a sealed box to find the hidden atoms.' },
  { id: 'join-five', n: 3, name: 'Join Five', kind: 'Line drawing', blurb: 'Draw as many five-dot lines as you can.' },
  { id: 'goal-line', n: 4, name: 'Goal Line', kind: 'Path vs. a fixed opponent', blurb: 'Reach the goal in the fewest turns.' },
  { id: 'kings-way', n: 5, name: "King's Way", kind: 'Asymmetric strategy', blurb: 'Slip the king to a corner, or hunt it down.' },
  { id: 'walkers', n: 6, name: 'Walkers', kind: 'Timed skill placement', blurb: 'Hand out a few skills and bring walkers home.' },
  { id: 'dig-deep', n: 7, name: 'Dig Deep', kind: 'Gravity / collection', blurb: 'Tunnel, collect gems, dodge falling rocks.' },
  { id: 'wall-builder', n: 8, name: 'Wall Builder', kind: 'Polyomino enclosure', blurb: 'Seal off castles with wall pieces.' },
  { id: 'secret-rule', n: 9, name: 'Secret Rule', kind: 'Rule induction', blurb: 'Find the hidden rule for legal cards.' },
  { id: 'one-room', n: 10, name: 'One Room', kind: 'Text adventure', blurb: 'Escape in the fewest commands.' },
  { id: 'homing-sequence', n: 11, name: 'Homing Sequence', kind: 'Automata', blurb: 'One command list that sends a lost robot home from anywhere.' },
  { id: 'cascade', n: 12, name: 'Cascade', kind: 'Network', blurb: 'Spread a rumor or stop a fire with a few chosen nodes.' },
  { id: 'date-math', n: 13, name: 'Date Math', kind: 'Arithmetic', blurb: "Make numbers from today's date digits." },
  { id: 'predecessor', n: 14, name: 'Predecessor', kind: 'Cellular automata', blurb: 'Draw what a Life pattern looked like one tick ago.' },
  { id: 'ripple', n: 15, name: 'Ripple', kind: 'Wave physics', blurb: 'Place wave sources: loud here, calm there.' },
  { id: 'overhang', n: 16, name: 'Overhang', kind: 'Statics', blurb: 'Stack odd blocks as far over the edge as you can.' },
  { id: 'rewrite', n: 17, name: 'Rewrite', kind: 'String systems', blurb: 'Find the shortest input a rewriting machine turns into today\'s output.' },
  { id: 'loopers', n: 18, name: 'Loopers', kind: 'Time loops', blurb: 'Team up with your own past selves.' },
  { id: 'probe', n: 19, name: 'Probe', kind: 'Induction', blurb: 'Poke a hidden machine, then predict it.' },
  { id: 'crowd-daily', n: 20, name: 'Crowd Daily', kind: 'Crowd resolution', blurb: 'Outguess everyone else playing today. Results tomorrow.' },
];
export const byId = Object.fromEntries(GAMES.map(g => [g.id, g]));
