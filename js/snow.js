/**
 * 飘雪。挂在 scene 而非 mainGroup 上，所以树旋转时雪不会跟着转。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { scene, clock } from './scene.js';
import { createSnowflakeTexture } from './utils.js';
import { registerThemed } from './theme.js';

const AREA = { x: 100, y: 60, z: 60 };
const RESET_BELOW = -30;
const RESET_TO = 30;

let snowSystem = null;
/**
 * 每片雪花的下落速度与摆动幅度。
 * 原来这些值被塞进了名为 `userData` 的 BufferAttribute —— 着色器根本用不到，
 * 却每帧都占着显存。放在普通数组里就好。
 */
let fallSpeeds = null;
let swayAmounts = null;
/** 模板的「雪量」：1 = 满，0.5 = 稀疏。只影响可见数量与速度，不重建数组。 */
let intensity = 1;

export function createSnow() {
    const count = CONFIG.particles.snowCount;
    const positions = new Float32Array(count * 3);
    fallSpeeds = new Float32Array(count);
    swayAmounts = new Float32Array(count);

    for (let i = 0; i < count; i++) {
        positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
        positions[i * 3 + 1] = THREE.MathUtils.randFloatSpread(AREA.y);
        positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);

        fallSpeeds[i] = 6 + Math.random() * 12;   // 单位/秒
        swayAmounts[i] = 0.1 + Math.random() * 0.5;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = registerThemed(new THREE.PointsMaterial({
        color: 0xffffff,
        size: CONFIG.effects.snow.size,
        map: createSnowflakeTexture(),
        transparent: true,
        opacity: CONFIG.effects.snow.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
    }), 'snow');

    snowSystem = new THREE.Points(geometry, material);
    snowSystem.frustumCulled = false;
    scene.add(snowSystem);
}

/** 0.15 ~ 1.2，越大雪越密越慢（浪漫飘雪）。 */
export function setSnowIntensity(value = 1) {
    intensity = Math.max(0.1, Math.min(1.2, value));
    if (!snowSystem) return;

    const count = CONFIG.particles.snowCount;
    snowSystem.geometry.setDrawRange(0, Math.floor(count * Math.min(intensity, 1)));
    snowSystem.material.size = CONFIG.effects.snow.size * (0.85 + 0.5 * intensity);
    snowSystem.material.opacity = Math.min(1, 0.35 + 0.5 * intensity);
}

export function updateSnow(dt) {
    if (!snowSystem) return;

    const positions = snowSystem.geometry.attributes.position.array;
    const t = clock.elapsedTime;

    for (let i = 0; i < CONFIG.particles.snowCount; i++) {
        // 乘 dt：原实现每帧固定位移，144Hz 屏幕上雪会下得比 60Hz 快一倍多
        // intensity 越小雪飘得越慢，配合稀疏的雪量更像「浪漫飘雪」
        positions[i * 3 + 1] -= fallSpeeds[i] * dt * (0.55 + intensity * 0.55);
        positions[i * 3] += Math.sin(t * 2 + i) * swayAmounts[i] * dt * (0.6 + intensity * 0.6);

        if (positions[i * 3 + 1] < RESET_BELOW) {
            positions[i * 3] = THREE.MathUtils.randFloatSpread(AREA.x);
            positions[i * 3 + 1] = RESET_TO;
            positions[i * 3 + 2] = THREE.MathUtils.randFloatSpread(AREA.z);
        }
    }

    snowSystem.geometry.attributes.position.needsUpdate = true;
}
