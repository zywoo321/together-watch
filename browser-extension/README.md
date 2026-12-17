# Together Watch Sync 扩展

这是 Chrome/Edge Manifest V3 扩展的第一版。它在用户主动连接房间后，监听当前页面的标准 HTML5 `video` 元素，并通过 Together WebSocket 服务同步播放、暂停、拖动进度和倍速。视频内容、Cookie 和账号信息不会发送到 Together。

## 安装（开发者模式）

1. 打开 Chrome/Edge 的扩展管理页面：`chrome://extensions` 或 `edge://extensions`。
2. 打开右上角“开发者模式”。
3. 选择“加载已解压的扩展程序”。
4. 选择本目录 `browser-extension`。
5. 打开电影网站页面并刷新；点击扩展图标，输入同一个房间号，扫描并选择视频，然后连接同步。

## 当前边界

- 优先支持页面中的标准 HTML5 `video` 元素。
- 多个播放器时，需要在弹窗中选择目标视频。
- iframe、Canvas、DRM 或自定义播放器可能需要单独适配；扩展不绕过 DRM，也不提取视频地址。
- 两位用户仍须各自能正常打开同一页面并满足该平台的登录、地区和会员要求。
