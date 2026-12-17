# Together 架构对比

## 现有 GitHub 项目

- `public/`：房间网页、直链播放器、本地文件选择、邀请链接。
- `server.js`：静态文件服务、手写 WebSocket、房间状态和成员数量。
- `render.yaml`：Render Web Service 部署配置。
- 限制：网页播放器只能接收直链或本地文件，不能控制用户在其他电影网站打开的播放器。

## 分享方案中的目标

- Together Web：创建房间、邀请和状态展示。
- Together Extension：识别并控制当前页面的 HTML5 视频。
- Together Backend：继续使用 WebSocket 传输房间状态。
- 不下载、不转发视频内容，不绕过 DRM。

## 本次接入

- 保留现有网页和 Render 服务。
- 新增 `browser-extension/`，提供 Manifest V3、弹窗、视频扫描、播放器选择和 WebSocket 同步。
- 后端状态增加 `sourceKey` 和 `rate`，兼容扩展的页面标识和倍速同步。
- 通过 `updatedAt` 计算播放中的追赶位置，并用 `applyingRemote` 避免事件循环。

## 后续优先级

1. 在普通 HTML5 视频网站验证扩展。
2. 增加房主控制和房间密码。
3. 针对允许的 iframe 播放器做按站点适配。
4. 再评估移动端和屏幕共享，不把 DRM 绕过作为功能目标。
