# 圣诞许愿树

一棵可以用手势控制、能挂上你们照片、还能换肤换模板的 3D 粒子许愿树。纯前端（Three.js + MediaPipe），无后端、无构建，起一个本地静态服务器就能跑。

- **握拳** → 粒子聚合成树
- **张开手掌** → 炸成星云，左右移动手掌转动视角
- **捏合手指** → 随机抓一张照片放大到眼前

没有摄像头也能玩：鼠标拖拽旋转、滚轮缩放，键盘 `T` / `S` 切换形态。

**先看模板**：打开 <http://localhost:8000/templates.html> 可以一次看到 10 套成品模板的实拍缩略图，点任意一套直接全屏预览。

**定制一份能卖出去的成品**：打开 <http://localhost:8000/editor.html> —— 左边选模板、传照片、填姓名与告白、选音乐，右边实时预览，底部一键导出成品包（zip，解压即用）和成品图（1600×900 PNG）。

---

## 1. 十套模板（都已实现，主场景左侧可实时切换）

| # | 模板 | 配色 | 特效组合 | 倒计时 |
| --- | --- | --- | --- | --- |
| 01 | 经典鎏金 | 香槟金 | 飘雪 | 左 |
| 02 | 冰蓝星夜 | 冰蓝 | 星球 + 飘雪 | 右 |
| 03 | 粉色告白 | 粉色 | 爱心 + 飘雪（无倒计时，文案最突出） | — |
| 04 | 梦幻紫罗兰 | 梦幻紫 | 爱心 + 星球 + 飘雪 | 左 |
| 05 | 烟花庆典 | 香槟金 | 烟花 + 飘雪（自动惊喜弹窗） | 左上 |
| 06 | 毛孩子专场 | 香槟金 | 爱心 + 飘雪（宠物照片位） | 左下 |
| 07 | 极简初雪 | 冰蓝 | 只留飘雪，留白最多 | — |
| 08 | 星河许愿 | 梦幻紫 | 星球 + 烟花 | 右 |
| 09 | 甜心圣诞 | 粉色 | 爱心 + 烟花（频繁惊喜弹窗） | 左 |
| 10 | 鎏金午夜 | 香槟金 | 星球 + 烟花 | 左下 |

切换模板不会重建模型：配色、特效开关、照片排布、文案、倒计时位置都是就地改参数，切换是即时的。

## 2. 四套配色（一个开关）

香槟金 / 冰蓝 / 粉 / 梦幻紫。左侧模板栏底部那排小圆点就是开关，点了只会换色，不改当前模板的特效和排版 —— 方便「这套模板不错，但我想用粉色」。

配色同时刷三处：3D 材质（装饰球、树身、点缀、星星、照片边框、爱心、星球、雪花）、场景背景与雾、界面 CSS 变量（标题、按钮、倒计时、边框）。加新配色只改 `js/config.js` 的 `THEMES`，样式表不用动。

## 3. 内容：照片、姓名、告白

- **情侣合照**：最多 6 张，沿树身螺旋分布。
- **宠物照片**：最多 3 张，稍小一号、聚在树的下半段，边框用点缀色区分。
- **合计上限 9 张**（`CONFIG.photos.maxCount`）。超出的会提示「已添加 N 张，超出的 M 张未加入」。
- 第一次上传自己的照片时，会自动撤掉内置的示例图，成品里不会混着别人的照片。
- **姓名 + 告白**：显示在画面下方。当前由模板预设，编辑页会提供输入框。

照片会微微朝向镜头，所以树自转时任意角度都能看清，不会转到侧面变成一条边。

## 4. 特效

| 特效 | 说明 | 开关位置 |
| --- | --- | --- |
| 浪漫飘雪 | 雪量/大小/速度整体可调，模板里 0.5~1.0 | `CONFIG.effects.snow` + 模板 `effects.snow` |
| 爱心 | 70 颗爱心从树下升起、摇摆 | `CONFIG.effects.hearts` |
| 星球 | 4 颗行星绕树公转（含带光环的） | `CONFIG.effects.planets` |
| 烟花 | 树上空持续绽放，带爆点闪光 | `CONFIG.effects.fireworks` |
| 圣诞倒计时 | 自动倒数到下一个 12 月 25 日 0 点 | `CONFIG.countdown` |
| 惊喜照片弹窗 | 随机抽一张照片放大弹出 | `CONFIG.surprise` |

