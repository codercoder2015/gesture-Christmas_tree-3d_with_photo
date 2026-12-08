/**
 * 模板应用：一套模板 = 配色 + 特效组合 + 排版参数 + 文案 + 倒计时位置。
 *
 * 所有切换都是「就地改参数」，不重建场景；只有照片布局需要重排一次。
 */
import { CONFIG, TEMPLATES } from './config.js';
import { applyTheme } from './theme.js';
import { setEffectsEnabled } from './effects.js';
import { setSnowIntensity } from './snow.js';
import { setStarScale } from './tree.js';
import { updatePhotoLayout } from './photos.js';
import { setCountdown } from './countdown.js';
import { setSurpriseAuto } from './surprise.js';
import { renderContent } from './content.js';
import { bloomPassRef } from './scene.js';

let chipNodes = null;

export function registerTemplateChips(nodes) {
    chipNodes = nodes;
}

export function findTemplate(id) {
    return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}

/**
 * 应用模板。
 * @param {string} id 模板 id
 * @param {{themeOverride?: string, silent?: boolean}} opts
 */
export function applyTemplate(id, opts = {}) {
    const tpl = findTemplate(id);
    CONFIG.activeTemplate = tpl.id;

    // 1) 配色（可从外部强制覆盖，就是那排配色小圆点）
    applyTheme(opts.themeOverride || tpl.theme);

    // 2) 特效开关
    setEffectsEnabled({
        hearts: Boolean(tpl.effects.hearts),
        planets: Boolean(tpl.effects.planets),
        fireworks: Boolean(tpl.effects.fireworks),
    });
    setSnowIntensity(tpl.effects.snow);

    // 3) 排版参数
    CONFIG.photos.loops = tpl.layout.photoLoops;
    CONFIG.photos.radiusOffset = tpl.layout.photoRadius;
    updatePhotoLayout();
    setStarScale(tpl.layout.starScale);
    if (bloomPassRef) bloomPassRef.strength = tpl.layout.bloom;

    // 4) 文案与倒计时
    renderContent({ title: tpl.title, names: [...tpl.copy.names], confession: tpl.copy.confession });
    setCountdown(tpl.countdown.show, tpl.countdown.position);

    // 5) 惊喜弹窗的自动节奏
    setSurpriseAuto(tpl.surprise.autoOpen, tpl.surprise.interval);

    // 6) 高亮当前模板
    chipNodes?.forEach((node) => {
        node.classList.toggle('is-active', node.dataset.tpl === tpl.id);
    });
    const currentLabel = document.getElementById('tpl-current');
    if (currentLabel) currentLabel.textContent = `${String(tpl.no).padStart(2, '0')} ${tpl.name}`;

    document.body.dataset.template = tpl.id;
    document.body.dataset.theme = CONFIG.activeTheme;

    if (!opts.silent) {
        window.dispatchEvent(new CustomEvent('wish-tree:template', { detail: { id: tpl.id } }));
    }

    return tpl;
}

/** 只换配色，保留当前模板的排版与特效。 */
export function applyThemeOnly(key) {
    applyTheme(key);
    document.body.dataset.theme = CONFIG.activeTheme;
    return CONFIG.activeTheme;
}
