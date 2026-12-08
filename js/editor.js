/**
 * 定制编辑器。
 *
 * 右侧预览就是 iframe 里的 index.html（成品模式），改动通过 postMessage 推过去，
 * 所以「预览 = 成品」，不存在两套界面各画一遍还画不一致的问题。
 *
 * 左侧面板依次是：选模板 / 配色 / 照片 / 文案 / 音乐 / 导出。
 * 所有可调参数仍然集中在 js/config.js，编辑页只是往 CONFIG 和 TEMPLATES 上读写。
 *
 * 一键导出两种东西：
 *   成品包（zip）—— 整站 + 定制数据 + 照片，解压即可独立运行
 *   成品图（png）—— 1600px 宽，直接发朋友圈 / 微信
 */
import { CONFIG, TEMPLATES, THEMES } from './config.js';
import { createZip, dataUrlToBytes } from './zip.js';
import { setMusicPreset, setMusicVolume, startMusic, stopMusic, isMusicPlaying } from './music.js';

const STORE_KEY = 'wish-tree:editor:v1';
const THUMB_DIR = 'assets/templates';

/** 成品包里要带上的文件（editor.html / editor.js 这些是工具，不发给收礼的人）。 */
const PROJECT_FILES = [
    'index.html',
    'favicon.svg',
    'LICENSE',
    'server.mjs',
    'css/style.css',
    'assets/og-image.png',
    ...[
        'main', 'config', 'scene', 'tree', 'particle', 'snow', 'photos', 'theme',
        'template', 'effects', 'countdown', 'surprise', 'music', 'content', 'demo',
        'gestures', 'ui', 'capture', 'utils', 'bridge',
    ].map((name) => `js/${name}.js`),
];

/* ============================================================
 * 状态
 * ============================================================ */
const first = TEMPLATES[0];
const state = {
    template: first.id,
    theme: null,                 // null = 跟随模板
    title: first.title,
    names: [...first.copy.names],
    separator: '&',
    confession: first.copy.confession,
    titleEdited: false,          // 用户改过标题之后，切模板就不覆盖了
    countdown: first.countdown.show,
    countdownEdited: false,
    music: { preset: CONFIG.music.preset, volume: CONFIG.music.volume },
    photos: [],                  // { id, kind: 'couple'|'pet', url: dataURL, name }
};

/* ============================================================
 * 小工具
 * ============================================================ */
const $ = (id) => document.getElementById(id);

function currentTpl() {
    return TEMPLATES.find((t) => t.id === state.template) || first;
}

function resolvedTheme() {
    return state.theme || currentTpl().theme;
}

function setStatus(text, kind = '') {
    const el = $('status');
    el.textContent = text;
    el.classList.toggle('is-ok', kind === 'ok');
    el.classList.toggle('is-err', kind === 'err');
}

function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
}

function stamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

function safeName(text) {
    return String(text || '').replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 20);
}

/* ============================================================
 * 渲染左栏
 * ============================================================ */
function buildTemplates() {
    const grid = $('tpl-grid');
    grid.innerHTML = '';

    TEMPLATES.forEach((tpl) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'tpl-card';
        card.dataset.tpl = tpl.id;
        card.title = tpl.desc;
        card.innerHTML = `
            <img src="${THUMB_DIR}/tpl-${String(tpl.no).padStart(2, '0')}.jpg" alt="${tpl.name}" loading="lazy">
            <span class="tpl-no">${String(tpl.no).padStart(2, '0')}</span>
            <em>${tpl.name}</em>
        `;
        card.addEventListener('click', () => pickTemplate(tpl.id));
        grid.appendChild(card);
    });
}

function pickTemplate(id) {
    const tpl = TEMPLATES.find((t) => t.id === id);
    if (!tpl) return;

    state.template = tpl.id;

    // 标题是模板造型的一部分（「一起看烟花」比「圣诞许愿树」更贴），
    // 但用户亲手改过就别再覆盖了
    if (!state.titleEdited) {
        state.title = tpl.title;
        $('f-title').value = tpl.title;
    }

    // 倒计时：用户没动过就跟着模板走
    if (!state.countdownEdited) {
        state.countdown = tpl.countdown.show;
        $('f-countdown').checked = tpl.countdown.show;
    }

    syncPanels();
    pushState();
    saveDraft();
}

