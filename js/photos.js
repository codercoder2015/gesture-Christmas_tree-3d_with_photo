/**
 * 照片：情侣合照 + 宠物照片，做成金框拍立得，沿树身排布。
 *
 * 两种照片的差别：
 *   情侣合照 —— 沿树身螺旋分布，占满整棵树；
 *   宠物照片 —— 稍小一点，聚在树的下半段，像挂在树下的小相框。
 * 合计上限 9 张（CONFIG.photos.maxCount），单独上限 6 / 3。
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { mainGroup } from './scene.js';
import { Particle, particleSystem } from './particle.js';
import { createPlaceholderTexture } from './utils.js';
import { registerThemed } from './theme.js';

/** 黄金角：保证任意张数都不会全叠在一条竖线上。 */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const photoMeshGroup = new THREE.Group();
const textureLoader = new THREE.TextureLoader();

// 框体几何/材质共享，每张照片只新建一个平面
const FRAME_GEO = new THREE.BoxGeometry(1.4, 1.4, 0.05);
// 相框用金属材质没问题，但不能太「镜面」：roughness 0.1 时点光源会在框上打出一小块
// 极亮的高光，Bloom 会把它放大成一团白，看起来像照片爆了。0.4 左右的高光更散、更像金属。
const FRAME_MAT = registerThemed(
    new THREE.MeshStandardMaterial({
        color: CONFIG.colors.champagneGold,
        metalness: 0.72,
        roughness: 0.4,
    }),
    'primary'
);
const PET_FRAME_MAT = registerThemed(
    new THREE.MeshStandardMaterial({
        color: CONFIG.colors.champagneGold,
        metalness: 0.68,
        roughness: 0.46,
    }),
    'accent'
);

let layoutQueued = false;
/** @type {{url:string, image:HTMLImageElement}[]} 供「惊喜弹窗」随机取图 */
const loadedImages = [];

export function initPhotos() {
    mainGroup.add(photoMeshGroup);
}

export function photoCount() {
    return photoMeshGroup.children.length;
}

export function photoStats() {
    let couple = 0;
    let pet = 0;
    particleSystem.forEach((p) => {
        if (p.type !== 'PHOTO') return;
        if (p.kind === 'pet') pet++;
        else couple++;
    });
    return { total: photoCount(), couple, pet };
}

/* ============================================================
 * 启动加载
 * ============================================================ */
export async function loadInitialPhotos() {
    const local = await readManifest();

    if (local.length) {
        await Promise.all(local.map((name) => loadPhoto(`./images/${name}`, 'preset')));
    } else {
        await Promise.all(CONFIG.preload.fallbackImages.map((url) => loadPhoto(url, 'preset')));
    }

    if (photoCount() === 0) {
        console.info('[tree] 未加载到任何照片，已挂上占位图。把照片放进 ./images/ 并列进 manifest.json 即可替换。');
        for (let i = 0; i < CONFIG.photos.placeholderCount; i++) {
            addPhotoToScene(createPlaceholderTexture(i), 'preset');
        }
    }
}

async function readManifest() {
    try {
        const res = await fetch(CONFIG.preload.manifest, { cache: 'no-cache' });
        if (!res.ok) return [];
        const list = await res.json();
        return Array.isArray(list) ? list.filter((n) => typeof n === 'string') : [];
    } catch {
        return [];
    }
}

/** 加载一张图；无论成功失败都 resolve。 */
function loadPhoto(url, kind) {
    return new Promise((resolve) => {
        textureLoader.load(
            url,
            (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                addPhotoToScene(texture, kind, url, texture.image);
                resolve(true);
            },
            undefined,
            () => {
                console.warn(`[tree] 照片加载失败：${url}`);
                resolve(false);
            }
        );
    });
}

/* ============================================================
 * 上树
 * ============================================================ */
