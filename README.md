# 圣诞许愿树

一棵可以用手势控制、还能挂上你自己照片的 3D 粒子许愿树。纯前端实现（Three.js + MediaPipe），不需要后端、不需要构建，起一个本地静态服务器就能跑。

- **握拳** → 粒子聚合成树
- **张开手掌** → 炸成星云，左右移动手掌可以转动视角
- **捏合手指** → 随机抓一张照片放大到眼前

没有摄像头也能玩：鼠标拖拽旋转、滚轮缩放，键盘 `T` / `S` 切换形态。

---

## 1. 启动

**必须用 http 打开，不能双击 `index.html`。** 页面用的是 ES Module + importmap，`file://` 协议下浏览器会以跨域为由拦掉所有 js 模块，双击只会看到黑屏。

### 方式一：自带的小服务器（推荐，零依赖）

```bash
cd D:\prj\frontend\gesture-Christmas_tree-3d_with_photo
node server.mjs          # 默认 http://localhost:8000
node server.mjs 8080     # 想换端口就带个参数
```

### 方式二：Python

```bash
cd D:\prj\frontend\gesture-Christmas_tree-3d_with_photo
python -m http.server 8000
```

然后浏览器打开 <http://localhost:8000>。

### 方式三：任意静态服务器

Nginx、VS Code Live Server、`npx serve` 都行 —— 只要以**项目根目录**为站点根目录即可。

### 启动时要注意的两件事

1. **首次打开需要联网。** Three.js、MediaPipe 的 wasm 与手部模型都从 CDN 加载（见 `index.html` 里的 importmap 与 `js/gestures.js` 顶部的两个 URL）。
2. **摄像头需要安全上下文。** `localhost` / `127.0.0.1` 属于安全上下文，可以直接授权；如果用局域网 IP（如 `192.168.1.10:8000`）访问，Chrome 会拒绝摄像头，需要配 HTTPS 或把该地址加入浏览器的「不安全来源视为安全」白名单。点允许后，左下角会出现摄像头预览。

---

## 2. 换照片（把照片挂上树）

照片沿树身螺旋排列，最多 120 张（`js/config.js` → `CONFIG.photos.maxCount`）。

### 临时换：页面上直接传

点击右上角 **「选择照片」** 选单张或多张图片，或点 **「选择文件夹」** 直接导入整个文件夹。照片会立刻出现在树上，刷新后消失。

### 长期换：放进 `images/` 目录

1. 把你的照片复制到 `images/` 目录，例如 `images/photo-01.jpg`。
2. 打开 `images/manifest.json`，把文件名写进数组（**只写文件名，不带路径**）：

```json
[
  "photo-01.jpg",
  "photo-02.png",
  "photo-03.webp"
]
```

3. 刷新页面即可。文件名区分大小写，支持 jpg / jpeg / png / webp 等浏览器能解码的格式。

> 说明：`images/manifest.json` 不存在时会静默跳过（不刷 404），改为加载 `CONFIG.preload.fallbackImages` 里的 3 张网络示例图；一张都加载不到时，会挂上 5 张本地生成的占位图，保证树上永远有东西。

### 照片显示得太小？

`js/photos.js` → `addPhotoToScene()` 里的 `group.scale.setScalar(0.8)`，把 0.8 调大即可；照片绕几圈由 `CONFIG.photos.loops` 控制，照片离树身多远由 `updatePhotoLayout()` 里的 `+ 3.0` 决定。

---

## 3. 改颜色与效果（只改一个文件）

**几乎全部视觉参数都在 `js/config.js`**，改完刷新页面生效。