烟花和爱心都是「只创建一次，切模板只改 visible」，反复切换不会积累显存。

## 5. 背景音乐（4 首，编辑页可选）

点右上角「音乐」即可开启。**没有用任何 mp3**，而是用 Web Audio 现场合成铃声音阶 + 长音铺底 —— 成品要能商用，塞现成歌曲会有版权风险，现场合成没有这个问题，也不需要额外的音频文件。

| key | 曲目 | 说明 |
| --- | --- | --- |
| `bell` | 轻柔铃音 | 五声音阶随机拨弦，最百搭 |
| `jingle` | 铃儿响叮当 | 公版旋律（1857） |
| `joy` | 欢乐颂 | 公版旋律（贝多芬） |
| `night` | 平安夜 | 公版旋律（1818），最慢 |

曲目、速度、音高、音量都在 `CONFIG.music`：`preset` 选默认曲目，`presets` 里加一首 = 复制一段改 `tempo` 和 `melody`（数字是相对 root 的半音数，`null` 是休止）。

> 浏览器要求音频由用户手势触发，所以必须点一下按钮；这是规范限制，不是 bug。

## 6. 启动

**必须用 http 打开，不能双击 `index.html`。** 页面用 ES Module + importmap，`file://` 下浏览器会以跨域为由拦掉所有 js 模块，双击只会黑屏。

```bash
cd D:\prj\frontend\gesture-Christmas_tree-3d_with_photo
node server.mjs          # 默认 http://localhost:8000
node server.mjs 8080     # 换端口
```

或者：

```bash
python -m http.server 8000
```

然后打开 <http://localhost:8000>。

注意事项：
1. 首次打开需要联网（Three.js / MediaPipe 从 CDN 取）。
2. 摄像头需要安全上下文：`localhost` / `127.0.0.1` 可以直接授权；用局域网 IP 访问时 Chrome 会拒绝摄像头，需要 HTTPS。

### 怎么停止服务

**正常做法：在跑 `node server.mjs` 的那个终端窗口按 `Ctrl + C`。**
看到「服务已停止，端口 8000 已释放」就是干净退出了。

如果找不到那个窗口（比如终端已经关了，但服务还在后台跑），下一次启动就会报：

```
Error: listen EADDRINUSE: address already in use :::8000
```

意思是 8000 端口被一个还活着的进程占着。**任选一种处理：**

| 办法 | 命令 | 说明 |
| --- | --- | --- |
| 换端口（最省事） | `node server.mjs 8001` | 打开 http://localhost:8001，旧的不动它 |
| PowerShell 定位并结束 | `Get-NetTCPConnection -LocalPort 8000 -State Listen \| Select -Expand OwningProcess`<br>`Stop-Process -Id <上面的数字> -Force` | 第一行输出 PID，第二行替换后执行 |
| CMD / Git Bash | `netstat -ano \| findstr :8000`<br>`taskkill /PID <最后一列的数字> /F` | `netstat` 输出最后一列就是 PID |

> 注意：直接关掉终端窗口**不一定**会杀掉 node 进程（Windows 下尤其常见），它会继续占着端口。所以养成用 `Ctrl + C` 停止的习惯。

### URL 参数

| 参数 | 作用 |
| --- | --- |
| `?tpl=5` 或 `?tpl=fireworks-gala` | 直接打开某套模板（序号 1-10 或 id） |
| `?theme=pink` | 临时覆盖配色（`gold` / `ice` / `pink` / `purple`） |
| `?clean=1` | 纯净出图模式：隐藏模板栏和按钮，只留标题、文案、倒计时（模板缩略图就是这么拍的） |
| `?gift=1` | 成品模式：只留「惊喜 / 音乐 / 保存图片」，模板栏、上传、摄像头预览全部收起（导出的成品包默认就是这个模式） |
| `?edit=1` | 编辑页预览专用：跳过示例照片与手势模型，等编辑页推数据进来 |
| `?nogesture=1` | 不启动摄像头手势（想省电或没有摄像头时用） |
| `?demo=1` | 演示模式：自动循环「树 → 星云 → 照片」 |
| `?quality=high/medium/low` | 强制画质档位 |