function buildThemes() {
    const row = $('theme-row');
    row.innerHTML = '';

    const auto = document.createElement('button');
    auto.type = 'button';
    auto.className = 'theme-chip theme-chip--auto';
    auto.dataset.theme = 'auto';
    auto.innerHTML = '<i></i>跟随模板';
    auto.addEventListener('click', () => pickTheme(null));
    row.appendChild(auto);

    Object.entries(THEMES).forEach(([key, theme]) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'theme-chip';
        chip.dataset.theme = key;
        chip.innerHTML = `<i style="--dot:${theme.swatch}"></i>${theme.label}`;
        chip.addEventListener('click', () => pickTheme(key));
        row.appendChild(chip);
    });
}

function pickTheme(key) {
    state.theme = key;
    syncPanels();
    pushState();
    saveDraft();
}

function buildMusic() {
    const row = $('music-row');
    row.innerHTML = '';

    Object.entries(CONFIG.music.presets).forEach(([key, preset]) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'music-chip';
        chip.dataset.preset = key;
        chip.textContent = preset.label;
        chip.addEventListener('click', () => pickMusic(key));
        row.appendChild(chip);
    });
}

function pickMusic(key) {
    state.music.preset = key;
    setMusicPreset(key);
    setMusicVolume(state.music.volume);

    // 正在试听就换成新曲子继续播，不用手再点一次
    if (isMusicPlaying()) startMusic();

    syncPanels();
    pushState();
    saveDraft();
}

function syncPanels() {
    const tpl = currentTpl();
    const themeKey = resolvedTheme();

    $('tpl-name').textContent = `${String(tpl.no).padStart(2, '0')} ${tpl.name}`;
    $('stage-tpl').textContent = `${String(tpl.no).padStart(2, '0')} ${tpl.name}`;
    $('theme-name').textContent = state.theme ? THEMES[themeKey].label : `跟随模板 · ${THEMES[themeKey].label}`;
    $('tpl-desc').textContent = tpl.desc;
    $('music-name').textContent = CONFIG.music.presets[state.music.preset]?.label || '';

    document.querySelectorAll('.tpl-card').forEach((el) => {
        el.classList.toggle('is-active', el.dataset.tpl === tpl.id);
    });

    document.querySelectorAll('.theme-chip').forEach((el) => {
        const key = el.dataset.theme;
        el.classList.toggle('is-active', key === 'auto' ? !state.theme : key === state.theme);
    });

    document.querySelectorAll('.music-chip').forEach((el) => {
        el.classList.toggle('is-active', el.dataset.preset === state.music.preset);
    });

    const counts = photoCounts();
    $('photo-count').textContent = `${counts.total} / ${CONFIG.photos.maxCount}`;
    renderThumbs();
}

function photoCounts() {
    const couple = state.photos.filter((p) => p.kind !== 'pet').length;
    const pet = state.photos.filter((p) => p.kind === 'pet').length;
    return { couple, pet, total: state.photos.length };
}

/* ============================================================
 * 照片
 * ============================================================ */
function renderThumbs() {
    const wrap = $('thumbs');
    wrap.innerHTML = '';

    state.photos.forEach((photo) => {
        const cell = document.createElement('div');
        cell.className = 'thumb';
        cell.innerHTML = `
            <img src="${photo.url}" alt="${photo.name || '照片'}">
            <span class="kind ${photo.kind === 'pet' ? 'kind--pet' : ''}">${photo.kind === 'pet' ? '宠物' : '情侣'}</span>
            <button class="del" type="button" title="删除这张">×</button>
        `;
        cell.querySelector('.del').addEventListener('click', () => removePhoto(photo.id));
        wrap.appendChild(cell);
    });
}

function removePhoto(id) {
    state.photos = state.photos.filter((p) => p.id !== id);
    syncPanels();
    pushPhotos();
    saveDraft();
    setStatus(`已删除 1 张，还剩 ${state.photos.length} 张`, 'ok');
}

