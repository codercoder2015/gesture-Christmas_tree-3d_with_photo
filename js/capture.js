/**
 * 把当前画面导出成一张可以直接发出去的图片。
 *
 * 画布之外还要补上标题、两人姓名和告白 —— 这些是 DOM 文字，WebGL 画不出来，
 * 所以导出时用 2D canvas 重新画一遍，保证成品图和屏幕上看到的一致。
 */
import * as THREE from 'three';
import { composer, renderer, camera, scene } from './scene.js';
import { contentSnapshot } from './content.js';

/**
 * 渲染一帧并叠上文字，返回一张 2D canvas。
 *
 * targetWidth 大于当前渲染宽度时，会临时把渲染器放大做一次超采样 ——
 * 编辑页导出成品图要走这条路，否则只能拿到预览窗口那么大的一张图。
 * 采样完立刻还原尺寸，用户看不到闪动。
 */
export function renderExportCanvas(targetWidth = 0, targetHeight = 0) {
    const gl = renderer.domElement;
    const size = new THREE.Vector2();
    renderer.getSize(size);
    const prevRatio = renderer.getPixelRatio();

    let restore = null;

    if (targetWidth && size.x < targetWidth) {
        const w = Math.round(targetWidth);
        // 给了 targetHeight 就按固定比例出图（16:9 更好发朋友圈），
        // 否则沿用预览窗口的比例 —— 那样「所见即所得」，但可能是奇怪的长宽比
        const h = targetHeight
            ? Math.round(targetHeight)
            : Math.max(1, Math.round((targetWidth * size.y) / size.x));

        renderer.setPixelRatio(1);
        if (typeof composer.setPixelRatio === 'function') composer.setPixelRatio(1);
        renderer.setSize(w, h, false);
        composer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();

        restore = () => {
            renderer.setPixelRatio(prevRatio);
            if (typeof composer.setPixelRatio === 'function') composer.setPixelRatio(prevRatio);
            renderer.setSize(size.x, size.y, false);
            composer.setSize(size.x, size.y);
            camera.aspect = size.x / size.y;
            camera.updateProjectionMatrix();
        };
    }

    // 烟花刚炸开时那一下的爆点闪光是一整片白，静态图里会糊成一团。
    // 出图时临时藏掉闪光精灵，只留散开的粒子花瓣 —— 单帧画面就干净了。
    const flashes = [];
    scene.traverse((o) => {
        if (o.isSprite && o.visible) {
            flashes.push(o);
            o.visible = false;
        }
    });

    // WebGL 默认会在合成后清空绘制缓冲，必须在同一个任务里先重绘再取像素
    composer.render();

    const canvas = document.createElement('canvas');
    canvas.width = gl.width;
    canvas.height = gl.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(gl, 0, 0);
    drawOverlay(ctx, canvas.width, canvas.height);

    flashes.forEach((o) => (o.visible = true));
    restore?.();
    return canvas;
}

/** 给编辑页用：直接拿到 dataURL（父窗口负责下载，iframe 里点下载容易被浏览器拦）。 */
export function exportImageDataUrl(targetWidth = 1600, type = 'image/png', targetHeight = 0) {
    const canvas = renderExportCanvas(targetWidth, targetHeight);
    const url = canvas.toDataURL(type, 0.92);
    canvas.width = 0;
    canvas.height = 0;
    return url;
}

/**
 * @returns {Promise<boolean>} 是否成功触发保存
 */
export async function saveImage() {
    const canvas = renderExportCanvas(0);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;

    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const filename = `wish-tree-${stamp}.png`;

    // 不能靠 `'download' in link` 判断：iOS Safari 上这个属性存在但会被忽略
    const opened = isIOS() ? window.open(url, '_blank') : clickDownload(url, filename);

    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return Boolean(opened);
}

function clickDownload(url, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
    return true;
}

function isIOS() {
    const ua = navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function themeColor(prop, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(prop).trim();
    return value || fallback;
}

function drawOverlay(ctx, width, height) {
    const scale = width / 1600;
    const { title, names, confession } = contentSnapshot();
    const accent = themeColor('--tpl-accent', '#d4af37');
    const textColor = themeColor('--tpl-text', '#fceea7');

    /* ---- 底部压暗：导出的图没有 DOM 那层渐变，得自己补上，否则文字压不住树 ---- */
    const scrim = ctx.createLinearGradient(0, height * 0.58, 0, height);
    scrim.addColorStop(0, 'rgba(0, 0, 0, 0)');
    scrim.addColorStop(0.55, 'rgba(0, 0, 0, 0.30)');
    scrim.addColorStop(1, 'rgba(0, 0, 0, 0.66)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, height * 0.58, width, height * 0.42);

    /* ---- 标题 ---- */
    ctx.textAlign = 'center';
    ctx.shadowColor = themeColor('--tpl-shadow', 'rgba(252, 238, 167, 0.5)');
    ctx.shadowBlur = 40 * scale;

    const titleSize = Math.round(52 * scale);
    ctx.font = `400 ${titleSize}px "Songti SC", "STSong", "SimSun", "Times New Roman", serif`;
    ctx.letterSpacing = `${Math.round(6 * scale)}px`;

    const gradient = ctx.createLinearGradient(0, 60 * scale, 0, 60 * scale + titleSize);
    gradient.addColorStop(0, themeColor('--tpl-grad-from', '#ffffff'));
    gradient.addColorStop(1, themeColor('--tpl-grad-to', '#eebb66'));
    ctx.fillStyle = gradient;
    ctx.fillText(title, width / 2, (60 + 52) * scale);

    ctx.shadowBlur = 0;
    ctx.letterSpacing = '0px';

    /* ---- 姓名 + 告白 ---- */
    if (names?.length) {
        ctx.fillStyle = textColor;
        ctx.font = `400 ${Math.round(26 * scale)}px "Songti SC", "STSong", "SimSun", serif`;
        ctx.letterSpacing = `${Math.round(4 * scale)}px`;
        ctx.fillText(names.join('  &  '), width / 2, height - 96 * scale);
        ctx.letterSpacing = '0px';
    }

    if (confession) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.font = `300 ${Math.round(16 * scale)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.letterSpacing = `${Math.round(2 * scale)}px`;
        ctx.fillText(confession, width / 2, height - 54 * scale);
        ctx.letterSpacing = '0px';
    }

    /* ---- 细装饰线 ---- */
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = Math.max(1, scale);
    const lineW = 120 * scale;
    [height - 118 * scale, height - 34 * scale].forEach((y) => {
        ctx.beginPath();
        ctx.moveTo(width / 2 - lineW, y);
        ctx.lineTo(width / 2 + lineW, y);
        ctx.stroke();
    });
    ctx.globalAlpha = 1;
}
