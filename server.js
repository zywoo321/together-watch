const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const port = Number(process.env.PORT || 3000);
const publicDir = path.join(__dirname, 'public');
const rooms = new Map();

function roomFor(code) {
  if (!rooms.has(code)) {
    rooms.set(code, { clients: new Set(), videoUrl: '', sourceKey: '', status: 'paused', position: 0, rate: 1, updatedAt: Date.now() });
  }
  return rooms.get(code);
}

function snapshot(room) {
  const elapsed = room.status === 'playing' ? (Date.now() - room.updatedAt) / 1000 : 0;
  return { videoUrl: room.videoUrl, sourceKey: room.sourceKey, status: room.status, position: Math.max(0, room.position + elapsed), rate: room.rate, updatedAt: Date.now() };
}

function broadcast(room, payload, except) {
  const message = JSON.stringify(payload);
  for (const client of room.clients) {
    if (client !== except && client.readyState === 1) client.send(message);
  }
}

function contentType(file) {
  return { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' }[path.extname(file)] || 'application/octet-stream';
}

const server = http.createServer((request, response) => {
  if (request.url === '/healthz') {
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify({ ok: true }));
    return;
  }
  const requested = request.url === '/' ? '/index.html' : request.url.split('?')[0];
  const file = path.normalize(path.join(publicDir, requested));
  if (!file.startsWith(publicDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    response.writeHead(404); response.end('Not found'); return;
  }
  response.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(response);
});

function sendFrame(socket, text) {
  const payload = Buffer.from(text);
  let header;
  if (payload.length < 126) header = Buffer.from([0x81, payload.length]);
  else if (payload.length < 65536) { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 126; header.writeUInt16BE(payload.length, 2); }
  else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(payload.length), 2); }
  socket.write(Buffer.concat([header, payload]));
}

function parseFrames(socket, chunk, onMessage) {
  socket.frameBuffer = Buffer.concat([socket.frameBuffer || Buffer.alloc(0), chunk]);
  while (socket.frameBuffer.length >= 2) {
    const first = socket.frameBuffer[0]; const second = socket.frameBuffer[1];
    const opcode = first & 0x0f; const masked = (second & 0x80) !== 0; let offset = 2; let length = second & 0x7f;
    if (length === 126) { if (socket.frameBuffer.length < 4) return; length = socket.frameBuffer.readUInt16BE(2); offset = 4; }
    else if (length === 127) { if (socket.frameBuffer.length < 10) return; length = Number(socket.frameBuffer.readBigUInt64BE(2)); offset = 10; }
    if (masked) offset += 4;
    if (socket.frameBuffer.length < offset + length) return;
    let payload = socket.frameBuffer.subarray(offset, offset + length);
    if (masked) { const mask = socket.frameBuffer.subarray(offset - 4, offset); payload = Buffer.from(payload); for (let index = 0; index < payload.length; index += 1) payload[index] ^= mask[index % 4]; }
    socket.frameBuffer = socket.frameBuffer.subarray(offset + length);
    if (opcode === 0x1) onMessage(payload.toString());
    if (opcode === 0x8) socket.end();
    if (opcode === 0x9) socket.write(Buffer.from([0x8a, payload.length, ...payload]));
  }
}

function handleSocket(socket) {
  let room;
  socket.on('data', (chunk) => parseFrames(socket, chunk, (raw) => {
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }
    if (message.type === 'join') {
      const code = String(message.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (!code) return socket.send(JSON.stringify({ type: 'error', message: '房间号无效' }));
      room = roomFor(code); room.clients.add(socket); socket.roomCode = code;
      socket.send(JSON.stringify({ type: 'joined', room: code, state: snapshot(room), members: room.clients.size }));
      broadcast(room, { type: 'members', members: room.clients.size });
      return;
    }
    if (!room || !['state', 'set-video'].includes(message.type)) return;
    if (message.type === 'set-video') {
      room.videoUrl = String(message.videoUrl || '').trim(); room.sourceKey = String(message.sourceKey || '').trim(); room.position = 0; room.status = 'paused'; room.rate = 1; room.updatedAt = Date.now();
      broadcast(room, { type: 'state', state: snapshot(room) }); return;
    }
    if (message.type === 'state') {
      const state = message.state || {};
      room.status = state.status === 'playing' ? 'playing' : 'paused';
      room.position = Number.isFinite(Number(state.position)) ? Math.max(0, Number(state.position)) : 0;
      room.rate = Number.isFinite(Number(state.rate)) && Number(state.rate) > 0 ? Math.min(4, Number(state.rate)) : 1;
      if (state.sourceKey) room.sourceKey = String(state.sourceKey).slice(0, 500);
      room.updatedAt = Date.now();
      broadcast(room, { type: 'state', state: snapshot(room) }, socket);
    }
  }));
  socket.on('close', () => {
    if (!room) return;
    room.clients.delete(socket); broadcast(room, { type: 'members', members: room.clients.size });
    if (!room.clients.size) rooms.delete(socket.roomCode);
  });
}

server.on('upgrade', (request, socket) => {
  const key = request.headers['sec-websocket-key'];
  if (!key) return socket.destroy();
  const accept = crypto.createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.readyState = 1;
  socket.send = (message) => sendFrame(socket, message);
  handleSocket(socket);
});

server.listen(port, '0.0.0.0', () => console.log(`Together Watch running at http://localhost:${port}`));
