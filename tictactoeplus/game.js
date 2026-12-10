// Tic Tac Toe Plus — online 1v1 with no backend.
// Like Physics Review's 1v1, browsers share a room through a public MQTT broker, and open games
// are listed in a lobby: each host publishes a signed, retained lobby/<their key id> message
// (refreshed every 15 s, cleared by a last will when they disconnect). Because anyone can
// publish there, a room is a hash-chained log of signed events (join / move / reset). Every client
// verifies each event's signature (js/sig.js), checks it follows the rules and was made by the
// player whose seat it is, and rebuilds the board from the log. Forged, out-of-turn or illegal
// events are ignored, so nobody can move for another player, take their seat or rename them.
(async function () {
  const BASE = 'suyogbhandari-tictactoeplus/v2';
  const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const N = 4, WIN = 4, MAX_LOG = 800, MAX_MSG = 600000;
  const TURN_MS = 5 * 60 * 1000;   // a player who doesn't move for 5 minutes loses on time
  const MAX_FUTURE = 15000;        // events stamped further in the future than this are rejected
  const TIE_MS = 10000;            // only an event this fresh can lose a same-moment tie
  const RESET_HASH = '471f157327c92233c44e1240b921373a6e8f1e74f962e9655e1e6d6df6c874a3'; // sha256 of the restart password
  const $ = (id) => document.getElementById(id);

  const LOBBY_TTL = 45000;          // a lobby with no heartbeat for this long is treated as gone
  const qs = new URLSearchParams(location.search);
  // One player per tab (kept across refreshes of that tab), so two tabs in the same browser can
  // play each other. A browser-wide identity made a second tab the same player as the first.
  let tabStore = null; try { tabStore = sessionStorage; } catch (e) {}
  const me = await Sig.init('tttp-key-tab', tabStore);
  // A room link carries an unguessable code and the creator's key id. A valid game history has to
  // start with the creator taking a seat, so nobody can pass off a made-up history for the room.
  const validRoom = (r, h) => typeof r === 'string' && /^[a-z0-9]{12,32}$/.test(r) && typeof h === 'string' && /^[0-9a-f]{24}$/.test(h);
  let room = null, host = null, topic = null;

  let log = [];            // [{ env, h }] — verified events, h = sha256 of the event body
  let S = newGame(null);   // board state rebuilt from the log
  let mode = 'piece', err = '', client = null, online = false;

  // ---------- rules ----------
  function newGame(prev) {
    // the last winner goes first; after a draw (or an unfinished game) the other player starts
    const p = prev || { owners: {}, names: {}, starter: 'O' };
    const starter = p.winner === 'X' || p.winner === 'O' ? p.winner : p.starter === 'X' ? 'O' : 'X';
    return { owners: { ...p.owners }, names: { ...p.names }, starter, board: Array(N * N).fill(null), turn: starter,
      tri: { X: 1, O: 1 }, winner: null, winLine: [], last: null };
  }
  function findWin(board, p) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const line = []; let own = 0;
      for (let k = 0; k < WIN; k++) {
        const rr = r + dr * k, cc = c + dc * k;
        if (rr < 0 || rr >= N || cc < 0 || cc >= N) break;
        const v = board[rr * N + cc];
        if (v !== p && v !== 'T') break;
        if (v === p) own++;
        line.push(rr * N + cc);
      }
      // triangles count for both sides, but a line needs at least one of your own pieces
      if (line.length === WIN && own > 0) return line;
    }
    return null;
  }
  function checkEnd(s, mover) {
    for (const p of [mover, mover === 'X' ? 'O' : 'X']) {
      const line = findWin(s.board, p);
      if (line) { s.winner = p; s.winLine = line; return true; }
    }
    if (s.board.every((v) => v)) { s.winner = 'draw'; return true; }
    return false;
  }
  const seatOf = (s, id) => (s.owners.X === id ? 'X' : s.owners.O === id ? 'O' : null);
  const cleanName = (n) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').trim().slice(0, 20) : '');

  // Apply one event signed by `from`. Returns an error message, or null after updating s.
  async function apply(s, b, from) {
    if (b.type === 'join') {
      const name = cleanName(b.name);
      if (b.seat !== 'X' && b.seat !== 'O') return 'Bad seat';
      if (s.owners[b.seat]) return 'Seat taken';
      if (seatOf(s, from)) return 'You already have a seat';
      if (!name) return 'Enter your name first';
      s.owners[b.seat] = from; s.names[b.seat] = name;
      return null;
    }
    const mine = seatOf(s, from);
    if (!mine) return 'Only the two players can do that';
    if (b.type === 'move') {
      if (!s.owners.X || !s.owners.O) return 'Waiting for opponent';
      if (s.winner) return 'Game over';
      if (mine !== s.turn) return 'Not your turn';
      if (!Number.isInteger(b.i) || b.i < 0 || b.i >= N * N || s.board[b.i]) return 'Square taken';
      if (b.kind === 'tri') {
        if (!s.tri[mine]) return 'No triangle left this turn';
        s.board[b.i] = 'T'; s.tri[mine] = 0; s.last = b.i;
        checkEnd(s, mine); // you keep your turn to place your piece
      } else if (b.kind === 'piece') {
        s.board[b.i] = mine; s.last = b.i;
        if (!checkEnd(s, mine)) { s.turn = mine === 'X' ? 'O' : 'X'; s.tri[s.turn] = 1; } // new turn: refill triangle, max 1
      } else return 'Bad move';
      return null;
    }
    if (b.type === 'timeout') {
      if (!s.owners.X || !s.owners.O) return 'Waiting for opponent';
      if (s.winner) return 'Game over';
      if (mine === s.turn) return "It's your turn";
      if (!(b.ts - s.lastTs >= TURN_MS)) return 'Their 5 minutes are not up yet';
      s.winner = mine; s.winLine = []; s.byTime = true;
      return null;
    }
    if (b.type === 'reset') {
      if (!s.winner && (typeof b.pw !== 'string' || (await Sig.sha(b.pw)) !== RESET_HASH)) return 'Wrong password';
      Object.assign(s, newGame(s));
      return null;
    }
    return 'Unknown action';
  }

  // Longest valid prefix of a received log: signatures, chain links and rules all have to check out.
  async function validPrefix(envs) {
    const out = [], s = newGame(null);
    let prev = '0';
    for (let idx = 0; idx < envs.length && idx < MAX_LOG; idx++) {
      const env = envs[idx], v = await Sig.verify(env);
      if (!v) break;
      const b = v.body;
      if (b.room !== room || b.seq !== idx || b.prev !== prev) break;
      if (idx === 0 && (b.type !== 'join' || v.from !== host)) break;
      if (typeof b.ts !== 'number' || b.ts < (s.lastTs || 0) || b.ts > Date.now() + MAX_FUTURE) break;
      if (await apply(s, b, v.from)) break;
      s.lastTs = b.ts;
      prev = await Sig.sha(env.b);
      out.push({ env, h: prev, ts: b.ts });
    }
    return { entries: out, state: s };
  }
  // Prefer the longer history; break ties (two events at once) the same way on every client.
  const better = (a, b) => a.length !== b.length ? a.length > b.length : a.length > 0 && a[a.length - 1].h < b[b.length - 1].h;
  const same = (a, b) => a.length === b.length && (!a.length || a[a.length - 1].h === b[b.length - 1].h);

  // ---------- network ----------
  let queue = Promise.resolve();
  const serial = (fn) => (queue = queue.then(fn).catch((e) => console.error(e)));
  let repairTimer = null;
  function publish() {
    if (!client || !client.connected) { err = 'Offline — reconnecting…'; render(); return; }
    client.publish(topic, JSON.stringify({ log: log.map((e) => e.env) }), { retain: true, qos: 1 });
  }
  // Someone published an older, shorter or tampered log: put the good one back.
  function scheduleRepair() {
    clearTimeout(repairTimer);
    repairTimer = setTimeout(() => serial(publish), 800 + Math.random() * 1200);
  }
  // A history we already have can only be extended, never rewritten. The one exception is the
  // newest event while it is a few seconds old, so two events sent at the same moment settle the
  // same way for everyone.
  const extendsOurs = (a) => log.every((e, k) => (a[k] && a[k].h === e.h) || (k === log.length - 1 && Date.now() - e.ts < TIE_MS));
  async function onLog(envs) {
    const r = await validPrefix(envs);
    if (better(r.entries, log) && extendsOurs(r.entries)) { log = r.entries; S = r.state; afterUpdate(); render(); }
    else if (log.length && !same(r.entries, log)) scheduleRepair();
  }
  async function act(body) {
    if (local || botMode) return actOffline(body);
    if (!room) return;
    if (!log.length && me !== host) { err = 'Waiting for the person who made this room to pick a side'; return render(); }
    Object.assign(body, { room, seq: log.length, prev: log.length ? log[log.length - 1].h : '0', ts: Math.max(Date.now(), S.lastTs || 0) });
    const test = structuredClone(S);
    const e = await apply(test, body, me);
    if (e) { err = e; return render(); }
    test.lastTs = body.ts;
    const env = await Sig.sign(body);
    log.push({ env, h: await Sig.sha(env.b), ts: body.ts });
    S = test; mode = 'piece';
    afterUpdate(); render(); publish();
  }

  // ---------- offline modes: local 2-player & optimal bot ----------
  // Same rules (apply), no network.
  let local = false;
  let botMode = null; // null | 'X' (human X, bot O) | 'O' (human O, bot X) | 'watch' (Bot vs Bot)
  let botToken = 0;
  let botThinking = false;
  const LOCAL = { X: 'local-X', O: 'local-O' };
  const isBotSeat = (seat) => !!botMode && (botMode === 'watch' || seat !== botMode);
  async function actOffline(body) {
    if (body.type === 'reset') {
      botToken++; botThinking = false;
      if (botMode) {
        const owners = { ...S.owners }, names = { ...S.names };
        S = newGame(null);
        S.owners = owners; S.names = names;
      } else {
        Object.assign(S, newGame(S));
      }
      S.lastTs = Date.now(); mode = 'piece';
      render();
      maybeScheduleBot();
      return;
    }
    const test = structuredClone(S);
    const e = await apply(test, { ...body, ts: Date.now() }, S.owners[S.turn]);
    if (e) { err = e; return render(); }
    S = test; mode = 'piece';
    render();
    if (botMode && !S.winner && isBotSeat(S.turn)) maybeScheduleBot();
  }
  function startLocal() {
    const nx = cleanName($('localX').value) || 'Player 1', no = cleanName($('localO').value) || 'Player 2';
    if (nx === no) { $('localMsg').textContent = 'Give the two players different names.'; return; }
    try { localStorage.setItem('tttp-local', JSON.stringify([nx, no])); } catch (e) {}
    leaveRoom();
    local = true;
    S = newGame(null);
    S.owners = { ...LOCAL }; S.names = { X: nx, O: no }; S.lastTs = Date.now();
    $('share').textContent = '';
    screen('game'); render();
  }
  function startBot(m) {
    leaveRoom();
    botMode = m;
    botToken++;
    botThinking = false;
    S = newGame(null);
    S.owners = { ...LOCAL };
    S.names = m === 'watch' ? { X: 'Bot 1', O: 'Bot 2' }
      : m === 'X' ? { X: 'You', O: 'Optimal Bot' }
      : { X: 'Optimal Bot', O: 'You' };
    S.lastTs = Date.now();
    $('share').textContent = '';
    screen('game'); render();
    maybeScheduleBot();
  }
  function maybeScheduleBot() {
    if (!botMode || S.winner || !isBotSeat(S.turn) || botThinking || typeof TTTPBot === 'undefined') return;
    botThinking = true;
    const tok = ++botToken;
    const stepDelay = botMode === 'watch' ? 480 : 340;
    const turn = S.turn;
    const move = TTTPBot.chooseMove(S.board, turn);
    const finishBotTurn = () => {
      if (tok !== botToken || !botMode || S.winner) return;
      botThinking = false;
      if (move.piece >= 0) serial(() => tok === botToken && actOffline({ type: 'move', kind: 'piece', i: move.piece }));
    };
    setTimeout(() => {
      if (tok !== botToken || !botMode || S.winner) return;
      if (move.tri >= 0) {
        serial(() => tok === botToken && actOffline({ type: 'move', kind: 'tri', i: move.tri })).then(() => {
          if (tok !== botToken || !botMode) return;
          if (S.winner || move.piece < 0) { botThinking = false; render(); return; }
          setTimeout(finishBotTurn, stepDelay);
        });
      } else {
        finishBotTurn();
      }
    }, stepDelay);
  }
  // Which seat this screen controls: online it's yours; local it's whoever's turn it is; bot mode it's your seat.
  const mySeat = () => (local ? S.turn : botMode ? (botMode === 'watch' ? null : botMode) : seatOf(S, me));

  // Every player stays connected to both relays and sends everything to both, so two players can
  // never end up on different relays (which used to happen when the first one was slow to answer).
  // `client` fans out to whichever connections are up; duplicate messages are harmless.
  const conns = [];
  client = {
    get connected() { return conns.some((c) => c.connected); },
    publish(t, p, o) { for (const c of conns) if (c.connected) c.publish(t, p, o); },
    subscribe(t, o, cb) { for (const c of conns) if (c.connected) c.subscribe(t, o, () => cb && cb()); },
    unsubscribe(t) { for (const c of conns) if (c.connected) c.unsubscribe(t); },
  };
  function setOnline() {
    online = client.connected;
    $('net').textContent = online ? 'Online · moves are signed and checked' : 'Offline — reconnecting…';
    render(); renderLobbies();
  }
  function connect() {
    $('net').textContent = 'Connecting to the game relay…';
    const will = { topic: `${BASE}/lobby/${me}`, payload: JSON.stringify(closedEnv), retain: true, qos: 1 };
    for (const url of BROKERS) {
      const c = mqtt.connect(url, { clientId: 'ttt_' + Sig.randomCode(14), clean: true, connectTimeout: 8000, reconnectPeriod: 3000, keepalive: 20, will });
      conns.push(c);
      c.on('connect', () => {
        c.subscribe(`${BASE}/lobby/+`, { qos: 1 });
        if (topic) c.subscribe(topic, { qos: 1 }, requestSync);
        if (hosting) publishLobby();
        setOnline();
      });
      c.on('offline', setOnline);
      c.on('message', onMessage);
    }
  }
  function onMessage(t, buf) {
      if (buf.length > MAX_MSG) return;
      if (t.startsWith(`${BASE}/lobby/`)) { onLobby(t.slice(BASE.length + 7), buf).catch(() => {}); return; }
      if (t !== topic) return;
      let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
      if (m && m.sync === 1) { if (log.length) scheduleRepair(); return; } // someone new asked for the game
      if (!m || !Array.isArray(m.log)) return;
      serial(() => onLog(m.log));
  }
  // The relay doesn't reliably keep the room's saved (retained) log, so a newcomer asks the
  // players in the room to send it live. Keeps asking until a game history arrives.
  function requestSync() {
    if (topic && !log.length && client && client.connected) client.publish(topic, '{"sync":1}', { qos: 1 });
  }
  setInterval(() => { if (room && !log.length) { requestSync(); render(); } }, 2500);

  // ---------- lobbies ----------
  const lobbies = new Map();
  let hosting = false, lobbyTimer = null, pendingJoin = null, closedEnv = null;
  async function onLobby(id, buf) {
    let env; try { env = JSON.parse(buf.toString()); } catch (e) { return; }
    const v = await Sig.verify(env);
    if (!v || v.from !== id) return; // only a lobby's own host can list or close it
    const l = v.body;
    if (l.closed || l.status !== 'open' || l.host !== id || !validRoom(l.room, l.host)) lobbies.delete(id);
    else lobbies.set(id, { room: l.room, host: id, name: cleanName(l.name) || 'Someone', created: +l.created || Date.now(), ts: +l.ts || 0 });
    renderLobbies();
  }
  const openLobbies = () => [...lobbies.values()]
    .filter((l) => l.host !== me && Date.now() - l.ts < LOBBY_TTL && l.room !== room)
    .sort((a, b) => b.created - a.created);
  async function publishLobby() {
    if (!hosting || !client || !client.connected) return;
    const env = await Sig.sign({ status: 'open', room, host: me, name: S.names.X || myName(), created: hosting, ts: Date.now() });
    if (hosting) client.publish(`${BASE}/lobby/${me}`, JSON.stringify(env), { retain: true, qos: 1 });
  }
  function closeLobby() {
    if (!hosting) return;
    hosting = false; clearInterval(lobbyTimer);
    if (client && client.connected) client.publish(`${BASE}/lobby/${me}`, JSON.stringify(closedEnv), { retain: true, qos: 1 });
  }
  // Called whenever the game state changes.
  function afterUpdate() {
    if (hosting && S.owners.X && S.owners.O) closeLobby(); // full: take it off the list
    if (pendingJoin && log.length) {
      const name = pendingJoin.name; clearTimeout(pendingJoin.timer); pendingJoin = null;
      if (!seatOf(S, me) && S.owners.X && !S.owners.O) serial(() => act({ type: 'join', seat: 'O', name }));
      else if (!seatOf(S, me)) err = 'Someone else just took that seat — you are watching';
    }
    saveRoom();
    autoSeat();
  }
  // The relay doesn't keep games, so each browser keeps its rooms' logs (last 5 rooms). A player
  // who refreshes or reopens the link restores the game and can send it to the other player.
  const ROOMS_KEY = 'tttp-rooms';
  function savedRooms() { try { return JSON.parse(localStorage.getItem(ROOMS_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveRoom() {
    if (!room || local || botMode || !log.length) return;
    const all = savedRooms(); delete all[room];
    all[room] = log.map((e) => e.env);
    const keys = Object.keys(all); for (const k of keys.slice(0, Math.max(0, keys.length - 5))) delete all[k];
    try { localStorage.setItem(ROOMS_KEY, JSON.stringify(all)); } catch (e) {}
  }
  // Nobody picks a side: opening a game link puts you in whichever seat is free (the host is X).
  let seating = false, enteredAt = 0;
  function autoSeat() {
    if (local || botMode || !room || pendingJoin || seating || !log.length || seatOf(S, me)) return;
    const seat = freeSeat(), name = cleanName($('name').value) || myName();
    if (!seat || !name) return; // full: watch; no name yet: the name box asks for one
    rememberName(name);
    seating = true;
    serial(() => act({ type: 'join', seat, name })).then(() => { seating = false; render(); });
  }
  const freeSeat = () => (!S.owners.X ? 'X' : !S.owners.O ? 'O' : null);

  function enterRoom(r, h) {
    if (topic && client) client.unsubscribe(topic);
    room = r; host = h; topic = `${BASE}/room/${room}`;
    log = []; S = newGame(null); mode = 'piece';
    history.replaceState(null, '', `?room=${room}&host=${host}`);
    $('share').textContent = 'Or send this link to a friend: ' + location.href;
    enteredAt = Date.now();
    const saved = savedRooms()[room];
    if (Array.isArray(saved)) serial(() => onLog(saved));
    if (client && client.connected) client.subscribe(topic, { qos: 1 }, requestSync);
    screen('game'); render();
  }
  function leaveRoom() {
    local = false;
    botMode = null;
    botToken++;
    botThinking = false;
    closeLobby();
    if (pendingJoin) { clearTimeout(pendingJoin.timer); pendingJoin = null; }
    if (topic && client) client.unsubscribe(topic);
    room = host = topic = null; log = []; S = newGame(null);
    history.replaceState(null, '', location.pathname);
    screen('lobby'); renderLobbies();
  }
  function myName() { return cleanName($('lobbyName').value) || cleanName($('name').value); }
  function rememberName(n) { try { localStorage.setItem('tttp-name', n); } catch (e) {} $('lobbyName').value = $('name').value = n; }
  function createLobby() {
    const name = myName();
    if (!name) { $('lobbyMsg').textContent = 'Enter your name first.'; $('lobbyName').focus(); return; }
    rememberName(name);
    enterRoom(Sig.randomCode(16), me);
    serial(() => act({ type: 'join', seat: 'X', name })).then(() => {
      if (seatOf(S, me) !== 'X') return;
      hosting = Date.now();
      publishLobby(); clearInterval(lobbyTimer); lobbyTimer = setInterval(publishLobby, 15000);
    });
  }
  function joinLobby(l) {
    const name = myName();
    if (!name) { $('lobbyMsg').textContent = 'Enter your name first.'; $('lobbyName').focus(); return; }
    rememberName(name);
    enterRoom(l.room, l.host);
    pendingJoin = { name, timer: setTimeout(() => {
      if (!pendingJoin) return;
      leaveRoom();
      $('lobbyMsg').textContent = `Couldn't reach ${l.name}'s game — they may have left.`;
    }, 8000) };
  }
  function renderLobbies() {
    const el = $('lobbyList');
    $('netDot').className = 'dot' + (online ? ' on' : '');
    $('netText').textContent = online ? 'Live' : 'Connecting…';
    $('createBtn').disabled = !online;
    if (!online) { el.innerHTML = '<div class="empty">Connecting to the lobby server…</div>'; return; }
    const list = openLobbies();
    if (!list.length) { el.innerHTML = '<div class="empty">No open lobbies right now. Create one and it shows up here for anyone else on this page.</div>'; return; }
    el.textContent = '';
    for (const l of list) {
      const row = document.createElement('div'), meta = document.createElement('div'), b = document.createElement('b'), sub = document.createElement('span'), btn = document.createElement('button');
      row.className = 'lobby'; meta.className = 'meta';
      const age = Math.max(0, Math.round((Date.now() - l.created) / 60000));
      b.textContent = `${l.name}'s game`;
      sub.textContent = `waiting for an opponent · ${age ? age + ' min ago' : 'just now'}`;
      btn.textContent = 'Join'; btn.className = 'primary'; btn.onclick = () => joinLobby(l);
      meta.append(b, sub);
      row.innerHTML = '<span class="dot on"></span>';
      row.append(meta, btn);
      el.append(row);
    }
  }
  setInterval(renderLobbies, 5000);
  function screen(name) {
    $('lobbyScreen').hidden = name !== 'lobby';
    $('gameScreen').hidden = name !== 'game';
    $('lobbyMsg').textContent = $('localMsg').textContent = '';
  }

  // ---------- UI ----------
  function render() {
    const b = $('board');
    if (b.children.length !== N * N) {
      b.innerHTML = '';
      for (let i = 0; i < N * N; i++) { const d = document.createElement('div'); d.className = 'c'; d.onclick = () => clickCell(i); b.appendChild(d); }
    }
    S.board.forEach((v, i) => {
      const d = b.children[i];
      d.textContent = v === 'T' ? '▲' : (v || '');
      d.className = 'c ' + (v || '') + (S.winLine.includes(i) ? ' win' : '') + (S.last === i ? ' last' : '');
    });
    const mine = mySeat(), seated = { X: !!S.owners.X, O: !!S.owners.O };
    const nm = (s) => (S.names[s] ? `${S.names[s]} (${s})` : s);
    const seats = $('seats'); seats.textContent = '';
    $('nameRow').style.display = mine || local || botMode || !freeSeat() ? 'none' : '';
    if (local) seats.textContent = `${nm('X')} vs ${nm('O')} · same computer`;
    else if (botMode) seats.textContent = `${nm('X')} vs ${nm('O')} · optimal solver`;
    else if (mine) seats.textContent = `You are ${nm(mine)}` + (seated.X && seated.O ? ` vs ${nm(mine === 'X' ? 'O' : 'X')}` : '');
    else if (freeSeat()) {
      const btn = document.createElement('button');
      btn.textContent = 'Join game'; btn.className = 'primary';
      btn.disabled = !online || !log.length || seating;
      btn.onclick = join;
      seats.appendChild(btn);
    } else seats.textContent = `${nm('X')} vs ${nm('O')} · watching`;
    const myTurn = mine && mine === S.turn && !S.winner && seated.X && seated.O;
    const hasTri = mine && S.tri[mine] > 0;
    if (!hasTri && mode === 'tri') mode = 'piece';
    $('bPiece').disabled = botMode === 'watch';
    $('bTri').disabled = !myTurn || !hasTri;
    $('bPiece').className = mode === 'piece' ? 'on' : '';
    $('bTri').className = mode === 'tri' ? 'on' : '';
    $('bSwap').hidden = !(botMode === 'X' || botMode === 'O');
    $('bReset').disabled = !mine && !botMode;
    let st;
    if (local) st = S.winner === 'draw' ? 'Draw!' : S.winner ? `${nm(S.winner)} wins! 🎉`
      : `${nm(S.turn)}'s turn — ` + (hasTri ? '▲ available' : 'place your piece');
    else if (botMode) {
      if (S.winner === 'draw') st = 'Draw!';
      else if (S.winner) st = botMode === 'watch' ? `${nm(S.winner)} wins! 🎉` : (S.winner === botMode ? 'You win! 🎉' : 'Optimal Bot wins!');
      else if (isBotSeat(S.turn)) st = `${nm(S.turn)} is moving…`;
      else st = hasTri ? 'Your turn — ▲ available' : 'Your turn — place your piece';
    }
    else if (!online) st = 'Connecting…';
    else if (S.winner === 'draw') st = 'Draw!';
    else if (S.winner) st = (S.winner === mine ? 'You win' : `${nm(S.winner)} wins`) + (S.byTime ? ' on time' : '') + (S.winner === mine ? '! 🎉' : '!');
    else if (!seated.X || !seated.O) st = mine ? 'Waiting for opponent…' : !log.length ? (Date.now() - enteredAt > 10000 ? "Can't reach the other player — ask them to refresh their page" : 'Loading the game…') : seating ? 'Joining…' : 'Enter your name to join';
    else if (myTurn) st = hasTri ? 'Your turn — ▲ available' : 'Your turn — place your piece';
    else st = mine ? `${nm(S.turn)}'s turn` : `Spectating — ${nm(S.turn)}'s turn`;
    if (!room && !local && !botMode) return;
    $('status').textContent = err ? `${st} · ${err}` : st;
    err = '';
    renderTimer();
  }
  // Turn clock: shows the time left; when the other player runs out, this client claims the win.
  // In bot mode, repurposes this line to show the exact solver verdict for the current board.
  let claiming = false, lastEvalKey = '', lastEvalText = '';
  function renderTimer() {
    const t = $('timer'), mine = seatOf(S, me);
    if (local) { t.textContent = ''; return; }
    if (botMode) {
      t.className = '';
      if (S.winner || typeof TTTPBot === 'undefined') { t.textContent = ''; return; }
      const k = S.board.join(',') + '|' + S.turn + '|' + S.tri[S.turn];
      if (k !== lastEvalKey) {
        lastEvalKey = k;
        const ev = TTTPBot.evaluate(S.board, S.turn, S.tri[S.turn] > 0);
        const forcedWinner = ev === 1 ? S.turn : ev === -1 ? (S.turn === 'X' ? 'O' : 'X') : null;
        lastEvalText = forcedWinner ? `Solver: ${forcedWinner} has a forced win` : 'Solver: Draw with optimal play';
      }
      t.textContent = lastEvalText;
      return;
    }
    if (!S.owners.X || !S.owners.O || S.winner || !S.lastTs) { t.textContent = ''; return; }
    const left = Math.max(0, TURN_MS - (Date.now() - S.lastTs));
    const mm = Math.floor(left / 60000), ss = String(Math.floor(left / 1000) % 60).padStart(2, '0');
    t.textContent = `${S.turn === mine ? 'Your' : `${S.names[S.turn] || S.turn}'s`} time to move: ${mm}:${ss}`;
    t.className = left < 60000 ? 'low' : '';
    if (!left && mine && mine !== S.turn && !claiming) {
      claiming = true;
      serial(() => act({ type: 'timeout' })).then(() => { claiming = false; });
    }
  }
  setInterval(renderTimer, 1000);
  function join() {
    if (!cleanName($('name').value) && !myName()) { err = 'Enter your name first'; $('name').focus(); return render(); }
    autoSeat();
  }
  $('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  function clickCell(i) {
    const mine = mySeat();
    if (!mine || S.board[i] || S.winner || mine !== S.turn) return;
    const kind = mode;
    serial(() => act({ type: 'move', kind, i }));
  }
  $('bPiece').onclick = () => { mode = 'piece'; render(); };
  $('bTri').onclick = () => { mode = 'tri'; render(); };
  $('bReset').onclick = () => {
    if (local || botMode) return serial(() => act({ type: 'reset' }));
    if (!seatOf(S, me)) return;
    if (S.winner) return serial(() => act({ type: 'reset' }));
    const pw = prompt('The game is not finished yet. Enter the password to restart:');
    if (pw !== null) serial(() => act({ type: 'reset', pw }));
  };
  $('bSwap').onclick = () => {
    if (botMode === 'X' || botMode === 'O') startBot(botMode === 'X' ? 'O' : 'X');
  };
  $('createBtn').onclick = createLobby;
  $('localBtn').onclick = startLocal;
  $('botXBtn').onclick = () => startBot('X');
  $('botOBtn').onclick = () => startBot('O');
  $('botWatchBtn').onclick = () => startBot('watch');
  try { const [a, b] = JSON.parse(localStorage.getItem('tttp-local') || '[]'); $('localX').value = a || ''; $('localO').value = b || ''; } catch (e) {}
  $('lobbyName').addEventListener('keydown', (e) => { if (e.key === 'Enter') createLobby(); });
  $('bLeave').onclick = () => {
    const mine = seatOf(S, me);
    if (local && !S.winner && S.board.some((v) => v) && !confirm('Leave this game? It will be lost.')) return;
    if (!local && !botMode && mine && S.owners.X && S.owners.O && !S.winner && !confirm('Leave this game? You can come back with the link.')) return;
    leaveRoom();
  };
  try { $('name').value = $('lobbyName').value = localStorage.getItem('tttp-name') || ''; } catch (e) {}
  closedEnv = await Sig.sign({ closed: true, host: me });
  window.addEventListener('beforeunload', closeLobby);
  // A shared link goes straight to its game; otherwise start at the lobby list.
  const linkRoom = (qs.get('room') || '').toLowerCase(), linkHost = (qs.get('host') || '').toLowerCase();
  if (validRoom(linkRoom, linkHost)) enterRoom(linkRoom, linkHost);
  else screen('lobby');
  renderLobbies();
  connect();
})();
