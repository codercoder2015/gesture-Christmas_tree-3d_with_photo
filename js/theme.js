/**
 * 主题：把 THEMES 里的一套配色，同时刷到 3D 材质、场景背景、辉光和界面 CSS 变量上。
 *
 * 各个模块把自己「需要跟着主题变色」的材质注册进来（registerThemed），
 * 之后切主题时这里统一改色 —— 换色不需要重建任何物体，切过去是即时的。
 */
import { CONFIG, THEMES } from './config.js';
import { scene } from './scene.js';

/** { material, role, emissiveRole } */
const registry = [];
let bloomRef = null;

/** 注册一个跟随主题变色的材质。 */
export function registerThemed(material, role, emissiveRole = null) {
    registry.push({ material, role, emissiveRole });
    // 注册时立刻按当前主题上色，避免首次渲染是默认色
    paint({ material, role, emissiveRole }, currentTheme());
    return material;
}

/** 辉光通道要在 scene.js 里建好之后才能注册。 */
export function registerBloom(pass) {
    bloomRef = pass;
    if (pass) pass.strength = currentTheme().bloom;
}

export function currentThemeKey() {
    return THEMES[CONFIG.activeTheme] ? CONFIG.activeTheme : 'gold';
}

export function currentTheme() {
    return THEMES[currentThemeKey()];
}

function paint(entry, theme) {
    const { material, role, emissiveRole } = entry;
    const hex = theme.three[role];
    if (hex === undefined) return;

    material.color?.setHex(hex);

    if (emissiveRole && material.emissive) {
        const eHex = theme.three[emissiveRole] ?? hex;
        material.emissive.setHex(eHex);
    }
    material.needsUpdate = true;
}

/**
 * 应用主题。
 * @param {string} key gold | ice | pink | purple
 */
export function applyTheme(key) {
    const nextKey = THEMES[key] ? key : 'gold';
    const theme = THEMES[nextKey];
    CONFIG.activeTheme = nextKey;

    // 旧的 CONFIG.colors 仍在被粒子创建时读取，一起同步
    Object.assign(CONFIG.colors, {
        bg: theme.three.bg,
        fog: theme.three.fog,
        champagneGold: theme.three.primary,
        deepGreen: theme.three.secondary,
        accentRed: theme.three.accent,
    });

    if (scene) {
        scene.background.set(theme.three.bg);
        if (scene.fog) scene.fog.color.set(theme.three.fog);
    }

    registry.forEach((entry) => paint(entry, theme));

    if (bloomRef) bloomRef.strength = theme.bloom;

    applyThemeToDom(theme);
    window.dispatchEvent(new CustomEvent('wish-tree:theme', { detail: { key: nextKey, theme } }));

    return theme;
}

function applyThemeToDom(theme) {
    const root = document.documentElement;
    const vars = {
        '--tpl-accent': theme.css.accent,
        '--tpl-accent-soft': theme.css.accentSoft,
        '--tpl-text': theme.css.text,
        '--tpl-grad-from': theme.css.gradFrom,
        '--tpl-grad-to': theme.css.gradTo,
        '--tpl-shadow': theme.css.shadow,
        '--tpl-panel': theme.css.panel,
        '--tpl-bg-hex': '#' + theme.three.bg.toString(16).padStart(6, '0'),
    };
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));

    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--tpl-bg-hex']);
}