## 7. 改参数：只用这一个文件

**`js/config.js`** 分三段，改完全部生效，不用碰别的文件：

```
THEMES      4 套配色（three 用 0xRRGGBB，css 用字符串）
CONFIG      运行时参数：相机、画质、照片上限、特效、音乐、倒计时、惊喜弹窗
TEMPLATES   10 套模板：主题 + 特效组合 + 排版 + 文案 + 倒计时位置
```

### 常用对照

| 想改什么 | 位置 |
| --- | --- |
| 加一套新配色 | `THEMES` 里复制一份改颜色（`label` / `swatch` / `three` / `css`） |
| 加一套新模板 | `TEMPLATES` 里复制一份改 id、`no`、`theme`、`effects`、`layout`、`copy` |
| 颜色（背景/金/绿/红） | `THEMES.gold.three.*`（或对应主题） |
| 粒子数量 | `CONFIG.quality.high/medium/low` |
| 树的高矮胖瘦 | `CONFIG.particles.treeHeight` / `treeRadius` |
| 镜头距离 / 偏移 | `CONFIG.camera.z` / `y` / `composeOffset` |
| 照片上限、圈数、缩放 | `CONFIG.photos.*` |
| 爱心 / 星球 / 烟花参数 | `CONFIG.effects.*` |
| 倒计时日期 | `CONFIG.countdown.month` / `day` |
| 惊喜弹窗间隔 | `CONFIG.surprise.intervalSec` |
| 音乐的速度 / 音高 / 音量 / 曲目 | `CONFIG.music.*`（曲目表在 `presets`） |
| 编辑页的预览画质、照片压缩尺寸 | `CONFIG.editor.*` |

灯光与 Bloom 强度不在 config 里：`js/scene.js` 的 `setupLights()`、`setupPostProcessing()`。模板的辉光强度由 `TEMPLATES[].layout.bloom` 覆盖。

### 换成自己的照片（不用上传也能预置）

把图片放进 `images/`，文件名写进 `images/manifest.json`：

```json
["photo-01.jpg", "photo-02.png"]
```

刷新页面即可。没有这个文件时会回退到网络示例图，再不行就用本地生成的占位图。

## 8. 目录结构

```
index.html            主场景：标题、文案、倒计时、模板栏、惊喜弹窗
editor.html           ★ 定制编辑器：左栏设置 + 右侧实时预览 + 一键导出
templates.html        10 套模板的画廊页（静态，无 JS）
favicon.svg
server.mjs            零依赖静态服务器
css/style.css         主场景样式（全部走主题 CSS 变量）
css/gallery.css       画廊页样式
css/editor.css        编辑器样式
assets/templates/     10 张模板缩略图（由 ?clean=1 模式实拍）
js/config.js          ★ 配色 / 模板 / 全部可调参数
js/editor.js          编辑器逻辑（模板/配色/照片/文案/音乐/导出）
js/bridge.js          编辑器与预览窗口之间的 postMessage 桥
js/custom-data.js     成品数据入口（原项目里是 null）
js/zip.js             零依赖 ZIP 打包
js/theme.js           把配色刷到 3D 材质、背景、辉光、CSS 变量
js/template.js        模板应用（配色 + 特效 + 排版 + 文案 + 倒计时）
js/effects.js         爱心 / 星球 / 烟花（含爆点闪光）
js/tree.js            树的装饰物、星星、金尘
js/photos.js          照片加载、金框、螺旋排布、上传与上限
js/particle.js        粒子的三态插值（树 / 散开 / 聚焦）
js/content.js         标题 / 姓名 / 告白的渲染
js/countdown.js       圣诞倒计时
js/surprise.js        惊喜照片弹窗
js/music.js           Web Audio 合成的背景音乐
js/capture.js         导出 PNG（标题 + 姓名 + 告白 + 底部渐变）
js/gestures.js        MediaPipe 手势识别
js/ui.js              模板栏、配色点、按钮、引导、快捷键、轻提示
js/scene.js           渲染器、相机、灯光、Bloom、轨道控制
js/snow.js            飘雪（强度可调）
js/demo.js            演示模式
js/utils.js           小工具与 Canvas 纹理
images/               预置照片（配 manifest.json）
```

