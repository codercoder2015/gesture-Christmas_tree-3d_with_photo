/**
 * 界面：模板栏、配色开关、上传、音乐、惊喜、保存、引导、快捷键、状态条。
 */
import { CONFIG, STATE, TEMPLATES, THEMES } from './config.js';
import { handleImageUpload, photoStats } from './photos.js';
import { saveImage } from './capture.js';
import { isDemoMode } from './demo.js';
import { applyTemplate, applyThemeOnly, registerTemplateChips } from './template.js';
import { openSurprise } from './surprise.js';
import { toggleMusic, isMusicPlaying } from './music.js';

const SEEN_KEY = 'wish-tree:onboarded';

let statusEl = null;
let debugEl = null;
let onboardingEl = null;
let chipNodes = [];
let dotNodes = [];
let toastEl = null;
let toastTimer = null;

export function initUI() {
    statusEl = document.getElementById('status-info');
    debugEl = document.getElementById('debug-info');
    onboardingEl = document.getElementById('onboarding');

    buildTemplateBar();
    buildThemeDots();

    document.getElementById('couple-input').addEventListener('change', onUpload);
    document.getElementById('pet-input').addEventListener('change', onUpload);
    document.getElementById('save-btn').addEventListener('click', onSave);
    document.getElementById('music-btn').addEventListener('click', onMusic);
    document.getElementById('surprise-btn').addEventListener('click', () => openSurprise());
    document.getElementById('help-btn').addEventListener('click', () => toggleOnboarding(true));
    document.getElementById('onboarding-close').addEventListener('click', () => toggleOnboarding(false));

    window.addEventListener('keydown', onKeyDown);

    // 纯净出图模式、编辑页预览、演示模式都不弹引导，免得挡住画面
    const clean = document.body.classList.contains('clean');
    const preview = document.body.classList.contains('edit-preview');
    if (!isDemoMode() && !clean && !preview && !hasSeenOnboarding()) toggleOnboarding(true);
}

/* ---------- 模板栏 ---------- */

function buildTemplateBar() {
    const list = document.getElementById('tpl-list');
    if (!list) return;

    chipNodes = TEMPLATES.map((tpl) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'tpl-chip';
        chip.dataset.tpl = tpl.id;
        chip.innerHTML = `<span>${String(tpl.no).padStart(2, '0')}</span>${tpl.name}`;
        chip.addEventListener('click', () => {
            applyTemplate(tpl.id);
            syncThemeDots();
            showToast(`已切换到「${tpl.name}」`);
        });
        list.appendChild(chip);
        return chip;
    });

    registerTemplateChips(chipNodes);
}

function buildThemeDots() {
    const wrap = document.getElementById('theme-dots');
    if (!wrap) return;

    dotNodes = Object.entries(THEMES).map(([key, theme]) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'theme-dot';
        dot.dataset.theme = key;
        dot.title = theme.label;
        dot.style.background = theme.swatch;
        dot.addEventListener('click', () => {
            applyThemeOnly(key);
            syncThemeDots();
            showToast(`配色：${theme.label}`);
        });
        wrap.appendChild(dot);
        return dot;
    });

    syncThemeDots();
}

function syncThemeDots() {
    dotNodes.forEach((dot) => {
        dot.classList.toggle('is-active', dot.dataset.theme === CONFIG.activeTheme);
    });
}

/* ---------- 上传 ---------- */

function onUpload(event) {
    const result = handleImageUpload(event);
    if (result.message) {
        showToast(result.message, 3200);
    } else if (result.added) {
        const s = photoStats();
        showToast(`已添加 ${result.added} 张 · 当前 ${s.total}/${CONFIG.photos.maxCount}`);
    }
}

/* ---------- 音乐 ---------- */

async function onMusic(e) {
    const btn = e.currentTarget;
    try {
        const playing = await toggleMusic();
        btn.classList.toggle('is-on', playing);
        btn.textContent = playing ? '音乐 开' : '音乐';
        showToast(playing ? '背景音乐已开启' : '背景音乐已关闭');
    } catch (err) {
        console.warn('[tree] 音乐启动失败', err);
        showToast('这台设备无法播放音乐');
    }
}

/* ---------- 首次引导 ---------- */

function hasSeenOnboarding() {
    try {
        return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
        return false;
    }
}

function toggleOnboarding(show) {
    if (!onboardingEl) return;
    onboardingEl.hidden = !show;

    if (show) return;
    try {
        localStorage.setItem(SEEN_KEY, '1');
    } catch {
        // 存不下就算了，下次再弹一遍也不是什么大问题
    }
}

/* ---------- 保存图片 ---------- */

async function onSave(e) {
    const btn = e.currentTarget;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = '保存中…';

    try {
        const ok = await saveImage();
        btn.textContent = ok ? '已保存' : '保存失败';
    } catch (err) {
        console.error('[tree] 保存图片失败', err);
        btn.textContent = '保存失败';
    }

    setTimeout(() => {
        btn.textContent = label;
        btn.disabled = false;
    }, 1600);
}

/* ---------- 快捷键 ---------- */

function onKeyDown(e) {
    if (e.target instanceof HTMLInputElement) return;
    // 组合键放行：Cmd+S 是保存网页，不该被截胡
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isDemoMode()) return;

    if (e.key === 'Escape') {
        toggleOnboarding(false);
        if (document.getElementById('surprise')?.hidden === false) {
            document.getElementById('surprise-close')?.click();
        }
        return;
    }

    switch (e.key.toLowerCase()) {
        case 'h':
            document.body.classList.toggle('ui-hidden-all');
            break;
        case 'd':
            document.body.classList.toggle('debug-visible');
            break;
        case 't':
            STATE.mode = 'TREE';
            STATE.focusTarget = null;
            break;
        case 's':
            STATE.mode = 'SCATTER';
            STATE.focusTarget = null;
            break;
    }
}

/* ---------- 状态显示 ---------- */

export function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
}

export function setDebug(text) {
    if (debugEl) debugEl.textContent = text;
}

/* ---------- 轻提示 ---------- */

export function showToast(text, duration = 2200) {
    if (!text) return;
    if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'toast';
        document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.classList.add('is-on');

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), duration);
}

export function syncMusicButton() {
    const btn = document.getElementById('music-btn');
    if (!btn) return;
    btn.classList.toggle('is-on', isMusicPlaying());
    btn.textContent = isMusicPlaying() ? '音乐 开' : '音乐';
}

export function hideLoader() {
    const loader = document.getElementById('loader');
    if (!loader) return;
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 800);
}
