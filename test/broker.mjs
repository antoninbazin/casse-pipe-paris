// a local MQTT relay over WebSocket for the multiplayer test: node test/broker.mjs [port]
import { createRequire } from 'module'; import { WebSocketServer, createWebSocketStream } from 'ws';
const require = createRequire(import.meta.url), A = require('aedes'), make = A.createBroker || (A.Aedes && A.Aedes.createBroker) || (A.default && A.default.createBroker), broker = make ? await make() : typeof A === 'function' ? A() : new (A.Aedes || A.default)();
const wss = new WebSocketServer({ port: +process.argv[2] || 9001, host: '127.0.0.1', handleProtocols: p => (p.has('mqtt') ? 'mqtt' : false) });
wss.on('connection', (s, req) => broker.handle(createWebSocketStream(s), req)); console.log('relay on', +process.argv[2] || 9001);
