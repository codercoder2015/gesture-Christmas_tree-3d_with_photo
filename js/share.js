/**
 * 分享二维码：让同一 wifi 下的人扫一下就能打开这棵树。
 *
 * 页面从 localhost 打开时自己是拿不到局域网 IP 的，所以向本地服务器要 /__lan；
 * 部署到公网（如 GitHub Pages）上没有这个接口，就退回用当前访问地址。
 *
 * 二维码库按需从 CDN 加载（和 three / mediapipe 一样走 CDN），
 * 加载失败不影响页面其它功能，只会退化成「只显示链接文本」。
 */
import { showToast } from './ui.js';

const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';

let modalEl = null;
let qrImg = null;
let qrLoading = null;
let urlEl = null;
let currentUrl = '';
let libPromise = null;

export function initShare() {
    const btn = document.getElementById('share-btn');
    modalEl = document.getElementById('share');
    if (!btn || !modalEl) return;

    qrImg = document.getElementById('share-qr');
    qrLoading = document.getElementById('share-qr-loading');
    urlEl = document.getElementById('share-url');

    btn.addEventListener('click', open);
    document.getElementById('share-close').addEventListener('click', close);
    document.getElementById('share-copy').addEventListener('click', copy);
    modalEl.addEventListener('click', (e) => {
        if (e.target === modalEl) close();
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modalEl.hidden) close();
    });
}

async function open() {
    urlEl.textContent = '正在获取地址';
    qrImg.hidden = true;
    qrLoading.hidden = false;
    qrLoading.textContent = '二维码生成中';
    modalEl.hidden = false;
    requestAnimationFrame(() => modalEl.classList.add('is-open'));

    currentUrl = await resolveUrl();
    urlEl.textContent = currentUrl;

    try {
        const qrcode = await loadQRLib();
        const qr = qrcode(0, 'M');
        qr.addData(currentUrl);
        qr.make();
        qrImg.src = qr.createDataURL(6, 3);
        qrImg.hidden = false;
        qrLoading.hidden = true;
    } catch (err) {
        console.warn('[tree] 二维码生成失败', err);
        qrLoading.textContent = '二维码加载失败，可手动复制上面的链接';
    }
}

function close() {
    modalEl.classList.remove('is-open');
    setTimeout(() => {
        modalEl.hidden = true;
    }, 300);
}

async function copy() {
    if (!currentUrl) return;
    try {
        await navigator.clipboard.writeText(currentUrl);
        showToast('链接已复制');
    } catch {
        showToast('复制失败，请手动选择链接');
    }
}

/** 优先用局域网 IP（本机访问时给同 wifi 的人用），拿不到就用当前访问地址。 */
async function resolveUrl() {
    const suffix = location.pathname + location.search;
    try {
        const res = await fetch('/__lan', { cache: 'no-store' });
        if (res.ok) {
            const info = await res.json();
            const ip = Array.isArray(info.addresses) ? info.addresses[0] : null;
            if (ip) return `http://${ip}:${info.port}${suffix}`;
        }
    } catch {
        // 公网部署或接口不可用，走下面的兜底
    }
    return location.origin + suffix;
}

function loadQRLib() {
    if (window.qrcode) return Promise.resolve(window.qrcode);
    if (libPromise) return libPromise;
    libPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = QR_LIB;
        script.onload = () => {
            if (window.qrcode) resolve(window.qrcode);
            else reject(new Error('二维码库未挂载'));
        };
        script.onerror = () => reject(new Error('二维码库加载失败'));
        document.head.appendChild(script);
    });
    return libPromise;
}
