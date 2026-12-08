/**
 * 编辑页 ↔ 预览窗口的桥。
 *
 * 编辑页把「预览」放在 iframe 里跑同一个 index.html，这样看到的就是最终成品，
 * 不用维护第二套渲染逻辑。改动通过 postMessage 送进来，这里就地应用：
 *
 *   wish:hello   → 回 wish:ready（带上当前状态）
 *   wish:state   → 模板 / 配色 / 文案 / 倒计时 / 音乐（轻量，输入时频繁发）
 *   wish:photos  → 照片整组替换（重一些，只在增删照片时发）
 *   wish:export  → 导出 PNG，回 wish:exported（带 dataURL）
 *
 * 只处理同源父窗口的消息，避免被别的站点乱指挥。
 */
import { CONFIG } from './config.js';
import { applyTemplate, applyThemeOnly, findTemplate } from './template.js';
import { renderContent } from './content.js';
import { replacePhotos, photoCount } from './photos.js';
import { setCountdown } from './countdown.js';
import { setMusicPreset, setMusicVolume, isMusicPlaying } from './music.js';
import { exportImageDataUrl } from './capture.js';

let photoTask = Promise.resolve();

function post(type, payload = {}) {
    if (window.parent === window) return;
    window.parent.postMessage({ type, ...payload }, window.location.origin);
}

/** 当前对外可见的状态，编辑页刷新后会用它对齐 UI。 */
export function snapshotState() {
    return {
        template: CONFIG.activeTemplate,
        theme: CONFIG.activeTheme,
        title: CONFIG.content.title,
        names: [...CONFIG.content.names],
        confession: CONFIG.content.confession,
        music: {
            preset: CONFIG.music.preset,
            volume: CONFIG.music.volume,
            playing: isMusicPlaying(),
        },
        photoCount: photoCount(),
    };
}

/**
 * 应用编辑页的状态。
 * @param {object} state
 */
export function applyEditorState(state = {}) {
    // 1) 模板与配色：只在真的变了的时候整套应用。
    //    否则每敲一个字都会重建一遍排版，文案还会跟着闪一下。
    const wantTemplate = state.template || CONFIG.activeTemplate;
    const wantTheme = state.theme || findTemplate(wantTemplate).theme;
    const templateChanged = wantTemplate !== CONFIG.activeTemplate;
    const themeChanged = wantTheme !== CONFIG.activeTheme;

    if (templateChanged) {
        applyTemplate(wantTemplate, { themeOverride: state.theme || null, silent: true });
    } else if (themeChanged) {
        applyThemeOnly(wantTheme);
    }

    // 2) 文案覆盖模板自带的示例文案（分隔符要在渲染之前定下来）
    const title = typeof state.title === 'string' ? state.title.trim() : '';
    const hasCopy = state.title !== undefined || state.names || state.confession !== undefined;
    if (state.separator) CONFIG.content.separator = state.separator;

    if (hasCopy) {
        renderContent({
            title: title || CONFIG.content.title,
            names: Array.isArray(state.names) ? state.names : undefined,
            confession: state.confession,
        });
    }

    // 3) 倒计时的显隐开关（模板决定初始值，用户可以手动关掉）
    if (typeof state.countdown === 'boolean') {
        setCountdown(state.countdown, state.countdownPos || 'left');
    }

    // 4) 音乐：只改配置，不主动播 —— iframe 里没有用户手势，播了也会被浏览器拦
    if (state.music) {
        if (state.music.preset) setMusicPreset(state.music.preset);
        if (state.music.volume !== undefined) setMusicVolume(state.music.volume);
    }
}

/** 照片整组替换；连点删除时排队执行，避免上一批贴图还没建完就被清掉。 */
export function applyEditorPhotos(list = []) {
    photoTask = photoTask
        .then(() => replacePhotos(list))
        .then((count) => {
            post('wish:photos-applied', { count });
            return count;
        })
        .catch((err) => {
            console.warn('[tree] 照片应用失败', err);
            post('wish:error', { message: String(err?.message || err) });
        });
    return photoTask;
}

async function handleExport(width, height) {
    try {
        const url = exportImageDataUrl(width || 1600, 'image/png', height || 900);
        post('wish:exported', { url });
    } catch (err) {
        console.warn('[tree] 导出图片失败', err);
        post('wish:error', { message: '导出图片失败：' + (err?.message || err) });
    }
}

export function initBridge() {
    window.addEventListener('message', (event) => {
        if (event.origin !== window.location.origin) return;
        if (window.parent !== window && event.source !== window.parent) return;

        const data = event.data;
        if (!data || typeof data.type !== 'string') return;

        switch (data.type) {
            case 'wish:hello':
                post('wish:ready', { state: snapshotState() });
                break;
            case 'wish:state':
                applyEditorState(data.state);
                break;
            case 'wish:photos':
                applyEditorPhotos(data.photos);
                break;
            case 'wish:export':
                handleExport(data.width, data.height);
                break;
            default:
                break;
        }
    });

    // 场景起来之后主动报到一次，编辑页不用猜时机
    post('wish:ready', { state: snapshotState() });
}
