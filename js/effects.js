/**
 * 三种可开关的粒子特效：爱心、星球、烟花。
 *
 * 全都只创建一次，模板切换时只改 visible / 定时器，不重建几何体 ——
 * 反复切模板不会积累显存，也不会掉帧。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { scene, clock } from './scene.js';
import { registerThemed, currentTheme } from './theme.js';
import { createSnowflakeTexture } from './utils.js';

const enabled = { hearts: false, planets: false, fireworks: false };

/* ============================================================
 * 爱心
 * ============================================================ */
let hearts = null;
let heartData = [];
const _dummy = new THREE.Object3D();

function createHeartGeometry() {
    const s = new THREE.Shape();
    s.moveTo(0, 0.5);
    s.bezierCurveTo(0, 0.86, -0.62, 0.98, -0.62, 0.52);
    s.bezierCurveTo(-0.62, 0.18, -0.24, -0.04, 0, -0.46);
    s.bezierCurveTo(0.24, -0.04, 0.62, 0.18, 0.62, 0.52);
    s.bezierCurveTo(0.62, 0.98, 0, 0.86, 0, 0.5);

    const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.24, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 16,
    });
    geo.center();
    return geo;
}

function createHearts() {
    const cfg = CONFIG.effects.hearts;
    const mat = registerThemed(
        new THREE.MeshStandardMaterial({
            color: 0xff8fa3, emissive: 0xff8fa3, emissiveIntensity: 0.45,
            metalness: 0.35, roughness: 0.35,
        }),
        'heart',
        'heart'
    );

    hearts = new THREE.InstancedMesh(createHeartGeometry(), mat, cfg.count);
    hearts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    hearts.frustumCulled = false;
    hearts.visible = false;
    scene.add(hearts);

    heartData = Array.from({ length: cfg.count }, () => ({
        x: THREE.MathUtils.randFloatSpread(cfg.spread),
        z: THREE.MathUtils.randFloatSpread(cfg.spread),
        y: THREE.MathUtils.randFloat(cfg.bottom, cfg.top),
        speed: cfg.riseSpeed * (0.55 + Math.random() * 0.9),
        amp: cfg.sway * (0.4 + Math.random()),
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.2,
        scale: cfg.size * (0.7 + Math.random() * 0.8),
    }));
}

function updateHearts(dt) {
    if (!hearts?.visible) return;
    const cfg = CONFIG.effects.hearts;
    const t = clock.elapsedTime;

    heartData.forEach((h, i) => {
        h.y += h.speed * dt;
        if (h.y > cfg.top) {
            h.y = cfg.bottom;
            h.x = THREE.MathUtils.randFloatSpread(cfg.spread);
            h.z = THREE.MathUtils.randFloatSpread(cfg.spread);
        }

        _dummy.position.set(
            h.x + Math.sin(t * 0.8 + h.phase) * h.amp,
            h.y,
            h.z + Math.cos(t * 0.6 + h.phase) * h.amp * 0.6
        );
        _dummy.rotation.set(0.2 * Math.sin(t + h.phase), t * h.spin, Math.PI);
        _dummy.scale.setScalar(h.scale);
        _dummy.updateMatrix();
        hearts.setMatrixAt(i, _dummy.matrix);
    });

    hearts.instanceMatrix.needsUpdate = true;
}

/* ============================================================
 * 星球
 * ============================================================ */
let planetRoot = null;
const planetPivots = [];

