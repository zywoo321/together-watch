const room = document.querySelector('#room');
const backend = document.querySelector('#backend');
const videos = document.querySelector('#videos');
const status = document.querySelector('#status');

function activeTab() { return chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => tabs[0]); }
function messageActive(message) { return activeTab().then((tab) => chrome.tabs.sendMessage(tab.id, message)); }
function setStatus(text) { status.textContent = text; }
function renderVideos(items) { videos.innerHTML = ''; (items || []).forEach((item) => { const row = document.createElement('div'); row.className = 'video-item'; const label = document.createElement('span'); label.textContent = `视频 ${item.index + 1} · ${item.duration ? Math.round(item.duration) + ' 秒' : '时长未知'}`; const select = document.createElement('button'); select.textContent = '选择'; select.addEventListener('click', () => messageActive({ type: 'select', index: item.index }).then(() => setStatus(`已选择视频 ${item.index + 1}`)).catch(() => setStatus('请刷新当前页面后重试'))); row.append(label, select); videos.append(row); }); if (!items?.length) videos.textContent = '当前页面没有检测到标准 video 元素'; }
function scan() { messageActive({ type: 'scan' }).then((result) => renderVideos(result.videos)).catch(() => setStatus('请刷新当前页面后重试')); }
document.querySelector('#scan').addEventListener('click', scan);
document.querySelector('#connect').addEventListener('click', () => { const code = room.value.trim(); if (!code) return setStatus('请输入房间号'); messageActive({ type: 'connect', room: code, backendUrl: backend.value.trim() }).then(() => setStatus('正在连接房间')).catch(() => setStatus('请刷新当前页面后重试')); });
document.querySelector('#disconnect').addEventListener('click', () => messageActive({ type: 'disconnect' }).then(() => setStatus('已停止同步')).catch(() => setStatus('请刷新当前页面后重试')));
chrome.storage.local.get(['room', 'backend']).then((saved) => { if (saved.room) room.value = saved.room; if (saved.backend) backend.value = saved.backend; });
room.addEventListener('change', () => chrome.storage.local.set({ room: room.value.trim() }));
backend.addEventListener('change', () => chrome.storage.local.set({ backend: backend.value.trim() }));
scan();
