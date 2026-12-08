/**
 * 惊喜照片弹窗：随机挑一张照片放大到眼前，配一句手写风的小字。
 * 可以手动点「惊喜」触发，也能由模板设定成每隔一段时间自动弹一次。
 */
import { CONFIG } from './config.js';
import { randomPhotoImage } from './photos.js';

let modal = null;
let canvas = null;
let captionEl = null;
let autoTimer = null;
let autoDeadline = 0;

export function initSurprise() {
    modal = document.getElementById('surprise');
    canvas = document.getElementById('surprise-canvas');
    captionEl = document.getElementById('surprise-caption');

    document.getElementById('surprise-close')?.addEventListener('click', closeSurprise);
    document.getElementById('surprise-more')?.addEventListener('click', () => openSurprise());
    modal?.addEventListener('click', (e) => {
        if (e.target === modal) closeSurprise();
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && !modal.hidden) closeSurprise();
    });
}

export function openSurprise() {
    if (!modal) return;
    const picked = randomPhotoImage();

    if (picked?.image) {
        drawToCanvas(picked.image);
        captionEl.textContent = CONFIG.surprise.caption;
    } else {
        // 一张照片都没有时也别弹空白卡片
        captionEl.textContent = '先上传一张照片，惊喜才有内容';
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.width = 2;
    }

    modal.hidden = false;
    autoDeadline = 0;
    requestAnimationFrame(() => modal.classList.add('is-open'));
}

export function closeSurprise() {
    if (!modal) return;
    modal.classList.remove('is-open');
    setTimeout(() => { modal.hidden = true; }, 320);
    resetAuto();
}

/** 把原图按长边 900 画进 canvas，避免超大图撑爆内存。 */
function drawToCanvas(image) {
    const max = 900;
    const scale = Math.min(1, max / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
}

/* ---------- 自动弹 ---------- */

export function setSurpriseAuto(enabled, intervalSec = CONFIG.surprise.intervalSec) {
    if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
    }
    if (!enabled) return;

    autoDeadline = Date.now() + intervalSec * 1000;
    autoTimer = setInterval(() => {
        if (modal && !modal.hidden) {
            resetAuto();
            return;
        }
        if (Date.now() >= autoDeadline) openSurprise();
    }, 1000);
}

function resetAuto() {
    autoDeadline = Date.now() + CONFIG.surprise.intervalSec * 1000;
}

export function stopSurprise() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
}
