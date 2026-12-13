# Game module contract

Each game lives in `games/<id>/` with exactly these files (add helpers/tests freely inside the folder):

- `logic.js`  — isomorphic ESM (runs in Node on Vercel AND in the browser). Pure, deterministic, no DOM.
- `ui.js`     — browser UI. Exports `how` (string, 1-3 sentences of rules) and `async mount(root, ctx)`.
- `solve.js`  — optional; offline solver / par search. Imported by logic.js only if fast (<1.5 s on Node for a typical day, since generation runs on every cold start per day). Heavy search must be bounded (iteration/time caps that are deterministic, i.e. iteration counts, NOT wall-clock).
- `logic.test.js` — `node:test` tests: golden seed -> fixed puzzle + par; validate() on the known-best solution scores 1000; validate() rejects illegal submissions; 30 consecutive dates all generate, all solvable, each under the time budget.

## logic.js exports
```js
export const meta = { id, hidden: false, crowd: false };
// ctx = { date:'YYYY-MM-DD', gameId, rng, srng }.  rng = public deterministic PRNG (see games/core/prng.js:
// rng(), rng.int(a,b), rng.pick(arr), rng.shuffle(arr), rng.chance(p)). srng is the same API but seeded with a
// SERVER SECRET: use it ONLY for hidden state (Dark Room atoms, Secret Rule, Probe function). Never use Math.random,
// Date.now, or iteration order that depends on object-key hashing.
export async function generate(ctx) -> { puzzle, secret, par }
//   puzzle: JSON, sent to the client. Must NOT contain par or the solution or any secret.
//   secret: JSON or null, server only (hidden state; for ordinary games usually null, solution may go here).
//   par: JSON, shown only AFTER submit (e.g. number, or {moves, ...}).
export function validate(puzzle, secret, submission) -> { score, tiebreak, detail }
//   4th arg ctx = { actCount, ranked }: for games with respond(), actCount = server-observed number of act calls (null on practice days). Use max(claimed, actCount) so players cannot under-report rays/plays/probes.
//   Re-simulate from the submission. THROW on malformed/illegal input. score 0..1000 integer-ish (clamped by server),
//   tiebreak: number, LOWER is better (moves, rays, time not trusted...). detail: flat object of small values for display.
export function respond(puzzle, secret, actions) -> any     // optional; hidden-state games only (served by /api/act).
//   actions = full ordered list of actions so far (client replays whole log). Return the response for the LAST action.
export function reveal(puzzle, secret, submission) -> any   // optional; solution/answer shown after submit.
// Crowd games only (meta.crowd = true): validate() only checks shape and returns score 0; at day close the platform calls
export function resolve(puzzle, secret, entries) -> { results:[{device, score, tiebreak}], summary }  // entries:[{device,name,submission,t}]
```
Score is 0..1000 (higher better). Anyone matching/beating par = 1000. If a player beats par, still 1000 (platform flags it).

## ui.js
```js
export const how = 'Short rules text.';
export async function mount(root, ctx) {}
// ctx: { puzzle, date, practice, game,
//        submit(submission) -> Promise<result>   // posts to server; the shell shows score/rank/board AFTER it resolves
//        act(actions) -> Promise<response>       // hidden-state games: calls logic.respond on the server
//        save(obj), load() -> obj|null           // resume state per game+date (localStorage). Save after every move.
//        onResult: assign ctx.onResult = r => {...} to show a solution/replay (r.reveal, r.par, r.score) after submit }
```
UI rules (HARD): the site CSP forbids inline <script>, inline event handlers (onclick=), eval, and external hosts.
Only same-origin modules. Build DOM with createElement/textContent (never innerHTML with untrusted text). Use CSS vars
`--bg --text --muted --rule --link` and classes from games/games.css (`g-btn`, `g-row`, `g-note`, ...) plus your own
scoped styles injected via a <style> element (inline styles are allowed). Mobile-first, one-handed, 44px touch targets,
keyboard operable, aria-labels on controls, never colour alone (add shape/letter), honour prefers-reduced-motion.
A Submit button must confirm before the one ranked submit. Practice (ctx.practice) still calls ctx.submit.
Do not use original game names/art/characters; names in the spec are original already.