export function addPhotoToScene(texture, kind = 'couple', label = '', image = null) {
    if (photoCount() >= CONFIG.photos.maxCount) {
        texture.dispose();
        return false;
    }

    // 按原图比例缩放，长边固定 1.2，避免照片被拉变形
    let width = 1.2;
    let height = 1.2;
    if (texture.image) {
        const aspect = texture.image.width / texture.image.height;
        if (aspect > 1) height = width / aspect;
        else width = height * aspect;
    }

    const isPet = kind === 'pet';
    const frame = new THREE.Mesh(FRAME_GEO, isPet ? PET_FRAME_MAT : FRAME_MAT);
    frame.scale.set(width / 1.2, height / 1.2, 1);

    const photo = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({
            map: texture,
            side: THREE.DoubleSide,
            // 照片不参与「发光」：默认满亮度时，照片里的高光会被 Bloom 抓去，
            // 在相框外面糊出一大团光晕。压到 0.6（低于 Bloom 的 0.65 阈值）后
            // 高光不再被当成灯，相框边上的光晕也就没了。
            color: 0x9a9a9a,
        })
    );
    photo.position.z = 0.04;

    const group = new THREE.Group();
    group.add(frame, photo);
    group.scale.setScalar(isPet ? CONFIG.photos.petScale : CONFIG.photos.scale);

    photoMeshGroup.add(group);

    const p = new Particle(group, 'PHOTO');
    p.kind = kind;
    particleSystem.push(p);

    if (image) loadedImages.push({ url: label, image });

    queueLayout();
    return true;
}

/** 沿树的锥面把照片排成螺旋。合并到微任务里跑，避免一次上传 9 张时重排 9 次。 */
function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    queueMicrotask(() => {
        layoutQueued = false;
        updatePhotoLayout();
    });
}

export function updatePhotoLayout() {
    const photos = particleSystem.filter((p) => p.type === 'PHOTO');
    if (!photos.length) return;

    const couple = photos.filter((p) => p.kind !== 'pet');
    const pets = photos.filter((p) => p.kind === 'pet');

    const fullH = CONFIG.particles.treeHeight;
    // 情侣合照走「上半段到中段」，宠物照片聚在树脚下
    const spanH = fullH * 0.8;
    const stepY = couple.length ? spanH / couple.length : 0;

    couple.forEach((p, i) => {
        const y = fullH / 2 - stepY * (i + 0.5);
        const normalizedH = (y + fullH / 2) / fullH;

        const r = Math.max(CONFIG.particles.treeRadius * (1.0 - normalizedH), 1.0) + CONFIG.photos.radiusOffset;
        const angle = normalizedH * Math.PI * 2 * CONFIG.photos.loops + i * GOLDEN_ANGLE;

        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    });

    const petSpan = fullH * 0.16;
    pets.forEach((p, i) => {
        const y = -fullH / 2 + petSpan * (i + 0.5) + 0.6;
        const angle = i * GOLDEN_ANGLE * 1.7 + 0.7;
        const r = CONFIG.particles.treeRadius * 0.92 + CONFIG.photos.radiusOffset + 0.8;

        p.posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    });
}

/* ============================================================
 * 上传
 * ============================================================ */

