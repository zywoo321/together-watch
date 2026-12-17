const player = document.querySelector('#player');
const roomInput = document.querySelector('#roomInput');
const urlInput = document.querySelector('#urlInput');
const joinButton = document.querySelector('#joinButton');
const setVideoButton = document.querySelector('#setVideoButton');
const fileInput = document.querySelector('#fileInput');
const emptyState = document.querySelector('#emptyState');
const connectionText = document.querySelector('#connectionText');
const livePill = document.querySelector('.live-pill');
const roomLabel = document.querySelector('#roomLabel');
const memberCount = document.querySelector('#memberCount');
const syncText = document.querySelector('#syncText');
const toast = document.querySelector('#toast');
let socket; let roomCode = ''; let applyingRemote = false; let lastBroadcast = 0;
let localObjectUrl = '';

function showToast(message) { toast.textContent = message; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2200); }
function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  socket.onopen = () => { connectionText.textContent = '已连接'; livePill.classList.add('connected'); if (roomCode) joinRoom(roomCode); };
  socket.onclose = () => { connectionText.textContent = '连接中断'; livePill.classList.remove('connected'); setTimeout(connect, 1600); };
  socket.onmessage = ({ data }) => { const message = JSON.parse(data); if (message.type === 'joined') { roomCode = message.room; roomInput.value = roomCode; roomLabel.textContent = roomCode; applyState(message.state); syncText.textContent = '已进入房间，播放控制会自动同步'; } if (message.type === 'members') memberCount.textContent = message.members; if (message.type === 'state') applyState(message.state); if (message.type === 'error') showToast(message.message); };
}
function send(message) { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); }
function joinRoom(code) { const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); if (!clean) return showToast('请输入房间号'); roomCode = clean; send({ type: 'join', room: clean }); history.replaceState(null, '', `?room=${clean}`); }
function applyState(state) { if (!state) return; if (state.videoUrl && player.src !== state.videoUrl) { player.src = state.videoUrl; emptyState.classList.add('hidden'); } if (!player.src) return; const target = Number(state.position || 0); const setPosition = () => { try { if (Math.abs(player.currentTime - target) > 1.5) player.currentTime = target; } catch {} }; if (player.readyState >= 1) setPosition(); else player.addEventListener('loadedmetadata', setPosition, { once: true }); applyingRemote = true; if (Number(state.rate) > 0 && Number(state.rate) <= 4) player.playbackRate = Number(state.rate); if (state.status === 'playing') player.play().catch(() => { syncText.textContent = '点击播放器的播放按钮后即可同步'; }); else player.pause(); setTimeout(() => { applyingRemote = false; }, 120); }
function broadcastState() { if (applyingRemote || !roomCode || !player.src) return; const now = Date.now(); if (now - lastBroadcast < 120) return; lastBroadcast = now; send({ type: 'state', state: { status: player.paused ? 'paused' : 'playing', position: player.currentTime, rate: player.playbackRate } }); }
joinButton.addEventListener('click', () => joinRoom(roomInput.value));
roomInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') joinRoom(roomInput.value); });
setVideoButton.addEventListener('click', () => { const url = urlInput.value.trim(); if (!roomCode) return showToast('请先进入房间'); if (!url) return showToast('请输入视频直链'); send({ type: 'set-video', videoUrl: url }); });
fileInput.addEventListener('change', () => { const file = fileInput.files?.[0]; if (!file) return; if (localObjectUrl) URL.revokeObjectURL(localObjectUrl); localObjectUrl = URL.createObjectURL(file); player.src = localObjectUrl; emptyState.classList.add('hidden'); syncText.textContent = `已加载本地视频：${file.name}；请让对方也选择同一文件`; showToast('本地视频已加载'); });
['play', 'pause', 'seeked'].forEach((event) => player.addEventListener(event, broadcastState));
player.addEventListener('timeupdate', () => { if (!player.paused) broadcastState(); });
player.addEventListener('error', () => showToast('视频无法播放：请改用 MP4/WebM 直链或选择本地文件'));
document.querySelector('#copyButton').addEventListener('click', async () => { if (!roomCode) return showToast('请先进入房间'); await navigator.clipboard.writeText(location.href); showToast('邀请链接已复制'); });
const roomFromUrl = new URLSearchParams(location.search).get('room'); if (roomFromUrl) roomInput.value = roomFromUrl;
connect();
if (roomFromUrl) setTimeout(() => joinRoom(roomFromUrl), 250);
