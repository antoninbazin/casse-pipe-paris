import { b64, unb64 } from './voice.js';
// Multiplayer: riders who share a room code see each other in the same streets.
// Every player keeps an ordinary secure WebSocket open to public MQTT relays and publishes its state on the topic of the room;
// nothing has to cross between the players' own networks (the earlier peer-to-peer link failed between a phone and a desktop).
// Several relays are joined at once and duplicates are dropped, so two players meet as soon as they share one working relay.
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder(), CHUNK = 12000, look = o => (Array.isArray(o) ? o.slice(0, 20).map(v => v | 0) : null);        // CHUNK: characters of a voice clip carried by one message
// the vehicles of a mission in progress (a pursuer, a guide, rivals…), so that the friends see them too: [[type, x, z, heading, colour]…]
const cast = m => (Array.isArray(m) ? m.slice(0, 6).filter(q => Array.isArray(q) && typeof q[0] === 'string' && q[0].length < 10 && Number.isFinite(+q[1] + +q[2] + +q[3])).map(q => [q[0], +q[1], +q[2], +q[3], q[4] | 0]) : null);
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (type, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; len.push(d); } while (n > 0); return new Uint8Array([type, ...len, ...body]); };

// A minimal MQTT 3.1.1 client: connect, subscribe to one filter, publish at QoS 0, keep alive, reconnect.
function mqttLink(url, clientId, filter, onMessage, note) {
  let ws = null, alive = false, closed = false, buf = new Uint8Array(0), ping = null, retry = null, tries = 0;
  const L = { url, get alive() { return alive; }, fails: 0, echo: 0 };
  const handle = (type, body) => {
    if (type === 2) { if (body[1] !== 0) { note('refused', url); return ws.close(); } alive = true; L.fails = 0; tries = 0; note('relay', url); ws.send(packet(0x82, [0, 1, ...str(filter), 0])); ping = setInterval(() => { if (alive) ws.send(packet(0xC0, [])); }, 15000); }
    else if (type === 3) { const tl = (body[0] << 8) | body[1]; onMessage(dec.decode(body.subarray(2, 2 + tl)), dec.decode(body.subarray(2 + tl)), L); }
  };
  const feed = chunk => {                                                  // a frame may hold several packets, or a part of one
    const m = new Uint8Array(buf.length + chunk.length); m.set(buf); m.set(chunk, buf.length); buf = m;
    for (;;) { if (buf.length < 2) return; let len = 0, mul = 1, i = 1, ok = false; for (; i < Math.min(5, buf.length); i++) { len += (buf[i] & 127) * mul; mul *= 128; if (!(buf[i] & 128)) { ok = true; i++; break; } } if (!ok || buf.length < i + len) return; handle(buf[0] >> 4, buf.subarray(i, i + len)); buf = buf.slice(i + len); }
  };
  const open = () => {
    if (closed) return; try { ws = new WebSocket(url, 'mqtt'); } catch (e) { L.fails++; return; } ws.binaryType = 'arraybuffer'; buf = new Uint8Array(0);
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str(clientId)]));
    ws.onmessage = e => { if (typeof e.data !== 'string') feed(new Uint8Array(e.data)); };
    ws.onclose = () => { if (alive) note('relay lost', url); alive = false; L.echo = 0; clearInterval(ping); if (!closed) { L.fails++; retry = setTimeout(open, Math.min(15000, 1500 * ++tries)); } };
    ws.onerror = () => { /* onclose follows */ };
  };
  L.publish = (topic, text) => { if (alive && ws.readyState === 1) ws.send(packet(0x30, [...str(topic), ...enc.encode(text)])); };
  L.close = () => { closed = true; clearTimeout(retry); clearInterval(ping); try { if (alive) ws.send(packet(0xE0, [])); ws.close(); } catch (e) { /* gone */ } alive = false; };
  open(); return L;
}