| 想改什么 | 位置 | 说明 |
| --- | --- | --- |
| 背景 / 雾色 | `CONFIG.colors.bg`、`CONFIG.colors.fog` | 十六进制 `0x050d1a` 这种写法 |
| 装饰球主色（香槟金） | `CONFIG.colors.champagneGold` | 金色球、方块、照片边框都用它 |
| 树身绿 | `CONFIG.colors.deepGreen` | 方块装饰的主色 |
| 点缀红 | `CONFIG.colors.accentRed` | 红色小球 |
| 粒子数量 | `CONFIG.quality.high/medium/low` 里的 `count` | 1500 / 1000 / 700，可按设备调 |
| 金尘、雪花数量 | 同上：`dustCount`、`snowCount` | |
| 树的高矮胖瘦 | `CONFIG.particles.treeHeight`、`treeRadius` | 默认 24 / 8 |
| 相机距离 | `CONFIG.camera.z`、`minDistance`、`maxDistance` | |
| 照片圈数 / 上限 | `CONFIG.photos.loops`、`maxCount` | |
| 手势灵敏度 | `CONFIG.gestures.*` | 手识别「不跟手」时优先调这里 |

强制指定画质档位（不自动判断设备）：打开 `http://localhost:8000/?quality=low`（可选 `high` / `medium` / `low`）。

灯光与辉光（Bloom）不在 `config.js`，在 `js/scene.js`：

- `setupLights()`：环境光、树心暖光、金色主光、蓝色背光、正面补光
- `setupPostProcessing()`：`bloomPass.strength` / `threshold` / `radius` 控制辉光强度

顶端星星的颜色在 `js/tree.js` → `createStar()` 里的 `material`。

---

## 4. 常用快捷键

| 按键 | 作用 |
| --- | --- |
| 鼠标拖拽 / 滚轮 | 旋转、缩放（自动暂停自转） |
| `T` | 聚成树 |
| `S` | 散开成星云 |
| `H` | 隐藏全部界面，适合截图 / 当壁纸 |
| `D` | 显示手势原始数值（调阈值时用） |
| `Esc` | 关闭手势说明弹窗 |

`?demo=1` 进入演示模式：自动循环「树 → 星云 → 看照片」，隐藏全部 UI，适合投屏或录屏。

---

## 5. 目录结构

```
index.html          页面结构、按钮文案、importmap
favicon.svg         站点图标
server.mjs          零依赖静态服务器
css/style.css       全部样式（配色、按钮、引导弹窗、小屏适配）
js/main.js          入口：按顺序装配场景、启动渲染循环、异步加载手势
js/config.js        ★ 颜色、粒子数量、相机、照片、手势阈值 —— 调效果改这里
js/scene.js         渲染器、相机、灯光、Bloom 辉光、鼠标轨道控制
js/tree.js          树的装饰物、顶端星星、悬浮金尘
js/particle.js      单个粒子的三态插值（树 / 散开 / 聚焦）
js/photos.js        照片加载、金框生成、沿树螺旋排布、上传处理
js/gestures.js      MediaPipe 手部识别与手势判定
js/ui.js            加载遮罩、上传按钮、引导弹窗、快捷键、状态条
js/capture.js       「保存图片」导出 PNG（带标题）
js/demo.js          演示模式
js/snow.js          飘雪
js/utils.js         小工具与 Canvas 生成的纹理
images/             你的照片放这里，并把文件名写进 manifest.json
```

## 6. 保存图片

点右上角 **「保存图片」**，会把当前画面导出成 PNG 并自动下载，顶部带「圣诞许愿树」标题。
iOS Safari 不会走下载，而是新开标签页，长按图片保存即可。

## 7. 部署

纯静态站点，整个目录直接丢到任意静态托管（GitHub Pages / Vercel / Netlify / 对象存储 + CDN）即可，无需构建。
仓库里附了 `.github/workflows/deploy-pages.yml`：在仓库 Settings → Pages 里把 Source 选成「GitHub Actions」，推到 main 就会自动发布。

## 8. 协议

基于 MIT 协议的开源项目二次开发，`LICENSE` 文件保留原始版权声明，可商用；二次分发时请一并保留该文件。