## 9. 常用快捷键

| 按键 | 作用 |
| --- | --- |
| 拖拽 / 滚轮 | 旋转、缩放（自动暂停自转） |
| `T` / `S` | 聚成树 / 散成星云 |
| `H` | 隐藏全部界面，适合截图录屏 |
| `D` | 显示手势原始数值（调阈值用） |
| `Esc` | 关闭引导或惊喜弹窗 |

## 10. 导出成品图

页面上点「保存图片」会导出 PNG：树 + 标题 + 两人姓名 + 告白 + 底部渐变，直接能发朋友圈。iOS Safari 会新开标签页，长按保存。

编辑页的「导出图片」是同一套逻辑，但固定 **1600×900（16:9）**，并且会临时把渲染器放大做超采样，所以比预览窗口清晰得多；导出瞬间会藏掉烟花爆点闪光，静态图不会糊成一团白。

## 11. 本地编辑页（editor.html）

打开 <http://localhost:8000/editor.html>，纯前端、无后端、不需要构建。

**左边一列**（从上到下就是操作顺序）：

1. **选模板** —— 10 张实拍缩略图横向一条，点一下立刻生效。
2. **配色** —— 跟随模板 / 香槟金 / 冰蓝 / 粉 / 梦幻紫。
3. **照片** —— 「情侣合照」最多 6 张、「宠物照片」最多 3 张，合计 9 张；缩略图上点 `×` 可以单张删除；上传时自动压到长边 1000px。
4. **写文案** —— 标题、两人姓名、告白文案，还有一个「显示圣诞倒计时」开关。
5. **选音乐** —— 4 首曲目 + 音量滑杆 + 试听（试听在编辑页里播，预览窗口不主动出声，因为 iframe 拿不到用户手势）。

**右边是实时预览**：iframe 里跑的就是同一个 `index.html`（成品模式），改动通过 `postMessage` 推过去。也就是说**预览所见即导出后所得**，不存在两套渲染逻辑。顶部可以切换「桌面 / 手机」两种宽度，方便看手机端排版。

改动的状态会存进 `localStorage`，刷新不丢；「清空重来」清掉草稿。

### 一键导出成品包（zip）

点「一键导出成品」会下载一个 ~0.6MB 的 zip，里面是**一份能独立运行的完整网页**：

```
index.html            成品页（打开就是你的模板 + 照片 + 文案）
js/custom-data.js     ← 你的定制数据（模板、配色、姓名、告白、音乐、照片）
js/*.js               渲染逻辑
images/photo-1.jpg…   你上传的照片
css/style.css
server.mjs            零依赖静态服务器
使用说明.txt          给收礼的人看的启动说明
LICENSE               MIT 协议（保留原作者版权声明）
```

对方解压后 `node server.mjs 8000`（或 `python -m http.server 8000`）打开即可。

想手改成品：`js/custom-data.js` 是明文 JSON 字段，照片换 `images/` 下同名文件即可；配色和特效仍然改 `js/config.js`。

> 成品包里的页面是**成品模式**：只有「惊喜 / 音乐 / 保存图片」，没有模板栏和上传按钮，收礼的人一打开就是一整棵树。

## 12. 编辑页是怎么接上主场景的

不想被编辑页「管着」的话，这几处是唯一的耦合点：

| 文件 | 作用 |
| --- | --- |
| `js/custom-data.js` | 成品数据入口。原项目里导出 `null`；导出的成品包里是真实数据。`js/main.js` 会优先用它覆盖 URL 参数 |
| `js/bridge.js` | 编辑页 ↔ 预览窗口的 `postMessage` 协议（`wish:state` / `wish:photos` / `wish:export`） |
| `js/photos.js` 的 `replacePhotos()` | 编辑页把照片整组发过来时在这里重建（9 张上限，重建成本可忽略） |
| `js/zip.js` | 零依赖 ZIP 打包（存储模式，不压缩，照片本来就是 JPEG） |

也就是说：**不用编辑页也能用**（删掉 `editor.html` / `js/editor.js` / `css/editor.css` 三个文件，主场景照样跑）。

## 12. 协议

基于 MIT 协议的开源项目二次开发，`LICENSE` 保留原始版权声明，可商用；二次分发时请一并保留该文件。