export function makeNet(opt = {}) {
  const urls = opt.relays || RELAYS, peers = new Map(), handlers = [], log = [], seenEv = [], note = (k, d) => { log.push([Math.round(performance.now()), k, d == null ? '' : String(d).slice(0, 80)]); if (log.length > 60) log.shift(); if (k === 'relay') hello = 3; };
  let lookKey = '', lookN = 0, links = [], status = 'off', code = '', myId = '', topic = '', seq = 0, sendT = 0, since = 0, hello = 0, helloT = 0, clip = 0, vT = 0; const clips = new Map(), vq = [];
  const emit = (k, d, from) => handlers.forEach(h => h(k, d, from));
  const got = (t, text, link) => {
    const id = t.slice(topic.length); if (!id || !t.startsWith(topic)) return; if (id === myId) { if (!link.echo) note('echo', link.url); link.echo = performance.now(); return; }   /* our own signal coming back: this relay really carries the room */ let msg; try { msg = JSON.parse(text); } catch (e) { return; } if (!msg || typeof msg !== 'object') return; const q = +msg.q || 0;
    if (msg.t === 's') { let p = peers.get(id); if (p && q <= p.q && q > p.q - 5000) return;                           // the same state came through another relay
      if (!p) { p = { id, x: +msg.x || 0, z: +msg.z || 0, a: +msg.a || 0 }; peers.set(id, p); emit('join', { n: String(msg.n || '?').slice(0, 14) }, id); }
      Object.assign(p, { q, n: String(msg.n || '?').slice(0, 14), tx: +msg.x || 0, tz: +msg.z || 0, ta: +msg.a || 0, l: +msg.l || 0, v: +msg.v || 0, f: msg.f ? 1 : 0, y: Math.max(0, Math.min(400, +msg.y || 0)), c: msg.c | 0, k: msg.k | 0, m: cast(msg.m), j: typeof msg.j === 'string' ? msg.j.slice(0, 16) : '', seen: performance.now() }); if (msg.o) p.o = look(msg.o); }             /* the look comes every couple of seconds, or when it changes */
    else if (msg.t === 'v') {                                              // a piece of a voice clip: kept until the clip is whole (pieces come in any order, and several times over)
      const i = msg.i | 0, k = msg.k | 0, m = msg.m | 0, key = id + ':' + i; if (m < 1 || m > 8 || k < 0 || k >= m || typeof msg.d !== 'string' || msg.d.length > CHUNK) return;
      let c = clips.get(key); if (!c) { c = { parts: new Array(m), n: 0, m, t: performance.now() }; clips.set(key, c); } if (!c.parts || c.m !== m || c.parts[k] != null) return; c.parts[k] = msg.d;
      if (++c.n === m) { const text = c.parts.join(''); c.parts = null; let bytes; try { bytes = unb64(text); } catch (e) { return; } emit('voice', { bytes }, id); } }
    else if (msg.t === 'e') { const key = id + ':' + q; if (seenEv.includes(key)) return; seenEv.push(key); if (seenEv.length > 80) seenEv.shift(); if (msg.k === 'left') { peers.delete(id); return; } emit(String(msg.k), msg.d && typeof msg.d === 'object' ? msg.d : {}, id); }
  };
  const send = msg => { if (!links.length) return; msg.q = ++seq; const text = JSON.stringify(msg); for (const l of links) l.publish(topic + myId, text); };
  const close = () => { for (const l of links) l.close(); links = []; peers.clear(); clips.clear(); vq.length = 0; };
  function join(c) {
    if (links.length) { send({ t: 'e', k: 'left' }); close(); } code = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); if (!code) { status = 'off'; return; }
    myId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); topic = 'cassepipe2/v3/' + code + '/'; seq = 0; status = 'connecting'; since = performance.now(); note('join', code);
    links = urls.map(u => mqttLink(u, 'cp2-' + myId, topic + '+', got, note));
  }
  return {
    get id() { return myId; },
    peers, log, join, leave() { if (links.length) send({ t: 'e', k: 'left' }); close(); status = 'off'; code = ''; }, on: h => handlers.push(h), event: (k, d) => send({ t: 'e', k, d }),
    // a packed voice clip for everyone in the room; it leaves in a few messages spread over half a second
    voice(bytes) { if (!bytes || !bytes.length || !links.some(l => l.alive)) return false; const text = b64(bytes), m = Math.ceil(text.length / CHUNK), i = ++clip; if (m > 8) return false; for (let k = 0; k < m; k++) vq.push({ t: 'v', i, k, m, d: text.slice(k * CHUNK, (k + 1) * CHUNK) }); return true; },
    get sending() { return vq.length; },
    get status() { return status; }, get code() { return code; }, get count() { return peers.size; }, get relays() { return links.filter(l => l.alive).length + '/' + links.length; }, get checked() { return links.filter(l => l.alive && l.echo).length; },
    // me: { n, x, z, a, l, v, f, c, k, o, m, j } or null while not in the street (o: the look; m: the vehicles of his mission; j: whose mission he is doing)
    tick(dt, me) {
      if (status === 'off') return; const now = performance.now(), up = links.some(l => l.alive);
      status = up ? 'on' : now - since > 12000 && links.every(l => l.fails > 0) ? 'error' : 'connecting'; if (up) since = now;
      for (const [id, p] of peers) { if (now - p.seen > 6000) { peers.delete(id); continue; } const k = Math.min(1, dt * 8); p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k; p.a += Math.atan2(Math.sin(p.ta - p.a), Math.cos(p.ta - p.a)) * k; }
      if (vq.length && up && (vT -= dt) <= 0) { vT = 0.08; send(vq.shift()); } for (const [key, c] of clips) if (now - c.t > 30000) clips.delete(key);
      if (hello > 0 && up && (helloT -= dt) <= 0) { hello--; helloT = 0.7; send({ t: 'p' }); }                 // a few signals of our own once a relay answers: their echo proves the round trip
      if ((sendT -= dt) <= 0 && me && up) { sendT = 0.13; send({ t: 's', n: me.n, x: Math.round(me.x * 100) / 100, z: Math.round(me.z * 100) / 100, a: Math.round(me.a * 1000) / 1000, l: Math.round(me.l * 100) / 100, v: Math.round(me.v * 10) / 10, f: me.f ? 1 : 0, y: me.y ? Math.round(me.y) : undefined, c: me.c | 0, k: me.k | 0, m: me.m && me.m.length ? me.m : undefined, j: me.j || undefined, o: (() => { const o = look(me.o), key = o ? o.join() : ''; if (key !== lookKey || ++lookN >= 15) { lookKey = key; lookN = 0; return o || undefined; } return undefined; })() }); }
    },
  };
}
