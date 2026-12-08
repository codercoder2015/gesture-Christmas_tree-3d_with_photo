/**
 * 全局配置 · 主题 · 模板。
 *
 * 想改效果、换配色、加一套模板 —— 只改这一个文件就够了。
 * 结构一目了然：
 *   CONFIG     运行时参数（画质、相机、照片数量、特效开关、音乐、倒计时…）
 *   THEMES     4 套配色（金色 / 冰蓝 / 粉 / 梦幻紫），改色只改这里
 *   TEMPLATES  10 套模板，每套 = 配色 + 特效组合 + 排版 + 文案
 */

/* ============================================================
 * 1. 四套配色
 * 同一套色里 three 用 0xRRGGBB，css 用字符串，保持两边一致。
 * ============================================================ */
export const THEMES = {
    gold: {
        label: '香槟金',
        swatch: '#ffd966',
        three: {
            bg: 0x050d1a, fog: 0x050d1a,
            primary: 0xffd966,      // 装饰球 / 金框 / 星星
            secondary: 0x0a2418,    // 树身绿
            accent: 0xa01818,       // 点缀红
            star: 0xffdd88,
            dust: 0xffeebb,
            snow: 0xffffff,
            heart: 0xff8fa3,
            planetA: 0xffd966,
            planetB: 0xff8f6b,
            ring: 0xd8b25a,
        },
        bloom: 0.5,
        css: {
            accent: '#d4af37',
            accentSoft: 'rgba(212, 175, 55, 0.42)',
            text: '#fceea7',
            gradFrom: '#ffffff',
            gradTo: '#eebb66',
            shadow: 'rgba(252, 238, 167, 0.55)',
            panel: 'rgba(8, 14, 24, 0.55)',
        },
    },

    ice: {
        label: '冰蓝',
        swatch: '#9fe8ff',
        three: {
            bg: 0x02121f, fog: 0x02121f,
            primary: 0x9fe8ff,
            secondary: 0x0c2a44,
            accent: 0x4fa8ff,
            star: 0xd8f6ff,
            dust: 0xcdeaff,
            snow: 0xeafaff,
            heart: 0x9fd8ff,
            planetA: 0x9fe8ff,
            planetB: 0x6fa8ff,
            ring: 0x88d8f0,
        },
        bloom: 0.62,
        css: {
            accent: '#7fd8f7',
            accentSoft: 'rgba(127, 216, 247, 0.42)',
            text: '#e6fbff',
            gradFrom: '#ffffff',
            gradTo: '#8fd8f2',
            shadow: 'rgba(159, 232, 255, 0.55)',
            panel: 'rgba(6, 20, 32, 0.55)',
        },
    },

    pink: {
        label: '粉色',
        swatch: '#ffb3c9',
        three: {
            bg: 0x1b0712, fog: 0x1b0712,
            primary: 0xffb3c9,
            secondary: 0x4a1030,
            accent: 0xff4d79,
            star: 0xffd9e5,
            dust: 0xffd0dd,
            snow: 0xffeaf2,
            heart: 0xff7a9d,
            planetA: 0xffb3c9,
            planetB: 0xff8fb0,
            ring: 0xff9dba,
        },
        bloom: 0.58,
        css: {
            accent: '#ff9dba',
            accentSoft: 'rgba(255, 157, 186, 0.45)',
            text: '#ffe6ee',
            gradFrom: '#fff5f8',
            gradTo: '#ff9dba',
            shadow: 'rgba(255, 140, 180, 0.5)',
            panel: 'rgba(32, 8, 18, 0.55)',
        },
    },

    purple: {
        label: '梦幻紫',
        swatch: '#c9a6ff',
        three: {
            bg: 0x0a0618, fog: 0x0a0618,
            primary: 0xc9a6ff,
            secondary: 0x2a1250,
            accent: 0xff7be5,
            star: 0xe6d4ff,
            dust: 0xdcc8ff,
            snow: 0xf3eaff,
            heart: 0xd39bff,
            planetA: 0xc9a6ff,
            planetB: 0xff7be5,
            ring: 0xb892ff,
        },
        bloom: 0.72,
        css: {
            accent: '#b892ff',
            accentSoft: 'rgba(184, 146, 255, 0.45)',
            text: '#f0e4ff',
            gradFrom: '#ffffff',
            gradTo: '#b892ff',
            shadow: 'rgba(201, 166, 255, 0.55)',
            panel: 'rgba(12, 6, 26, 0.55)',
        },
    },
};

/* ============================================================
 * 2. 运行时配置
 * ============================================================ */
