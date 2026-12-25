/**
 * 入口：装配场景 → 应用模板 → 跑渲染循环 → 后台加载手势模型。
 *
 * 可用的 URL 参数：
 *   ?tpl=ice-starry        直接打开某套模板（id 或序号 1-10）
 *   ?theme=pink            临时覆盖配色（gold | ice | pink | purple）
 *   ?clean=1               纯净出图模式：隐藏模板栏与按钮，只留标题/文案/倒计时
 *   ?gift=1                成品模式：只留惊喜/音乐/保存，给收礼的人看
 *   ?edit=1                编辑页预览：跳过示例照片与手势模型，等编辑页推数据进来
 *   ?nogesture=1           不启动摄像头手势
 *   ?demo=1                自动循环形态的演示模式
 *   ?quality=low           强制画质档位
 *
 * 如果是编辑页导出的成品，js/custom-data.js 里带着定制数据，优先于 URL 参数。
 */
import { CONFIG, STATE, TEMPLATES, applyQuality } from './config.js';
import { initScene, composer, controls, mainGroup, clock } from './scene.js';
import { createTree, createDust, updateStar } from './tree.js';
import { createSnow, updateSnow } from './snow.js';
import { initPhotos, loadInitialPhotos, replacePhotos } from './photos.js';
import { updateParticles, particleSystem } from './particle.js';
import { initGestures } from './gestures.js';
import { initUI, hideLoader, setStatus } from './ui.js';
import { initShare } from './share.js';
import { initDemo, isDemoMode, updateDemo } from './demo.js';
import { initEffects, updateEffects } from './effects.js';
import { initContent, renderContent } from './content.js';
import { initCountdown, setCountdown } from './countdown.js';
import { initSurprise } from './surprise.js';
import { applyTheme } from './theme.js';
import { applyTemplate } from './template.js';
import { setMusicPreset, setMusicVolume } from './music.js';
import { initBridge } from './bridge.js';
import CUSTOM from './custom-data.js';

const params = new URLSearchParams(location.search);
const isEditPreview = params.get('edit') === '1';
const isGift = params.get('gift') === '1' || Boolean(CUSTOM?.gift);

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
    const customTpl = CUSTOM?.template && TEMPLATES.some((t) => t.id === CUSTOM.template)
        ? CUSTOM.template
        : null;
    const tplId = customTpl || resolveTemplateId(params.get('tpl'));
    const themeOverride = CUSTOM?.theme || params.get('theme');
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    applyTheme(themeOverride || tpl.theme);

    if (params.get('clean') === '1') document.body.classList.add('clean');
    if (isGift) document.body.classList.add('gift');
    // 编辑页的预览不弹引导，免得盖住画面
    if (isEditPreview) document.body.classList.add('edit-preview');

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
    initShare();

    // 现在所有物体都在了，再把模板完整应用一次（特效开关、照片排版、文案、倒计时）
    applyTemplate(tplId, { themeOverride: themeOverride || null, silent: true });

    // 成品数据要压在模板之后：模板会用自己的示例文案覆盖一遍
    applyCustomData();

    // 关键：先让画面动起来再做别的。模型下载失败也不会黑屏。
    animate();
    hideLoader();

    // 编辑页会立刻把照片推过来，先别加载示例图，否则预览里会闪一下别人的照片
    if (!isEditPreview) {
        if (CUSTOM?.photos?.length) replacePhotos(CUSTOM.photos);
        else loadInitialPhotos();
    }

    initBridge();

    if (isDemoMode() || isEditPreview || params.get('nogesture') === '1') return;

    setStatus('正在加载手势模型…');
    initGestures().then((ok) => {
        if (ok) return;
        console.info('[tree] 手势不可用，可用鼠标拖拽旋转、滚轮缩放，T / S 切换形态');
    });
}

/** 把 js/custom-data.js 里的定制内容贴到场景上。 */
function applyCustomData() {
    if (!CUSTOM) return;

    if (CUSTOM.separator) CONFIG.content.separator = CUSTOM.separator;

    if (CUSTOM.title || CUSTOM.names || CUSTOM.confession) {
        renderContent({
            title: CUSTOM.title || undefined,
            names: Array.isArray(CUSTOM.names) && CUSTOM.names.length ? CUSTOM.names : undefined,
            confession: CUSTOM.confession,
        });
    }

    if (CUSTOM.music) {
        if (CUSTOM.music.preset) setMusicPreset(CUSTOM.music.preset);
        if (CUSTOM.music.volume !== undefined) setMusicVolume(CUSTOM.music.volume);
    }

    if (typeof CUSTOM.countdown === 'boolean') {
        setCountdown(CUSTOM.countdown, CUSTOM.countdownPos || 'left');
    }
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
