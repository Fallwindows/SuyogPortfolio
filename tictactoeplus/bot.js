// Tic Tac Toe Plus — Exact Optimal Play Bot
// Uses a 16-bit bitboard representation, 32-way board automorphism canonicalization,
// exact alpha-beta negamax with a typed-array transposition table, and exact
// shortest-win / longest-defense tie-breaking.
(function (root) {
  'use strict';

  // 10 winning lines on the 4x4 board (cell i = r * 4 + c)
  const LINES = new Uint16Array([
    0x000f, 0x00f0, 0x0f00, 0xf000, // 4 rows
    0x1111, 0x2222, 0x4444, 0x8888, // 4 cols
    0x8421, 0x1248,                 // 2 main diagonals
  ]);

  // Precomputed popcount for 16-bit masks (only need up to 4 bits per line, but 65536 table is 64 KB & O(1))
  const POP4 = new Uint8Array(65536);
  for (let i = 1; i < 65536; i++) POP4[i] = POP4[i >> 1] + (i & 1);

  // Precomputed lowest set bit index (0..15) for non-zero 16-bit masks
  const CTZ = new Uint8Array(65536);
  for (let i = 1; i < 65536; i++) {
    let c = 0, x = i;
    while ((x & 1) === 0) { x >>= 1; c++; }
    CTZ[i] = c;
  }

  // Build all 32 line-preserving automorphisms of the 4x4 Tic-Tac-Toe board:
  // (r, c) -> (p[r], p[c]) for the 8 permutations preserving {0,3} and {1,2},
  // composed with horizontal flip and transpose.
  const SYM_LO = [];
  const SYM_HI = [];
  (function initSymmetries() {
    const perms = [
      [0, 1, 2, 3], [0, 2, 1, 3],
      [3, 1, 2, 0], [3, 2, 1, 0],
      [1, 0, 3, 2], [1, 3, 0, 2],
      [2, 0, 3, 1], [2, 3, 0, 1],
    ];
    const seen = new Set();
    for (let pi = 0; pi < 8; pi++) {
      const p = perms[pi];
      for (let flip = 0; flip < 2; flip++) {
        for (let trans = 0; trans < 2; trans++) {
          const map = new Uint8Array(16);
          for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
              let nr = p[r], nc = p[c];
              if (flip) nc = 3 - nc;
              if (trans) { const tmp = nr; nr = nc; nc = tmp; }
              map[r * 4 + c] = nr * 4 + nc;
            }
          }
          const sig = map.join(',');
          if (seen.has(sig)) continue;
          seen.add(sig);
          const lo = new Uint16Array(256);
          const hi = new Uint16Array(256);
          for (let b = 0; b < 256; b++) {
            let l = 0, h = 0;
            for (let i = 0; i < 8; i++) {
              if (b & (1 << i)) {
                l |= 1 << map[i];
                h |= 1 << map[i + 8];
              }
            }
            lo[b] = l;
            hi[b] = h;
          }
          SYM_LO.push(lo);
          SYM_HI.push(hi);
        }
      }
    }
  })();

  const NUM_SYM = SYM_LO.length; // 32

  // Canonical state output variables (avoids per-call object allocation)
  let cMe = 0, cOpp = 0, cTri = 0;

  function canonicalKey(me, opp, tri) {
    let bMe = me, bOpp = opp, bTri = tri;
    let best = me * 4294967296 + (((opp << 16) | tri) >>> 0);
    const meLo = me & 255, meHi = me >>> 8;
    const oppLo = opp & 255, oppHi = opp >>> 8;
    const triLo = tri & 255, triHi = tri >>> 8;
    for (let s = 1; s < NUM_SYM; s++) {
      const lo = SYM_LO[s], hi = SYM_HI[s];
      const sm = lo[meLo] | hi[meHi];
      if (sm > bMe) continue;
      const so = lo[oppLo] | hi[oppHi];
      if (sm === bMe && so > bOpp) continue;
      const st = lo[triLo] | hi[triHi];
      if (sm === bMe && so === bOpp && st >= bTri) continue;
      bMe = sm; bOpp = so; bTri = st;
      best = sm * 4294967296 + (((so << 16) | st) >>> 0);
    }
    cMe = bMe; cOpp = bOpp; cTri = bTri;
    return best;
  }

  function hasWin(p, t) {
    const pt = p | t;
    for (let i = 0; i < 10; i++) {
      const L = LINES[i];
      if ((pt & L) === L && (p & L) !== 0) return true;
    }
    return false;
  }

  // Exact check: does `me` have an immediate 1-turn win (piece-only, tri-only, or tri+piece)?
  function hasImmediateWin(me, opp, tri) {
    const mt = me | tri;
    for (let i = 0; i < 10; i++) {
      const L = LINES[i];
      if ((L & opp) !== 0) continue;
      const filled = mt & L;
      const cnt = POP4[filled];
      if (cnt === 3) return true; // piece on the 1 empty square wins
      if (cnt === 2) {
        const rem = L & ~filled;
        const a = CTZ[rem];
        const b = CTZ[rem & (rem - 1)];
        const ta = tri | (1 << a);
        if (hasWin(me, ta) || !hasWin(opp, ta)) return true;
        const tb = tri | (1 << b);
        if (hasWin(me, tb) || !hasWin(opp, tb)) return true;
      }
    }
    return false;
  }

  // Return all immediate 1-turn winning moves (prefer piece-only over tri+piece)
  function findImmediateWinMoves(me, opp, tri) {
    const pieceWins = [];
    const empty = (~(me | opp | tri)) & 0xffff;
    for (let e = empty; e; e &= e - 1) {
      const p = CTZ[e];
      if (hasWin(me | (1 << p), tri)) pieceWins.push({ tri: -1, piece: p });
    }
    if (pieceWins.length) return pieceWins;

    const comboWins = [];
    const mt = me | tri;
    for (let i = 0; i < 10; i++) {
      const L = LINES[i];
      if ((L & opp) !== 0) continue;
      const filled = mt & L;
      if (POP4[filled] !== 2) continue;
      const rem = L & ~filled;
      const a = CTZ[rem];
      const b = CTZ[rem & (rem - 1)];
      const ta = tri | (1 << a);
      if (hasWin(me, ta)) comboWins.push({ tri: a, piece: -1 });
      else if (!hasWin(opp, ta)) comboWins.push({ tri: a, piece: b });
      const tb = tri | (1 << b);
      if (hasWin(me, tb)) comboWins.push({ tri: b, piece: -1 });
      else if (!hasWin(opp, tb)) comboWins.push({ tri: b, piece: a });
    }
    return comboWins;
  }

  // Persistent Transposition Table (stores exact/bound WDL for canonical start-of-turn states)
  const TT_BITS = 19; // 524,288 slots (~5 MB)
  const TT_SIZE = 1 << TT_BITS;
  const TT_MASK = TT_SIZE - 1;
  const ttKey = new Float64Array(TT_SIZE); // 0 = empty; valid non-empty boards have key > 0
  const ttVal = new Int8Array(TT_SIZE);
  const ttFlag = new Uint8Array(TT_SIZE); // 1=EXACT, 2=LOWER, 3=UPPER

  function ttIndex(m, o, t) {
    let h = Math.imul(m ^ 0x27d4eb2d, 0x9e3779b1);
    h = Math.imul(h ^ o, 0x85ebca6b);
    h = Math.imul(h ^ t, 0xc2b2ae35);
    h ^= h >>> 16;
    return h & TT_MASK;
  }

  // Heuristic threat score for move ordering (never affects exactness)
  function threatScore(nMe, opp, nTri) {
    let sc = 0;
    const mt = nMe | nTri;
    for (let i = 0; i < 10; i++) {
      const L = LINES[i];
      if ((L & opp) !== 0) continue;
      const cnt = POP4[mt & L];
      if (cnt === 3) sc += 5;
      else if (cnt === 2) sc += 3;
    }
    return sc;
  }

  // Exact Negamax Alpha-Beta for WDL: returns +1 (me wins), 0 (draw), -1 (opp wins)
  function negamax(me, opp, tri, alpha, beta) {
    const occ = me | opp | tri;
    if (occ === 0xffff) return 0;
    if (hasImmediateWin(me, opp, tri)) return 1;

    const key = canonicalKey(me, opp, tri);
    const idx = ttIndex(cMe, cOpp, cTri);
    if (key !== 0 && ttKey[idx] === key) {
      const f = ttFlag[idx];
      const v = ttVal[idx];
      if (f === 1) return v;
      if (f === 2 && v >= beta) return v;
      if (f === 3 && v <= alpha) return v;
    }

    const origAlpha = alpha;
    const empty = (~occ) & 0xffff;
    const emptyCount = POP4[empty];

    // 100% sound forced-block detection: if opp has a 3-of-4 line (no `me` on it),
    // and we can't draw immediately by filling the board (emptyCount > 2),
    // then `me` MUST place its own piece on that line's 1 empty square (otherwise opp
    // wins with a piece-only move on the next turn, which cannot be stopped by suicidal-T).
    let forcedPieceMask = 0xffff;
    if (emptyCount > 2) {
      const ot = opp | tri;
      for (let i = 0; i < 10; i++) {
        const L = LINES[i];
        if ((L & me) !== 0) continue;
        const filled = ot & L;
        if (POP4[filled] === 3) {
          forcedPieceMask &= (L & ~filled);
          if (forcedPieceMask === 0) {
            // Two disjoint 3-of-4 opponent threats: provable loss!
            if (key !== 0) { ttKey[idx] = key; ttVal[idx] = -1; ttFlag[idx] = 1; }
            return -1;
          }
        }
      }
    }

    let bestVal = -2;
    const movesT = [];
    const movesP = [];
    const movesS = [];

    // Option A: Piece-only moves
    const pieceCandidates = empty & forcedPieceMask;
    for (let e = pieceCandidates; e; e &= e - 1) {
      const p = CTZ[e];
      const nMe = me | (1 << p);
      if ((nMe | opp | tri) === 0xffff) {
        if (0 > bestVal) bestVal = 0;
        if (bestVal > alpha) alpha = bestVal;
        if (alpha >= beta) return storeAndReturn(key, idx, bestVal, origAlpha, beta);
        continue;
      }
      if (hasImmediateWin(opp, nMe, tri)) {
        if (-1 > bestVal) bestVal = -1;
        continue;
      }
      movesT.push(-1);
      movesP.push(p);
      movesS.push(threatScore(nMe, opp, tri));
    }

    // Option B: Tri + Piece moves
    for (let e1 = empty; e1; e1 &= e1 - 1) {
      const t = CTZ[e1];
      const nTri = tri | (1 << t);
      if (hasWin(opp, nTri)) {
        if (-1 > bestVal) bestVal = -1;
        continue;
      }
      if ((me | opp | nTri) === 0xffff) {
        if (0 > bestVal) bestVal = 0;
        if (bestVal > alpha) alpha = bestVal;
        if (alpha >= beta) return storeAndReturn(key, idx, bestVal, origAlpha, beta);
        continue;
      }
      const rem = (empty ^ (1 << t)) & forcedPieceMask;
      for (let e2 = rem; e2; e2 &= e2 - 1) {
        const p = CTZ[e2];
        const nMe = me | (1 << p);
        if ((nMe | opp | nTri) === 0xffff) {
          if (0 > bestVal) bestVal = 0;
          if (bestVal > alpha) alpha = bestVal;
          if (alpha >= beta) return storeAndReturn(key, idx, bestVal, origAlpha, beta);
          continue;
        }
        if (hasImmediateWin(opp, nMe, nTri)) {
          if (-1 > bestVal) bestVal = -1;
          continue;
        }
        movesT.push(t);
        movesP.push(p);
        movesS.push(threatScore(nMe, opp, nTri) + 1);
      }
    }

    const n = movesT.length;
    if (n > 0) {
      // Sort move indices descending by threat score
      const order = new Int32Array(n);
      for (let i = 0; i < n; i++) order[i] = i;
      order.sort((a, b) => movesS[b] - movesS[a]);

      for (let k = 0; k < n; k++) {
        const i = order[k];
        const t = movesT[i];
        const p = movesP[i];
        const nTri = t >= 0 ? (tri | (1 << t)) : tri;
        const nMe = me | (1 << p);
        const val = -negamax(opp, nMe, nTri, -beta, -alpha);
        if (val > bestVal) bestVal = val;
        if (bestVal > alpha) alpha = bestVal;
        if (alpha >= beta) break;
      }
    }

    if (bestVal === -2) bestVal = -1;
    return storeAndReturn(key, idx, bestVal, origAlpha, beta);
  }

  function storeAndReturn(key, idx, bestVal, origAlpha, beta) {
    if (key !== 0) {
      let flag = 1;
      if (bestVal <= origAlpha) flag = 3;
      else if (bestVal >= beta) flag = 2;
      ttKey[idx] = key;
      ttVal[idx] = bestVal;
      ttFlag[idx] = flag;
    }
    return bestVal;
  }

  // Exact check: can `me` force a win within `maxPlies` plies (1 = this turn, 3 = next turn, 5 = 3rd turn)?
  // Used only for fast shortest-win / longest-resistance tie-breaking!
  function canForceWinInPlies(me, opp, tri, maxPlies) {
    const occ = me | opp | tri;
    if (occ === 0xffff) return false;
    if (hasImmediateWin(me, opp, tri)) return true;
    if (maxPlies <= 1) return false;

    const empty = (~occ) & 0xffff;
    const emptyCount = POP4[empty];

    let forcedPieceMask = 0xffff;
    if (emptyCount > 2) {
      const ot = opp | tri;
      for (let i = 0; i < 10; i++) {
        const L = LINES[i];
        if ((L & me) !== 0) continue;
        const filled = ot & L;
        if (POP4[filled] === 3) {
          forcedPieceMask &= (L & ~filled);
          if (forcedPieceMask === 0) return false;
        }
      }
    }

    // Check if candidate resulting state (opp, nMe, nTri) forces a win for `me` in (maxPlies - 2) plies
    function moveForcesWin(nMe, nTri) {
      if ((nMe | opp | nTri) === 0xffff) return false;
      if (hasImmediateWin(opp, nMe, nTri)) return false;
      return allOppRepliesLoseInPlies(opp, nMe, nTri, maxPlies - 2);
    }

    // Try tri+piece moves first (most likely to create forks), ordered by threats
    const cands = [];
    for (let e1 = empty; e1; e1 &= e1 - 1) {
      const t = CTZ[e1];
      const nTri = tri | (1 << t);
      if (hasWin(opp, nTri) || (me | opp | nTri) === 0xffff) continue;
      const rem = (empty ^ (1 << t)) & forcedPieceMask;
      for (let e2 = rem; e2; e2 &= e2 - 1) {
        const p = CTZ[e2];
        const nMe = me | (1 << p);
        if ((nMe | opp | nTri) === 0xffff || hasImmediateWin(opp, nMe, nTri)) continue;
        cands.push({ nMe, nTri, sc: threatScore(nMe, opp, nTri) + 1 });
      }
    }
    const pieceCandidates = empty & forcedPieceMask;
    for (let e = pieceCandidates; e; e &= e - 1) {
      const p = CTZ[e];
      const nMe = me | (1 << p);
      if ((nMe | opp | tri) === 0xffff || hasImmediateWin(opp, nMe, tri)) continue;
      cands.push({ nMe, nTri: tri, sc: threatScore(nMe, opp, tri) });
    }
    cands.sort((a, b) => b.sc - a.sc);
    for (let i = 0; i < cands.length; i++) {
      if (moveForcesWin(cands[i].nMe, cands[i].nTri)) return true;
    }
    return false;
  }

  // Returns true iff EVERY legal move of `opp` leaves `me` able to force a win in <= `mePlies` plies.
  function allOppRepliesLoseInPlies(opp, me, tri, mePlies) {
    const occ = opp | me | tri;
    if (occ === 0xffff) return false;
    if (hasImmediateWin(opp, me, tri)) return false;

    const empty = (~occ) & 0xffff;

    // 1. opp piece-only replies
    for (let e = empty; e; e &= e - 1) {
      const op = CTZ[e];
      const nOpp = opp | (1 << op);
      if ((nOpp | me | tri) === 0xffff) return false; // opp draws
      if (!canForceWinInPlies(me, nOpp, tri, mePlies)) return false;
    }

    // 2. opp tri + piece replies
    for (let e1 = empty; e1; e1 &= e1 - 1) {
      const ot = CTZ[e1];
      const nTri = tri | (1 << ot);
      if (hasWin(me, nTri)) continue; // opp suicided -> me wins
      if ((opp | me | nTri) === 0xffff) return false; // opp draws
      const rem = empty ^ (1 << ot);
      for (let e2 = rem; e2; e2 &= e2 - 1) {
        const op = CTZ[e2];
        const nOpp = opp | (1 << op);
        if ((nOpp | me | nTri) === 0xffff) return false; // opp draws
        if (!canForceWinInPlies(me, nOpp, nTri, mePlies)) return false;
      }
    }
    return true;
  }

  function boardToMasks(board, mePiece) {
    const oppPiece = mePiece === 'X' ? 'O' : 'X';
    let me = 0, opp = 0, tri = 0;
    for (let i = 0; i < 16; i++) {
      const v = board[i];
      if (v === mePiece) me |= 1 << i;
      else if (v === oppPiece) opp |= 1 << i;
      else if (v === 'T') tri |= 1 << i;
    }
    return { me, opp, tri };
  }

  // Evaluate exact game-theoretic outcome for the current position.
  // Returns { value: -1 | 0 | 1 } from `turn`'s perspective (+1 = `turn` wins, 0 = draw, -1 = opponent wins).
  function evaluate(board, turn, hasTri = true) {
    const { me, opp, tri } = boardToMasks(board, turn);
    const occ = me | opp | tri;
    if (hasWin(me, tri)) return 1;
    if (hasWin(opp, tri)) return -1;
    if (occ === 0xffff) return 0;

    if (hasTri) return negamax(me, opp, tri, -1, 1);

    // Mid-turn (player already placed their triangle and must now place a piece only)
    const empty = (~occ) & 0xffff;
    let best = -1;
    for (let e = empty; e; e &= e - 1) {
      const p = CTZ[e];
      const nMe = me | (1 << p);
      if (hasWin(nMe, tri)) return 1;
      if ((nMe | opp | tri) === 0xffff) {
        if (0 > best) best = 0;
        continue;
      }
      const v = -negamax(opp, nMe, tri, -1, -best);
      if (v > best) best = v;
      if (best === 1) return 1;
    }
    return best;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // Choose a mathematically optimal full-turn move for `turn` (called at start of turn, with triangle available).
  // Returns { tri: -1 | 0..15, piece: -1 | 0..15, value: -1 | 0 | 1 }
  function chooseMove(board, turn) {
    const { me, opp, tri } = boardToMasks(board, turn);
    const occ = me | opp | tri;
    const empty = (~occ) & 0xffff;

    // 1. Immediate 1-turn win
    const immWins = findImmediateWinMoves(me, opp, tri);
    if (immWins.length) {
      const m = pickRandom(immWins);
      return { tri: m.tri, piece: m.piece, value: 1 };
    }

    // 2. Group all legal moves by canonical resulting state (up to 32x fewer root evaluations)
    const groups = new Map(); // canonicalKey -> { nMe, nTri, terminalVal, moves: [{tri, piece}] }
    const addMove = (t, p, nMe, nTri, terminalVal) => {
      const k = terminalVal !== null ? `term:${terminalVal}:${t}:${p}` : canonicalKey(opp, nMe, nTri);
      let g = groups.get(k);
      if (!g) {
        g = { nMe, nTri, terminalVal, moves: [], score: 0 };
        groups.set(k, g);
      }
      g.moves.push({ tri: t, piece: p });
    };

    // Piece-only moves
    for (let e = empty; e; e &= e - 1) {
      const p = CTZ[e];
      const nMe = me | (1 << p);
      const term = (nMe | opp | tri) === 0xffff ? 0 : null;
      addMove(-1, p, nMe, tri, term);
    }

    // Tri + Piece (or tri-only terminal) moves
    for (let e1 = empty; e1; e1 &= e1 - 1) {
      const t = CTZ[e1];
      const nTri = tri | (1 << t);
      if (hasWin(opp, nTri)) {
        addMove(t, -1, me, nTri, -1);
        continue;
      }
      if ((me | opp | nTri) === 0xffff) {
        addMove(t, -1, me, nTri, 0);
        continue;
      }
      const rem = empty ^ (1 << t);
      for (let e2 = rem; e2; e2 &= e2 - 1) {
        const p = CTZ[e2];
        const nMe = me | (1 << p);
        const term = (nMe | opp | nTri) === 0xffff ? 0 : null;
        addMove(t, p, nMe, nTri, term);
      }
    }

    // 3. Evaluate each unique child state with exact negamax
    const winGroups = [];
    const drawGroups = [];
    const lossGroups = [];

    for (const g of groups.values()) {
      let val;
      if (g.terminalVal !== null) {
        val = g.terminalVal;
      } else if (hasImmediateWin(opp, g.nMe, g.nTri)) {
        val = -1;
        g.immediateLoss = true;
      } else {
        val = -negamax(opp, g.nMe, g.nTri, -1, 1);
      }
      g.val = val;
      if (val === 1) winGroups.push(g);
      else if (val === 0) drawGroups.push(g);
      else lossGroups.push(g);
    }

    // 4. Select best group with fastest-win / longest-resistance tie-breaking
    if (winGroups.length) {
      // Prefer fastest forced win: win on next turn (all opp replies lose in 1 ply),
      // then win in 2 more turns (all opp replies lose in 3 plies), etc.
      const fast3 = winGroups.filter((g) => allOppRepliesLoseInPlies(opp, g.nMe, g.nTri, 1));
      if (fast3.length) {
        const m = pickRandom(pickRandom(fast3).moves);
        return { tri: m.tri, piece: m.piece, value: 1 };
      }
      const fast5 = winGroups.filter((g) => allOppRepliesLoseInPlies(opp, g.nMe, g.nTri, 3));
      const pool = fast5.length ? fast5 : winGroups;
      const m = pickRandom(pickRandom(pool).moves);
      return { tri: m.tri, piece: m.piece, value: 1 };
    }

    if (drawGroups.length) {
      // Among drawing moves, prefer non-terminal moves with the highest threat count to pressure the opponent
      let bestSc = -1;
      for (const g of drawGroups) {
        g.score = g.terminalVal !== null ? 0 : threatScore(g.nMe, opp, g.nTri);
        if (g.score > bestSc) bestSc = g.score;
      }
      const bestDraws = drawGroups.filter((g) => g.score === bestSc);
      const m = pickRandom(pickRandom(bestDraws).moves);
      return { tri: m.tri, piece: m.piece, value: 0 };
    }

    // Theoretically lost position: maximize resistance!
    // First avoid immediate 1-turn opponent wins, then avoid 2-turn opponent wins,
    // and prefer moves that create counter-threats so any human slip hands us a forced win.
    const survive1 = lossGroups.filter((g) => g.terminalVal === null && !g.immediateLoss);
    if (survive1.length) {
      const survive2 = survive1.filter((g) => !canForceWinInPlies(opp, g.nMe, g.nTri, 3));
      const pool = survive2.length ? survive2 : survive1;
      let bestSc = -1;
      for (const g of pool) {
        g.score = threatScore(g.nMe, opp, g.nTri);
        if (g.score > bestSc) bestSc = g.score;
      }
      const bestResist = pool.filter((g) => g.score === bestSc);
      const m = pickRandom(pickRandom(bestResist).moves);
      return { tri: m.tri, piece: m.piece, value: -1 };
    }

    // Even every move loses immediately: prefer non-suicidal moves over immediate triangle suicide
    const nonSuicide = lossGroups.filter((g) => g.terminalVal === null);
    const fallback = nonSuicide.length ? nonSuicide : lossGroups;
    const m = pickRandom(pickRandom(fallback).moves);
    return { tri: m.tri, piece: m.piece, value: -1 };
  }

  const api = { chooseMove, evaluate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TTTPBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