export const CONFIG = {
    // 当前生效的配色与模板，由 theme.js / template.js 写入
    activeTheme: 'gold',
    activeTemplate: 'classic-gold',

    colors: {
        // 启动时按主题填，修改请改上面 THEMES，不要直接改这里
        bg: 0x050d1a,
        fog: 0x050d1a,
        champagneGold: 0xffd966,
        deepGreen: 0x0a2418,
        accentRed: 0xa01818,
    },

    quality: {
        high:   { count: 1500, dustCount: 2000, snowCount: 1000, pixelRatio: 2 },
        medium: { count: 1000, dustCount: 1200, snowCount: 600,  pixelRatio: 1.5 },
        low:    { count: 700,  dustCount: 700,  snowCount: 400,  pixelRatio: 1 },
    },

    particles: {
        treeHeight: 24,
        treeRadius: 8,
    },

    render: {},

    camera: {
        // 56 而不是 50：给文案与倒计时留出下方空间，树顶也不会顶到标题
        z: 56,
        y: 1,
        composeOffset: -4.5,   // 有左侧模板栏时镜头左移，让树在画面里偏右一点
        minDistance: 15,
        maxDistance: 120,
    },

    photos: {
        maxCount: 9,             // 情侣 + 宠物合计上限
        coupleLimit: 6,          // 情侣合照上限
        petLimit: 3,             // 宠物照片上限
        loops: 3,                // 沿树身螺旋绕几圈
        radiusOffset: 3,         // 照片比树身外扩多少
        scale: 1.5,              // 每张照片的缩放（太小会看不见，成品感也弱）
        petScale: 1.1,           // 宠物照片稍小一点，挂在下半段
        placeholderCount: 5,
    },

    preload: {
        // 把照片放进 ./images/ 并写进 manifest 即可自动上树（见 images/manifest.example.json）
        manifest: './images/manifest.json',
        fallbackImages: [
            'https://images.unsplash.com/photo-1543589077-47d81606c1bf?q=80&w=600',
            'https://images.unsplash.com/photo-1576919228236-a097c32a5cd4?q=80&w=600',
            'https://images.unsplash.com/photo-1512389142860-9c449e58a543?q=80&w=600',
        ],
    },

    gestures: {
        fistExtensionRatio: 1.5,
        openExtensionRatio: 1.7,
        pinchRatio: 0.35,
        minHandSize: 0.02,
    },

    /* ---------- 文案 ---------- */
    content: {
        names: ['阿澈', '小鱼'],
        confession: '愿每个冬天，都有人替你捂手。',
        separator: '&',
    },

    /* ---------- 倒计时 ---------- */
    countdown: {
        month: 12,        // 每年 12 月
        day: 25,          // 25 日 0 点
        label: '距离圣诞',
        units: ['天', '时', '分', '秒'],
    },

    /* ---------- 惊喜照片弹窗 ---------- */
    surprise: {
        autoOpen: false,      // 由模板决定是否自动弹
        intervalSec: 26,      // 自动弹间隔
        caption: '为你准备的惊喜',
    },

    /* ---------- 背景音乐（纯 Web Audio 合成，无版权顾虑） ---------- */
    music: {
        volume: 0.32,
        tempo: 78,            // BPM
        // 五声音阶，随手一拨都不难听
        scale: [0, 2, 4, 7, 9, 12, 14, 16],
        root: 261.63,         // C4
        padChords: [[0, 4, 7], [-3, 2, 5], [-5, 0, 4], [-1, 4, 7]],

        // 编辑页默认选中的曲目；成品导出后也按这个播
        preset: 'bell',

        /**
         * 曲目表。全部是公版旋律（铃儿响叮当 1857 / 欢乐颂 1824 / 平安夜 1818）
         * 或者程序即时生成，没有任何录音素材，所以可以直接商用。
         * 加一首新曲子：复制一个条目，改 tempo 与 melody 即可。
         * melody 里的数字是「相对 root 的半音数」，null 表示空拍（休止）。
         */
        presets: {
            bell: {
                label: '轻柔铃音',
                tempo: 78,
                melody: [0, 4, 7, 9, 12, 9, 7, 4, 0, 4, 7, 11, 12, 11, 7, 4],
            },
            jingle: {
                label: '铃儿响叮当',
                tempo: 112,
                melody: [
                    4, 4, 4, null, 4, 4, 4, null,
                    4, 7, 0, 2, 4, null, null, null,
                    5, 5, 5, 5, 5, 4, 4, 4,
                    4, 2, 2, 4, 2, null, 7, null,
                ],
            },
            joy: {
                label: '欢乐颂',
                tempo: 96,
                melody: [
                    4, 4, 5, 7, 7, 5, 4, 2,
                    0, 0, 2, 4, 4, 2, 2, null,
                    4, 4, 5, 7, 7, 5, 4, 2,
                    0, 0, 2, 4, 2, null, 0, null,
                ],
            },
            night: {
                label: '平安夜',
                tempo: 62,
                melody: [
                    7, 9, 7, 4, null, null,
                    7, 9, 7, 4, null, null,
                    14, 14, 11, null, 9, 9, 7, null,
                ],
            },
        },
    },

    /* ---------- 特效 ---------- */
    effects: {
        hearts: {
            count: 70,
            size: 0.55,
            riseSpeed: 2.2,
            sway: 1.6,
            spread: 15,       // 漂浮半径
            bottom: -14,
            top: 22,
        },
        planets: {
            count: 4,
            radius: 17,
            speed: 0.18,      // 公转角速度（弧度/秒）
            size: 0.9,
        },
        fireworks: {
            interval: 1.8,    // 秒
            perBurst: 200,
            speed: 7.5,       // 初速别太大，否则一朵花散成满屏彩点
            gravity: 5,
            life: 1.3,
            size: 1.05,
            // 树高 24（顶点 y=12），烟花抬到树顶以上，才不会糊在树身中间变成一团光
            altitude: [13, 21],
        },
        snow: {
            size: 0.4,
            opacity: 0.8,
        },
    },

    /* ---------- 编辑页（editor.html） ---------- */
    editor: {
        previewQuality: 'medium',  // 预览强制画质档位：medium 足够看效果，又不至于让风扇狂转
        photoMaxEdge: 1000,        // 上传照片压到长边 1000px，成品包不会几 MB 起步
        photoQuality: 0.82,        // JPEG 质量
        exportName: '圣诞许愿树',   // 导出文件名的前缀
    },
};