async function addPhotos(files, kind) {
    const list = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;

    const counts = photoCounts();
    const limit = kind === 'pet' ? CONFIG.photos.petLimit : CONFIG.photos.coupleLimit;
    const used = kind === 'pet' ? counts.pet : counts.couple;
    const room = Math.min(limit - used, CONFIG.photos.maxCount - counts.total);

    if (room <= 0) {
        setStatus(
            counts.total >= CONFIG.photos.maxCount
                ? `最多 ${CONFIG.photos.maxCount} 张照片，已经满了`
                : `${kind === 'pet' ? '宠物照片' : '情侣合照'}最多 ${limit} 张`,
            'err'
        );
        return;
    }

    setStatus(`正在处理 ${Math.min(room, list.length)} 张照片…`);

    const accepted = list.slice(0, room);
    for (const file of accepted) {
        try {
            const url = await compressPhoto(file);
            state.photos.push({
                id: `p${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                kind,
                url,
                name: file.name,
            });
        } catch (err) {
            console.warn('[editor] 照片处理失败', file.name, err);
        }
    }

    syncPanels();
    pushPhotos();
    saveDraft();

    const dropped = list.length - accepted.length;
    setStatus(
        dropped > 0
            ? `已添加 ${accepted.length} 张，超出的 ${dropped} 张没加入（上限 ${limit} 张）`
            : `已添加 ${accepted.length} 张，当前 ${state.photos.length} / ${CONFIG.photos.maxCount}`,
        dropped > 0 ? 'err' : 'ok'
    );
}

/** 压到长边 1000px 的 JPEG，成品包体积可控。 */
async function compressPhoto(file) {
    const max = CONFIG.editor.photoMaxEdge;
    let bitmap;
    try {
        bitmap = await createImageBitmap(file);
    } catch {
        bitmap = await loadImage(file);
    }

    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();

    return canvas.toDataURL('image/jpeg', CONFIG.editor.photoQuality);
}

function loadImage(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
    });
}

/* ============================================================
 * 与预览通信
 * ============================================================ */
const preview = $('preview');
let frameReady = false;
let textTimer = null;
let pingTimer = null;
let exportWaiters = [];

function post(msg) {
    if (!frameReady) return false;
    preview.contentWindow.postMessage(msg, window.location.origin);
    return true;
}

function statePayload() {
    const tpl = currentTpl();
    return {
        template: state.template,
        theme: state.theme || undefined,
        title: state.title,
        names: [state.names[0], state.names[1]].filter((n) => String(n).trim() !== ''),
        separator: state.separator || '&',
        confession: state.confession,
        countdown: state.countdown,
        countdownPos: tpl.countdown.position,
        music: { preset: state.music.preset, volume: state.music.volume },
    };
}

function pushState() {
    post({ type: 'wish:state', state: statePayload() });
}

function pushStateSoon(delay = 160) {
    if (textTimer) clearTimeout(textTimer);
    textTimer = setTimeout(pushState, delay);
}

function pushPhotos() {
    post({
        type: 'wish:photos',
        photos: state.photos.map((p) => ({ url: p.url, kind: p.kind })),
    });
}

function syncAll() {
    if (!frameReady) return;
    pushState();
    pushPhotos();
}

function previewUrl(cacheBust = false) {
    const params = new URLSearchParams({
        gift: '1',
        edit: '1',
        quality: CONFIG.editor.previewQuality,
        tpl: state.template,
    });
    if (state.theme) params.set('theme', state.theme);
    if (cacheBust) params.set('_t', String(Date.now()));
    return `index.html?${params.toString()}`;
}

function loadPreview(cacheBust = false) {
    frameReady = false;
    $('stage-loading').classList.remove('is-off');
    preview.src = previewUrl(cacheBust);

    // 保险：万一 ready 消息丢了，隔几秒主动问一次
    clearInterval(pingTimer);
    let tries = 0;
    pingTimer = setInterval(() => {
        if (frameReady || ++tries > 12) {
            clearInterval(pingTimer);
            return;
        }
        try {
            preview.contentWindow?.postMessage({ type: 'wish:hello' }, window.location.origin);
        } catch {
            // iframe 还没准备好，下一轮再说
        }
    }, 1200);
}

window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.source !== preview.contentWindow) return;

    const data = event.data;
    if (!data || typeof data.type !== 'string') return;

    if (data.type === 'wish:ready') {
        const wasReady = frameReady;
        frameReady = true;
        clearInterval(pingTimer);
        $('stage-loading').classList.add('is-off');
        // 重载时状态已经由 URL 带进去，不用再推一次照片（省一次重建）
        if (!wasReady) syncAll();
        return;
    }

    if (data.type === 'wish:error') {
        setStatus(data.message || '预览出错', 'err');
        return;
    }

    if (data.type === 'wish:exported') {
        exportWaiters.forEach((w) => w.resolve(data.url));
        exportWaiters = [];
    }
});

/* ============================================================
 * 导出
 * ============================================================ */
function buildCustomData() {
    const tpl = currentTpl();
    const names = [state.names[0], state.names[1]]
        .map((n) => String(n || '').trim())
        .filter(Boolean);

    return {
        template: state.template,
        theme: resolvedTheme(),
        title: state.title,
        names,
        separator: state.separator || '&',
        confession: state.confession,
        music: { preset: state.music.preset, volume: state.music.volume },
        countdown: state.countdown,
        countdownPos: tpl.countdown.position,
        gift: true,
        photos: state.photos.map((p, i) => ({
            url: `images/photo-${i + 1}.jpg`,
            kind: p.kind,
        })),
    };
}

function buildCustomModule(data) {
    return `/**
 * 由编辑页导出的定制数据。
 * 想手改也行：字段和 js/config.js 里的模板一一对应。
 *
 * template / theme   用哪套模板与配色（'gold' | 'ice' | 'pink' | 'purple'）
 * names / confession 两人姓名与告白文案
 * photos            照片文件（images/ 目录下）与它挂的位置（情侣 / 宠物）
 * music             曲目 key 与音量
 */
export default ${JSON.stringify(data, null, 4)};
`;
}

function readmeText(data) {
    const names = data.names.length ? data.names.join(' & ') : '（未填写）';
    return `圣诞许愿树 · 成品包
========================================

这份礼物里有：${names}
告白文案：${data.confession || '（未填写）'}
模板：${data.template}    配色：${data.theme}
照片：${data.photos.length} 张    音乐：${data.music.preset}

先装运行环境（二选一，装一个就够）
----------------------------------------
这一步只需要做一次，装过就跳过。

· Node.js（推荐）
  官网中文下载页：https://nodejs.org/zh-cn
  选「LTS 长期支持版」，Windows / macOS 都是下载安装包一路下一步。
  验证：新开一个终端窗口执行  node -v  能看到版本号（如 v22.14.0）就成功。

· Python（备选）
  官网下载页：https://www.python.org/downloads/
  Windows 安装第一屏务必勾选「Add python.exe to PATH」，
  否则命令行会提示找不到 python 命令。
  验证：执行  python --version  （macOS / Linux 可能是 python3 --version）

怎么打开
----------------------------------------
1. 把整个文件夹解压到任意位置
2. 在这个文件夹里打开终端（命令行），执行其中一条：

   node server.mjs 8000        # 装了 Node.js 推荐这个
   python -m http.server 8000  # 或者用 Python

3. 浏览器访问 http://localhost:8000

怎么停止服务
----------------------------------------
· 在跑命令的那个窗口按 Ctrl + C，看到「服务已停止，端口已释放」就好了
· 如果直接关掉了窗口，进程可能还在后台占着 8000 端口，
  下次启动会报 EADDRINUSE（端口已被占用）。两个办法：
    换端口：node server.mjs 8001
    或结束占用进程（PowerShell）：
      Get-NetTCPConnection -LocalPort 8000 -State Listen | Select -Expand OwningProcess
      Stop-Process -Id <上一步输出的数字> -Force
  也可以直接重启电脑，最省事。

为什么不能双击 index.html
----------------------------------------
页面用了 ES 模块和摄像头手势识别，file:// 协议下浏览器会直接拦掉，
所以必须用上面那种本地静态服务器打开。手机上同理，放到任意静态托管即可。

已经做好的部分
----------------------------------------
· 姓名、告白、音乐、配色、倒计时都已经写进 js/custom-data.js，打开就是成品
· 照片在 images/ 目录，换成同名文件即可换图（建议长边 1000px）
· 想调颜色、粒子数量、树高、特效强度：js/config.js
· 想加新模板 / 新配色：js/config.js 里的 TEMPLATES 与 THEMES，复制一段改值即可
· 摄像头手势识别需要 https 或 localhost；不用摄像头时，鼠标拖拽也能转视角

三步上手
----------------------------------------
· 握拳 → 粒子聚成许愿树
· 张开手掌 → 炸成星云，左右移动手掌转视角
· 捏合手指 → 随机抓一张照片放大到眼前

（内容由「圣诞许愿树 · 定制编辑器」生成）
`;
}

async function exportZip(btn) {
    const data = buildCustomData();
    btn.disabled = true;
    setStatus('正在打包成品…');

    try {
        const entries = [];

        for (const path of PROJECT_FILES) {
            const res = await fetch(path, { cache: 'no-cache' });
            if (!res.ok) throw new Error(`缺少文件：${path}`);
            entries.push({ name: path, data: await res.arrayBuffer() });
        }

        entries.push({ name: 'js/custom-data.js', data: buildCustomModule(data) });

        state.photos.forEach((photo, i) => {
            entries.push({ name: `images/photo-${i + 1}.jpg`, data: dataUrlToBytes(photo.url) });
        });

        entries.push({ name: '使用说明.txt', data: readmeText(data) });

        const blob = createZip(entries);
        const label = safeName(data.names.join('')) || '圣诞许愿树';
        download(blob, `${CONFIG.editor.exportName}-${label}-${stamp()}.zip`);

        const mb = (blob.size / 1024 / 1024).toFixed(1);
        setStatus(`成品包已导出（${mb}MB · ${entries.length} 个文件），解压后按里面的说明启动`, 'ok');
    } catch (err) {
        console.error('[editor] 导出失败', err);
        setStatus(`导出失败：${err.message || err}`, 'err');
    } finally {
        btn.disabled = false;
    }
}

async function exportPng(btn) {
    btn.disabled = true;
    setStatus('正在生成 1600px 成品图…');

    try {
        const url = await requestPreviewExport();
        const res = await fetch(url);
        const blob = await res.blob();
        const label = safeName([...state.names].join('')) || '圣诞许愿树';
        download(blob, `${CONFIG.editor.exportName}-${label}-${stamp()}.png`);
        setStatus('成品图已导出，可以直接发出去', 'ok');
    } catch (err) {
        console.error('[editor] 导出图片失败', err);
        setStatus(`导出图片失败：${err.message || err}`, 'err');
    } finally {
        btn.disabled = false;
    }
}

function requestPreviewExport() {
    return new Promise((resolve, reject) => {
        if (!frameReady) {
            reject(new Error('预览还没准备好，稍等一下'));
            return;
        }

        const timer = setTimeout(() => {
            exportWaiters = exportWaiters.filter((w) => w.timer !== timer);
            reject(new Error('预览没有响应，试试点「重载」'));
        }, 25000);

        exportWaiters.push({
            timer,
            resolve: (url) => {
                clearTimeout(timer);
                resolve(url);
            },
        });

        preview.contentWindow.postMessage(
            { type: 'wish:export', width: 1600, height: 900 },
            window.location.origin
        );
    });
}

/* ============================================================
 * 表单绑定
 * ============================================================ */
function bindForm() {
    $('f-title').addEventListener('input', (e) => {
        state.title = e.target.value;
        state.titleEdited = e.target.value.trim() !== '';
        pushStateSoon();
        saveDraft();
    });

    ['f-name1', 'f-name2'].forEach((id, i) => {
        $(id).addEventListener('input', (e) => {
            state.names[i] = e.target.value;
            pushStateSoon();
            saveDraft();
        });
    });

    $('f-sep').addEventListener('input', (e) => {
        state.separator = e.target.value.slice(0, 3) || '&';
        pushStateSoon();
        saveDraft();
    });

    $('f-confession').addEventListener('input', (e) => {
        state.confession = e.target.value;
        pushStateSoon();
        saveDraft();
    });

    $('f-countdown').addEventListener('change', (e) => {
        state.countdown = e.target.checked;
        state.countdownEdited = true;
        pushState();
        saveDraft();
    });

    $('f-volume').addEventListener('input', (e) => {
        const v = Number(e.target.value) / 100;
        state.music.volume = v;
        $('vol-num').textContent = e.target.value;
        setMusicVolume(v);
        pushStateSoon(80);
        saveDraft();
    });

    // 注意：FileList 是实时的，清空 input.value 会把已捕获的那份也清掉，
    // 所以必须先拷成数组再清空 —— 否则用户再选同一个文件时 change 不会再触发。
    $('couple-input').addEventListener('change', (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        addPhotos(files, 'couple');
    });

    $('pet-input').addEventListener('change', (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        addPhotos(files, 'pet');
    });

    $('preview-music').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        try {
            if (isMusicPlaying()) {
                stopMusic();
                btn.classList.remove('is-on');
                btn.textContent = '试听';
            } else {
                setMusicPreset(state.music.preset);
                setMusicVolume(state.music.volume);
                await startMusic();
                btn.classList.add('is-on');
                btn.textContent = '暂停';
            }
        } catch (err) {
            console.warn('[editor] 试听失败', err);
            setStatus('这台设备无法试听，导出后手机/电脑上通常没问题', 'err');
        }
    });

    $('export-zip').addEventListener('click', (e) => exportZip(e.currentTarget));
    $('export-png').addEventListener('click', (e) => exportPng(e.currentTarget));
    $('reload').addEventListener('click', () => loadPreview(true));

    $('device-seg').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-device]');
        if (!btn) return;
        $('stage-frame').classList.toggle('is-mobile', btn.dataset.device === 'mobile');
        document.querySelectorAll('#device-seg button').forEach((b) => {
            b.classList.toggle('is-active', b === btn);
        });
    });

    $('reset').addEventListener('click', () => {
        if (!window.confirm('清空当前选择（照片、文案都会清掉），确定吗？')) return;
        try {
            localStorage.removeItem(STORE_KEY);
        } catch {
            // 忽略
        }
        location.reload();
    });
}

/* ============================================================
 * 草稿
 * ============================================================ */
let draftTimer = null;

function saveDraft() {
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify(state));
        } catch {
            setStatus('照片较多，草稿没能自动保存（不影响导出）');
        }
    }, 500);
}

function loadDraft() {
    try {
        const raw = localStorage.getItem(STORE_KEY);
        if (!raw) return false;
        const saved = JSON.parse(raw);
        if (!saved || typeof saved !== 'object') return false;

        Object.assign(state, {
            template: TEMPLATES.some((t) => t.id === saved.template) ? saved.template : first.id,
            theme: saved.theme && THEMES[saved.theme] ? saved.theme : null,
            title: typeof saved.title === 'string' ? saved.title : first.title,
            names: Array.isArray(saved.names) && saved.names.length ? saved.names.slice(0, 2) : [...first.copy.names],
            separator: typeof saved.separator === 'string' && saved.separator ? saved.separator : '&',
            confession: typeof saved.confession === 'string' ? saved.confession : first.copy.confession,
            titleEdited: Boolean(saved.titleEdited),
            countdown: typeof saved.countdown === 'boolean' ? saved.countdown : first.countdown.show,
            countdownEdited: Boolean(saved.countdownEdited),
            music: {
                preset: CONFIG.music.presets[saved.music?.preset] ? saved.music.preset : CONFIG.music.preset,
                volume: typeof saved.music?.volume === 'number' ? saved.music.volume : CONFIG.music.volume,
            },
            photos: Array.isArray(saved.photos)
                ? saved.photos.filter((p) => p && typeof p.url === 'string' && p.url.startsWith('data:'))
                : [],
        });
        return true;
    } catch {
        return false;
    }
}

/* ============================================================
 * 启动
 * ============================================================ */
function hydrateForm() {
    $('f-title').value = state.title || '';
    $('f-name1').value = state.names[0] || '';
    $('f-name2').value = state.names[1] || '';
    $('f-sep').value = state.separator || '&';
    $('f-confession').value = state.confession || '';
    $('f-countdown').checked = Boolean(state.countdown);
    $('f-volume').value = String(Math.round(state.music.volume * 100));
    $('vol-num').textContent = String(Math.round(state.music.volume * 100));
}

function boot() {
    const restored = loadDraft();

    buildTemplates();
    buildThemes();
    buildMusic();
    hydrateForm();
    syncPanels();
    bindForm();

    setMusicPreset(state.music.preset);
    setMusicVolume(state.music.volume);

    loadPreview();
    setStatus(restored ? '已恢复上次的编辑草稿' : '改动会实时同步到右侧预览');
}

boot();
