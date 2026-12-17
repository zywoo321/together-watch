# 一起看 Together Watch

一个只同步播放控制的双人观影 MVP。电影文件由两个人的浏览器直接加载，本站只传递房间状态，因此不会替你承担视频带宽。

## 本地运行

1. 安装 Node.js 18 或更高版本。
2. 在项目目录运行 `node server.js`，打开 `http://localhost:3000`。
3. 两个人使用同一个房间号；输入一个浏览器能直接播放的 MP4/WebM 直链。

## 部署

`localhost` 只在启动服务的这台设备上有效。两个人在同一个 Wi-Fi 时，可以把链接中的 `localhost` 换成这台电脑的局域网 IP（例如 `http://192.168.1.20:3000`）；异地使用则需要把项目部署到支持 Node.js 和 WebSocket 的托管服务，例如 Render、Railway、Fly.io 或自己的 VPS，部署后把 HTTPS 地址发给对方。

### Render 部署

项目内的 `render.yaml` 已配置好启动命令和健康检查。把这个项目推送到 GitHub 后，在 Render 选择 **New → Blueprint**，连接该仓库并部署。Render 会执行 `npm install` 和 `npm start`，完成后生成一个 `onrender.com` 地址；把这个 HTTPS 地址发给对方即可。Render 会把 WebSocket 连接转发到同一个服务。

### 浏览器扩展

`browser-extension/` 是 Chrome/Edge Manifest V3 扩展。打开 `chrome://extensions` 或 `edge://extensions`，启用开发者模式，选择“加载已解压的扩展程序”，再选择 `browser-extension` 文件夹。两个人打开同一电影网站页面后，在扩展弹窗输入相同房间号，扫描并选择页面中的视频，再点击连接即可同步。

扩展只同步播放状态，不提取、下载或转发视频内容。更新扩展或后端后，需要把 `server.js`、`public/app.js` 和 `browser-extension/` 一起提交到 GitHub；Render 检测到新提交后重新部署。

视频有两种用法：粘贴浏览器能直接播放的 MP4/WebM 直链；或者两个人各自点击“选择本地视频”，选择同一份文件。普通网页链接、视频网站页面地址和受 DRM 保护的流媒体地址不能直接放进 `<video>` 播放器。

## 当前限制

- 只支持可直接访问的视频 URL，不会绕过视频网站的 DRM 或登录限制。
- 默认由任意一方的播放操作更新房间状态；后续可以增加“房主控制”权限。
- 生产环境应增加房间过期、访问密码、URL 校验和频率限制。