/* ============================================================
 * 3. 十套模板
 * 每套模板 = 主题 + 特效组合 + 排版 + 文案 + 倒计时位置
 * ============================================================ */
export const TEMPLATES = [
    {
        id: 'classic-gold',
        no: 1,
        name: '经典鎏金',
        desc: '香槟金 × 午夜蓝，最耐看的圣诞经典',
        theme: 'gold',
        title: '圣诞许愿树',
        copy: { names: ['阿澈', '小鱼'], confession: '愿每个冬天，都有人替你捂手。' },
        effects: { snow: 1.0, hearts: false, planets: false, fireworks: false },
        layout: { photoLoops: 3, photoRadius: 3, bloom: 0.5, starScale: 1 },
        countdown: { show: true, position: 'left' },
        surprise: { autoOpen: false, interval: 26 },
    },
    {
        id: 'ice-starry',
        no: 2,
        name: '冰蓝星夜',
        desc: '冰蓝星球绕树公转，冷冽又干净',
        theme: 'ice',
        title: '星夜许愿树',
        copy: { names: ['林深', '初雪'], confession: '在所有人间烟火里，我最想见你。' },
        effects: { snow: 0.85, hearts: false, planets: true, fireworks: false },
        layout: { photoLoops: 4, photoRadius: 3.4, bloom: 0.62, starScale: 1.1 },
        countdown: { show: true, position: 'right' },
        surprise: { autoOpen: false, interval: 26 },
    },
    {
        id: 'pink-confession',
        no: 3,
        name: '粉色告白',
        desc: '满屏爱心升起，告白文案放最大',
        theme: 'pink',
        title: '喜欢你，是我今年许的愿',
        copy: { names: ['小满', '阿柚'], confession: '许愿的时候，满脑子都是你。' },
        effects: { snow: 0.55, hearts: true, planets: false, fireworks: false },
        layout: { photoLoops: 2, photoRadius: 3.2, bloom: 0.56, starScale: 0.95 },
        countdown: { show: false, position: 'right' },
        surprise: { autoOpen: false, interval: 26 },
    },
    {
        id: 'violet-dream',
        no: 4,
        name: '梦幻紫罗兰',
        desc: '星球 + 爱心同框，辉光拉满的梦境',
        theme: 'purple',
        title: '梦境圣诞',
        copy: { names: ['星野', '月亮'], confession: '把星星摘下来，放在你枕边。' },
        effects: { snow: 0.7, hearts: true, planets: true, fireworks: false },
        layout: { photoLoops: 4, photoRadius: 3.6, bloom: 0.78, starScale: 1.15 },
        countdown: { show: true, position: 'left' },
        surprise: { autoOpen: false, interval: 26 },
    },
    {
        id: 'fireworks-gala',
        no: 5,
        name: '烟花庆典',
        desc: '树上空持续绽放烟花，跨年氛围',
        theme: 'gold',
        title: '一起看烟花',
        copy: { names: ['陈屿', '苏甜'], confession: '今年跨年，还要一起看烟花。' },
        effects: { snow: 0.5, hearts: false, planets: false, fireworks: true },
        layout: { photoLoops: 3, photoRadius: 3.2, bloom: 0.68, starScale: 1.05 },
        countdown: { show: true, position: 'top-left' },
        surprise: { autoOpen: true, interval: 30 },
    },
    {
        id: 'pet-paradise',
        no: 6,
        name: '毛孩子专场',
        desc: '宠物照片挂在下半段，名字写毛孩子',
        theme: 'gold',
        title: '毛孩子的圣诞',
        copy: { names: ['豆包', '雪球'], confession: '家里有你，才叫圣诞。' },
        effects: { snow: 0.9, hearts: true, planets: false, fireworks: false },
        layout: { photoLoops: 2, photoRadius: 2.6, bloom: 0.52, starScale: 0.9 },
        countdown: { show: true, position: 'bottom-left' },
        surprise: { autoOpen: false, interval: 26 },
    },
    {
        id: 'minimal-snow',
        no: 7,
        name: '极简初雪',
        desc: '只留飘雪与树，文案最小、留白最多',
        theme: 'ice',
        title: '初雪',
        copy: { names: ['你', '我'], confession: '雪落下来的时候，我在想你。' },
        effects: { snow: 0.6, hearts: false, planets: false, fireworks: false },
        layout: { photoLoops: 1, photoRadius: 4.2, bloom: 0.42, starScale: 0.8 },
        countdown: { show: false, position: 'bottom-center' },
        surprise: { autoOpen: false, interval: 26 },
    },
    {
        id: 'galaxy-wish',
        no: 8,
        name: '星河许愿',
        desc: '星球公转 + 烟花，抬头就是银河',
        theme: 'purple',
        title: '把愿望交给星河',
        copy: { names: ['江野', '阿梨'], confession: '愿望写好了，交给圣诞树。' },
        effects: { snow: 0.65, hearts: false, planets: true, fireworks: true },
        layout: { photoLoops: 5, photoRadius: 3.4, bloom: 0.74, starScale: 1.2 },
        countdown: { show: true, position: 'right' },
        surprise: { autoOpen: false, interval: 26 },
    },
    {
        id: 'sweet-xmas',
        no: 9,
        name: '甜心圣诞',
        desc: '爱心 + 烟花 + 频繁惊喜弹窗，最热闹',
        theme: 'pink',
        title: '甜心圣诞夜',
        copy: { names: ['沈糖', '顾言'], confession: '甜一点，再甜一点，像你一样。' },
        effects: { snow: 0.75, hearts: true, planets: false, fireworks: true },
        layout: { photoLoops: 3, photoRadius: 3, bloom: 0.66, starScale: 1 },
        countdown: { show: true, position: 'left' },
        surprise: { autoOpen: true, interval: 22 },
    },
    {
        id: 'midnight-gold',
        no: 10,
        name: '鎏金午夜',
        desc: '午夜蓝打底，鎏金星球与烟花同台',
        theme: 'gold',
        title: '午夜十二点',
        copy: { names: ['周予', '温晚'], confession: '钟声和你，我都要。' },
        effects: { snow: 0.8, hearts: false, planets: true, fireworks: true },
        layout: { photoLoops: 5, photoRadius: 3.8, bloom: 0.72, starScale: 1.25 },
        countdown: { show: true, position: 'bottom-left' },
        surprise: { autoOpen: false, interval: 26 },
    },
];