function makePlanet(index, cfg) {
    const isEven = index % 2 === 0;
    const size = cfg.size * (0.55 + Math.random() * 0.7);
    const radius = cfg.radius * (0.75 + index * 0.16);

    const pivot = new THREE.Group();
    pivot.rotation.z = THREE.MathUtils.randFloatSpread(0.6);
    pivot.rotation.x = THREE.MathUtils.randFloatSpread(0.35);
    pivot.rotation.y = Math.random() * Math.PI * 2;

    const mat = registerThemed(
        new THREE.MeshStandardMaterial({
            color: 0xffd966, emissive: 0xffd966, emissiveIntensity: 0.55,
            metalness: 0.5, roughness: 0.35,
        }),
        isEven ? 'planetA' : 'planetB',
        isEven ? 'planetA' : 'planetB'
    );

    const body = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 18), mat);
    body.position.x = radius;
    body.position.y = THREE.MathUtils.randFloatSpread(10);
    pivot.add(body);

    // 每两个行星里挑一个加光环，看起来更像土星
    if (index % 2 === 0) {
        const ringMat = registerThemed(
            new THREE.MeshBasicMaterial({
                color: 0xd8b25a, transparent: true, opacity: 0.5, side: THREE.DoubleSide,
            }),
            'ring'
        );
        const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 1.9, size * 0.11, 8, 48), ringMat);
        ring.rotation.x = Math.PI / 2.35;
        ring.position.x = radius;
        ring.position.y = body.position.y;
        pivot.add(ring);
    }

    pivot.userData.angularSpeed = cfg.speed * (0.6 + Math.random() * 0.9) * (Math.random() > 0.5 ? 1 : -1);
    planetRoot.add(pivot);
    planetPivots.push(pivot);
}

function createPlanets() {
    const cfg = CONFIG.effects.planets;
    planetRoot = new THREE.Group();
    planetRoot.visible = false;
    scene.add(planetRoot);
    for (let i = 0; i < cfg.count; i++) makePlanet(i, cfg);
}

function updatePlanets(dt) {
    if (!planetRoot?.visible) return;
    planetPivots.forEach((p) => {
        p.rotation.y += p.userData.angularSpeed * dt;
    });
}

/* ============================================================
 * 烟花
 * ============================================================ */
const BURST_SLOTS = 5;
const FLASH_LIFE = 0.5;
let fireworks = null;
let burstData = [];
let fireworkTimer = 0;

function createFlashTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,250,225,0.85)');
    g.addColorStop(0.6, 'rgba(255,235,180,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createFireworks() {
    const cfg = CONFIG.effects.fireworks;
    const total = BURST_SLOTS * cfg.perBurst;

    const positions = new Float32Array(total * 3).fill(9999);
    const colors = new Float32Array(total * 3);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: cfg.size,
        map: createSnowflakeTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
    });

    fireworks = new THREE.Points(geometry, material);
    fireworks.frustumCulled = false;
    fireworks.visible = false;
    scene.add(fireworks);

    const flashTex = createFlashTexture();
    burstData = Array.from({ length: BURST_SLOTS }, (_, b) => {
        // 每朵花配一个爆点闪光，不然「砰」的那一下没有存在感
        const flash = new THREE.Sprite(new THREE.SpriteMaterial({
            map: flashTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0,
        }));
        flash.visible = false;
        scene.add(flash);
        return {
            active: false,
            life: 0,
            maxLife: cfg.life,
            origin: new THREE.Vector3(),
            speeds: new Float32Array(cfg.perBurst * 3),
            color: new THREE.Color(),
            offset: b * cfg.perBurst,
            flash,
        };
    });
}

