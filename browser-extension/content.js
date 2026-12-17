const extensionState = {
  socket: null,
  backendUrl: '',
  room: '',
  enabled: false,
  selectedIndex: 0,
  applyingRemote: false,
  reconnectTimer: null,
  lastSentAt: 0,
  videos: []
};

function sourceKey() {
  return `${location.origin}${location.pathname}`.slice(0, 500);
}

function mediaInfo(video, index) {
  return { index, title: document.title, sourceKey: sourceKey(), duration: Number.isFinite(video.duration) ? video.duration : 0, currentTime: video.currentTime || 0, paused: video.paused };
}

function sendToPopup(message) {
  chrome.runtime.sendMessage(message).catch(() => {});
}

function scanVideos() {
  extensionState.videos = Array.from(document.querySelectorAll('video'));
  sendToPopup({ type: 'videos', videos: extensionState.videos.map(mediaInfo) });
  const video = extensionState.videos[extensionState.selectedIndex] || extensionState.videos[0];
  if (video && !video.dataset.togetherWatchBound) {
    video.dataset.togetherWatchBound = '1';
    ['play', 'pause', 'seeking', 'seeked', 'ratechange'].forEach((event) => video.addEventListener(event, () => broadcastState(event)));
  }
}

function selectedVideo() {
  return extensionState.videos[extensionState.selectedIndex] || extensionState.videos[0];
}

function normalizedBackendUrl() {
  const value = extensionState.backendUrl.trim();
  if (!value) return 'wss://together-watch-h07o.onrender.com';
  return value.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:').replace(/\/$/, '');
}

function connect() {
  if (!extensionState.room) return sendToPopup({ type: 'status', status: 'error', message: '请输入房间号' });
  if (extensionState.socket) extensionState.socket.close();
  extensionState.socket = new WebSocket(normalizedBackendUrl());
  extensionState.socket.onopen = () => { extensionState.socket.send(JSON.stringify({ type: 'join', room: extensionState.room })); sendToPopup({ type: 'status', status: 'connected', message: '已连接房间' }); };
  extensionState.socket.onmessage = ({ data }) => {
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (message.type === 'joined') applyRemoteState(message.state);
    if (message.type === 'state') applyRemoteState(message.state);
    if (message.type === 'members') sendToPopup({ type: 'members', count: message.members });
    if (message.type === 'error') sendToPopup({ type: 'status', status: 'error', message: message.message });
  };
  extensionState.socket.onclose = () => { sendToPopup({ type: 'status', status: 'disconnected', message: '连接断开，正在重连' }); if (extensionState.enabled) { clearTimeout(extensionState.reconnectTimer); extensionState.reconnectTimer = setTimeout(connect, 2000); } };
  extensionState.socket.onerror = () => sendToPopup({ type: 'status', status: 'error', message: '无法连接同步服务' });
}

function send(message) {
  if (extensionState.socket?.readyState === WebSocket.OPEN) extensionState.socket.send(JSON.stringify(message));
}

function broadcastState(eventName) {
  if (!extensionState.enabled || extensionState.applyingRemote) return;
  const video = selectedVideo();
  if (!video) return;
  const now = Date.now();
  if (eventName === 'timeupdate' && now - extensionState.lastSentAt < 500) return;
  extensionState.lastSentAt = now;
  send({ type: 'state', state: { status: video.paused ? 'paused' : 'playing', position: video.currentTime, rate: video.playbackRate, sourceKey: sourceKey() } });
}

function applyRemoteState(state) {
  const video = selectedVideo();
  if (!video || !state) return;
  const elapsed = state.status === 'playing' ? (Date.now() - Number(state.updatedAt || Date.now())) / 1000 : 0;
  const target = Math.max(0, Number(state.position || 0) + elapsed * Number(state.rate || 1));
  extensionState.applyingRemote = true;
  if (Math.abs(video.currentTime - target) > 1.2) video.currentTime = target;
  if (Number(state.rate) > 0 && Number(state.rate) <= 4) video.playbackRate = Number(state.rate);
  if (state.status === 'playing') video.play().catch(() => sendToPopup({ type: 'status', status: 'blocked', message: '浏览器阻止了自动播放，请手动点击播放' }));
  else video.pause();
  setTimeout(() => { extensionState.applyingRemote = false; }, 150);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'scan') { scanVideos(); sendResponse({ videos: extensionState.videos.map(mediaInfo) }); return true; }
  if (message.type === 'select') { extensionState.selectedIndex = Number(message.index) || 0; scanVideos(); sendResponse({ ok: true }); return true; }
  if (message.type === 'connect') { extensionState.backendUrl = message.backendUrl; extensionState.room = String(message.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); extensionState.enabled = true; connect(); sendResponse({ ok: true }); return true; }
  if (message.type === 'disconnect') { extensionState.enabled = false; extensionState.socket?.close(); sendResponse({ ok: true }); return true; }
  if (message.type === 'manual-sync') { broadcastState('manual'); sendResponse({ ok: true }); return true; }
  return false;
});

const observer = new MutationObserver(scanVideos);
observer.observe(document.documentElement, { childList: true, subtree: true });
setTimeout(scanVideos, 1000);
setInterval(() => { scanVideos(); if (extensionState.enabled) broadcastState('timeupdate'); }, 2000);