/* ============================================================
 * 4. 运行时状态
 * ============================================================ */
export const STATE = {
    mode: 'TREE',                  // TREE | SCATTER | FOCUS
    focusTarget: null,
    hand: { detected: false, x: 0, y: 0 },
    rotation: { x: 0, y: 0 },
    userControllingCamera: false,
};

/**
 * 按设备能力挑一档画质，并把结果写回 CONFIG。
 * 想强制某一档：?quality=high|medium|low
 */
export function applyQuality() {
    const forced = new URLSearchParams(location.search).get('quality');
    const valid = forced !== null && Object.prototype.hasOwnProperty.call(CONFIG.quality, forced);
    const tier = valid ? forced : detectTier();

    const { count, dustCount, snowCount, pixelRatio } = CONFIG.quality[tier];
    Object.assign(CONFIG.particles, { count, dustCount, snowCount });
    Object.assign(CONFIG.render, { pixelRatio });
    CONFIG.activeQuality = tier;

    return tier;
}

function detectTier() {
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const cores = navigator.hardwareConcurrency || 4;
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 500;

    if (isTouch && (narrow || cores <= 4)) return 'low';
    if (isTouch || cores <= 4) return 'medium';
    return 'high';
}

/** 取当前模板对象（找不到就回落第一套）。 */
export function currentTemplate() {
    return TEMPLATES.find((t) => t.id === CONFIG.activeTemplate) || TEMPLATES[0];
}