/** 在树上空放一朵烟花。 */
export function launchFirework(x, y, z) {
    if (!fireworks) return false;
    const cfg = CONFIG.effects.fireworks;
    const burst = burstData.find((b) => !b.active);
    if (!burst) return false;

    const theme = currentTheme().three;
    const palette = [theme.primary, theme.accent, theme.star, theme.planetB];
    burst.color.setHex(palette[Math.floor(Math.random() * palette.length)]);

    burst.active = true;
    burst.life = burst.maxLife = cfg.life;
    burst.origin.set(
        x ?? THREE.MathUtils.randFloatSpread(28),
        y ?? THREE.MathUtils.randFloat(cfg.altitude[0], cfg.altitude[1]),
        z ?? THREE.MathUtils.randFloatSpread(14)
    );

    burst.flash.position.copy(burst.origin);
    burst.flash.material.color.copy(burst.color);
    burst.flash.material.opacity = 0.95;
    burst.flash.scale.setScalar(3);
    burst.flash.visible = true;

    const posAttr = fireworks.geometry.attributes.position;
    const colAttr = fireworks.geometry.attributes.color;

    for (let i = 0; i < cfg.perBurst; i++) {
        // 球面均匀取方向
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const s = cfg.speed * (0.35 + Math.random() * 0.75);
        burst.speeds[i * 3] = Math.sin(phi) * Math.cos(theta) * s;
        burst.speeds[i * 3 + 1] = Math.cos(phi) * s;
        burst.speeds[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * s;

        // 关键：新烟花必须把粒子摆回爆点，否则它们会从缓冲区初始值（9999）处飞出去
        const idx = (burst.offset + i) * 3;
        posAttr.array[idx] = burst.origin.x;
        posAttr.array[idx + 1] = burst.origin.y;
        posAttr.array[idx + 2] = burst.origin.z;
        colAttr.array[idx] = burst.color.r;
        colAttr.array[idx + 1] = burst.color.g;
        colAttr.array[idx + 2] = burst.color.b;
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;

    return true;
}

function updateFireworks(dt) {
    if (!fireworks?.visible) return;
    const cfg = CONFIG.effects.fireworks;
    const pos = fireworks.geometry.attributes.position.array;
    const col = fireworks.geometry.attributes.color.array;

    fireworkTimer += dt;
    if (enabled.fireworks && fireworkTimer >= cfg.interval) {
        fireworkTimer = 0;
        launchFirework();
    }

    burstData.forEach((b) => {
        if (!b.active) return;

        // 闪光：前 0.38s 里迅速放大并淡出
        if (b.flash.visible) {
            const ft = 1 - b.life / b.maxLife;
            const k = Math.min(ft / FLASH_LIFE, 1);
            b.flash.scale.setScalar(2.5 + k * 9);
            b.flash.material.opacity = 0.9 * Math.pow(1 - k, 1.4);
            if (ft >= FLASH_LIFE) b.flash.visible = false;
        }

        b.life -= dt;
        const k = Math.max(b.life / b.maxLife, 0);

        for (let i = 0; i < cfg.perBurst; i++) {
            const idx = (b.offset + i) * 3;

            if (b.life <= 0) {
                pos[idx] = pos[idx + 1] = pos[idx + 2] = 9999;
                col[idx] = col[idx + 1] = col[idx + 2] = 0;
                continue;
            }

            b.speeds[i * 3 + 1] -= cfg.gravity * dt;

            pos[idx] += b.speeds[i * 3] * dt;
            pos[idx + 1] += b.speeds[i * 3 + 1] * dt;
            pos[idx + 2] += b.speeds[i * 3 + 2] * dt;

            // 加色混合下，把颜色乘向 0 就是自然淡出；开 0.8 次方让它亮得久一点
            const fade = Math.pow(k, 0.8) * 1.35;
            col[idx] = b.color.r * fade;
            col[idx + 1] = b.color.g * fade;
            col[idx + 2] = b.color.b * fade;
        }

        if (b.life <= 0) {
            b.active = false;
            b.flash.visible = false;
        }
    });

    fireworks.geometry.attributes.position.needsUpdate = true;
    fireworks.geometry.attributes.color.needsUpdate = true;
}

/* ============================================================
 * 对外接口
 * ============================================================ */
export function initEffects() {
    createHearts();
    createPlanets();
    createFireworks();
}

export function setEffectsEnabled(next) {
    Object.assign(enabled, next);
    if (hearts) hearts.visible = Boolean(enabled.hearts);
    if (planetRoot) planetRoot.visible = Boolean(enabled.planets);
    if (fireworks) {
        fireworks.visible = Boolean(enabled.fireworks);
        fireworkTimer = 0;
        // 一打开就先放一朵，模板刚切过来不会空等一个 interval
        if (enabled.fireworks) launchFirework();
        else burstData.forEach((b) => { b.active = false; b.flash.visible = false; });
    }
}

export function effectsEnabled() {
    return { ...enabled };
}

/** 调试用：查每朵烟花的状态与首点坐标。 */
export function debugFireworks() {
    if (!fireworks) return null;
    const arr = fireworks.geometry.attributes.position.array;
    return burstData.map((b) => ({
        active: b.active,
        life: +b.life.toFixed(2),
        origin: b.origin.toArray().map((n) => +n.toFixed(1)),
        first: [arr[b.offset * 3], arr[b.offset * 3 + 1], arr[b.offset * 3 + 2]].map((n) => +n.toFixed(1)),
    }));
}

export function updateEffects(dt) {
    updateHearts(dt);
    updatePlanets(dt);
    updateFireworks(dt);
}
