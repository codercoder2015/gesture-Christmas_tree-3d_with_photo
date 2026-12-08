/**
 * 入口：装配场景 → 应用模板 → 跑渲染循环 → 后台加载手势模型。
 *
 * 可用的 URL 参数：
 *   ?tpl=ice-starry        直接打开某套模板（id 或序号 1-10）
 *   ?theme=pink           临时覆盖配色（gold | ice | pink | purple）
 *   ?clean=1              纯净出图模式：隐藏模板栏与按钮，只留标题/文案/倒计时
 *   ?demo=1               自动循环形态的演示模式
 *   ?quality=low          强制画质档位
 */
import { CONFIG, STATE, TEMPLATES, applyQuality } from './config.js';
import { initScene, composer, controls, mainGroup, clock } from './scene.js';
import { createTree, createDust, updateStar } from './tree.js';
import { createSnow, updateSnow } from './snow.js';
import { initPhotos, loadInitialPhotos } from './photos.js';
import { updateParticles, particleSystem } from './particle.js';
import { initGestures } from './gestures.js';
import { initUI, hideLoader, setStatus } from './ui.js';
import { initDemo, isDemoMode, updateDemo } from './demo.js';
import { initEffects, updateEffects } from './effects.js';
import { initContent } from './content.js';
import { initCountdown } from './countdown.js';
import { initSurprise } from './surprise.js';
import { applyTheme } from './theme.js';
import { applyTemplate } from './template.js';

const params = new URLSearchParams(location.search);

function resolveTemplateId(raw) {
    if (!raw) return TEMPLATES[0].id;
    if (TEMPLATES.some((t) => t.id === raw)) return raw;
    const byNo = TEMPLATES.find((t) => String(t.no) === raw);
    return byNo ? byNo.id : TEMPLATES[0].id;
}

function boot() {
    const tier = applyQuality();
    console.info(
        `[tree] 画质档位：${tier}（装饰物 ${CONFIG.particles.count} / 金尘 ${CONFIG.particles.dustCount} / 雪花 ${CONFIG.particles.snowCount}）`
    );

    // 模板 / 配色的初始值要在建场景之前定下来，否则第一帧的颜色是默认主题
    const tplId = resolveTemplateId(params.get('tpl'));
    const themeOverride = params.get('theme');
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    applyTheme(themeOverride || tpl.theme);

    if (params.get('clean') === '1') document.body.classList.add('clean');

    // 要在 initUI 之前确定，否则首次引导会盖在演示画面上
    initDemo(pickRandomPhoto);

    initScene();
    createTree();
    createDust();
    createSnow();
    initPhotos();
    initEffects();
    initContent();
    initCountdown();
    initSurprise();
    initUI();

    // 现在所有物体都在了，再把模板完整应用一次（特效开关、照片排版、文案、倒计时）
    applyTemplate(tplId, { themeOverride: themeOverride || null, silent: true });

    // 关键：先让画面动起来再做别的。模型下载失败也不会黑屏。
    animate();
    hideLoader();

    loadInitialPhotos();

    if (isDemoMode()) return;

    setStatus('正在加载手势模型…');
    initGestures().then((ok) => {
        if (ok) return;
        console.info('[tree] 手势不可用，可用鼠标拖拽旋转、滚轮缩放，T / S 切换形态');
    });
}

/** 随机挑一张照片作为 FOCUS 目标。 */
function pickRandomPhoto() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    return photos.length ? photos[Math.floor(Math.random() * photos.length)].mesh : null;
}

function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.1);

    updateDemo(dt, pickRandomPhoto);
    updateRotation(dt);

    // 必须在 updateParticles 之前刷新：FOCUS 模式要把世界坐标换算回局部坐标
    mainGroup.updateMatrixWorld(true);

    updateParticles(dt, STATE.mode, STATE.focusTarget);
    updateSnow(dt);
    updateEffects(dt);
    updateStar();

    controls.update();
    composer.render();
}

/** 手势散开时由手的位置驱动旋转，否则缓慢自转。 */
function updateRotation(dt) {
    if (STATE.mode === 'SCATTER' && STATE.hand.detected) {
        const targetY = STATE.hand.x * Math.PI * 0.9;
        const targetX = STATE.hand.y * Math.PI * 0.25;
        STATE.rotation.y += (targetY - STATE.rotation.y) * 3.0 * dt;
        STATE.rotation.x += (targetX - STATE.rotation.x) * 3.0 * dt;
    } else if (!STATE.userControllingCamera) {
        const spin = STATE.mode === 'TREE' ? 0.3 : 0.1;
        STATE.rotation.y += spin * dt;
        if (STATE.mode === 'TREE') {
            STATE.rotation.x += (0 - STATE.rotation.x) * 2.0 * dt;
        }
    }

    mainGroup.rotation.y = STATE.rotation.y;
    mainGroup.rotation.x = STATE.rotation.x;
}

boot();