/** 页面上传（情侣合照 / 宠物照片）。 */
export function handleImageUpload(event) {
    const kind = event.target.dataset.kind === 'pet' ? 'pet' : 'couple';
    const files = Array.from(event.target.files || []).filter((f) => f.type.startsWith('image/'));

    // 必须在任何早退之前清空：否则再选同一个文件夹时 change 根本不会触发
    event.target.value = '';

    if (!files.length) return { added: 0, message: '' };

    const stats = photoStats();
    const limit = kind === 'pet' ? CONFIG.photos.petLimit : CONFIG.photos.coupleLimit;
    const kindUsed = kind === 'pet' ? stats.pet : stats.couple;
    const roomByKind = limit - kindUsed;
    const roomByTotal = CONFIG.photos.maxCount - stats.total;
    const room = Math.min(roomByKind, roomByTotal);

    if (room <= 0) {
        return {
            added: 0,
            message: roomByTotal <= 0
                ? `最多 ${CONFIG.photos.maxCount} 张照片，已经满了`
                : `${kind === 'pet' ? '宠物照片' : '情侣合照'}最多 ${limit} 张`,
        };
    }

    // 第一次上传自己的照片时，把示例图撤掉 —— 成品里不该混着别人的照片
    if (stats.couple + stats.pet === 0) clearPresetPhotos();

    let added = 0;
    files.slice(0, room).forEach((file) => {
        const url = URL.createObjectURL(file);
        textureLoader.load(
            url,
            (texture) => {
                texture.colorSpace = THREE.SRGBColorSpace;
                const img = texture.image;
                addPhotoToScene(texture, kind, url, img);
                // 惊喜弹窗直接画 texture.image，不依赖 object URL，所以可以放心释放
                URL.revokeObjectURL(url);
            },
            undefined,
            () => {
                console.warn(`[tree] 无法读取 ${file.name}`);
                URL.revokeObjectURL(url);
            }
        );
        added++;
    });

    const dropped = files.length - added;
    return {
        added,
        message: dropped > 0
            ? `已添加 ${added} 张，超出的 ${dropped} 张未加入（上限 ${limit} 张）`
            : '',
    };
}

function clearPresetPhotos() {
    const keep = [];
    particleSystem.forEach((p) => {
        if (p.type === 'PHOTO' && p.kind === 'preset') {
            photoMeshGroup.remove(p.mesh);
            // 只释放这张照片自己的贴图与平面材质；金色边框是共享材质，不能 dispose
            p.mesh.children?.forEach((child) => {
                if (child.material === FRAME_MAT || child.material === PET_FRAME_MAT) return;
                child.material?.map?.dispose();
                child.material?.dispose();
            });
        } else {
            keep.push(p);
        }
    });
    particleSystem.length = 0;
    keep.forEach((p) => particleSystem.push(p));
}

/** 给「惊喜弹窗」随机取一张图（优先用户自己的照片）。 */
export function randomPhotoImage() {
    const own = loadedImages.filter((item) => item.url && !item.url.includes('unsplash'));
    const pool = own.length ? own : loadedImages;
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
}

/* ============================================================
 * 编辑页用：整组替换 / 单张补充
 * 编辑页自己管理照片列表（含删除、分类），改动后一次性把完整列表发过来，
 * 这里直接重建一遍 —— 9 张上限，重建成本可以忽略，逻辑也简单。
 * ============================================================ */

/** 释放一张照片：贴图与平面材质是独立的，金色边框是共享材质不能 dispose。 */
function disposePhotoParticle(p) {
    photoMeshGroup.remove(p.mesh);
    p.mesh.children?.forEach((child) => {
        if (child.material === FRAME_MAT || child.material === PET_FRAME_MAT) return;
        child.material?.map?.dispose();
        child.material?.dispose();
    });
}

/** 清空所有照片（含内置示例图），并重置惊喜弹窗的取图池。 */
export function clearAllPhotos() {
    const keep = [];
    particleSystem.forEach((p) => {
        if (p.type === 'PHOTO') disposePhotoParticle(p);
        else keep.push(p);
    });
    particleSystem.length = 0;
    keep.forEach((p) => particleSystem.push(p));
    loadedImages.length = 0;
}

/** 按给定 URL 加一张（data URL 也可以）。 */
export function addPhotoFromUrl(url, kind = 'couple') {
    return loadPhoto(url, kind === 'pet' ? 'pet' : 'couple');
}

/**
 * 整组替换。
 * @param {{url:string, kind?:'couple'|'pet'}[]} list
 * @returns {Promise<number>} 最终上树张数
 */
export async function replacePhotos(list = []) {
    clearAllPhotos();
    const items = list.filter((it) => it && it.url).slice(0, CONFIG.photos.maxCount);
    await Promise.all(items.map((it) => addPhotoFromUrl(it.url, it.kind)));
    updatePhotoLayout();
    return photoCount();
}

export { photoMeshGroup };
