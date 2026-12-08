/**
 * 背景音乐：用 Web Audio 现场合成铃声音阶 + 长音铺底。
 *
 * 为什么不用 mp3：成品要能商用，随便塞一首歌就有版权风险；现场合成既没有版权问题，
 * 也不需要额外的音频文件，还能跟着模板换速度/音高。
 * 曲目表在 config.js 的 CONFIG.music.presets，都是公版旋律（铃儿响叮当 / 欢乐颂 / 平安夜）
 * 或即时生成的随机音阶，编辑页可以一套套试听。
 *
 * 浏览器要求音频必须由用户手势触发，所以第一次要用户点一下「音乐」。
 */
import { CONFIG } from './config.js';

let ctx = null;
let master = null;
let padGain = null;
let padOscs = [];
let timer = null;
let nextNoteTime = 0;
let step = 0;
let playing = false;

/** 取当前曲目对象；配错 key 就回落第一首。 */
export function currentPreset() {
    const presets = CONFIG.music.presets;
    const key = presets[CONFIG.music.preset] ? CONFIG.music.preset : Object.keys(presets)[0];
    return presets[key];
}

export function currentPresetKey() {
    return CONFIG.music.preset;
}

/** 切换曲目；正在播的话立刻从曲头重来，试听时不会串味。 */
export function setMusicPreset(key) {
    if (!CONFIG.music.presets[key]) return false;
    CONFIG.music.preset = key;
    if (playing) {
        step = 0;
        nextNoteTime = ctx.currentTime + 0.06;
        setChord(0);
    }
    return true;
}

export function setMusicVolume(volume) {
    const v = Math.max(0, Math.min(1, Number(volume) || 0));
    CONFIG.music.volume = v;
    if (master && ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(v, ctx.currentTime, 0.15);
    }
    return v;
}

function semitoneToFreq(n, root = CONFIG.music.root) {
    return root * Math.pow(2, n / 12);
}

function ensureContext() {
    if (ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctx();

    master = ctx.createGain();
    master.gain.value = 0;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    lp.Q.value = 0.4;

    master.connect(lp);
    lp.connect(ctx.destination);

    // 三个正弦叠成柔和的长音和弦
    padGain = ctx.createGain();
    padGain.gain.value = 0.09;
    padGain.connect(master);

    const chord = CONFIG.music.padChords[0];
    for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = semitoneToFreq(chord[i]);
        osc.connect(padGain);
        osc.start();
        padOscs.push(osc);
    }
}

/** 一段带泛音的铃声。 */
function playBell(time, semitone, level = 0.22, root = CONFIG.music.root) {
    const osc = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    shimmer.type = 'sine';
    osc.frequency.value = semitoneToFreq(semitone, root);
    shimmer.frequency.value = semitoneToFreq(semitone + 12, root) * 1.002;

    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.3;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(level, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.7);

    osc.connect(gain);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(gain);
    gain.connect(master);

    osc.start(time);
    shimmer.start(time);
    osc.stop(time + 1.8);
    shimmer.stop(time + 1.8);
}

function setChord(index) {
    const chord = CONFIG.music.padChords[index % CONFIG.music.padChords.length];
    padOscs.forEach((osc, i) => {
        const target = semitoneToFreq(chord[i]);
        osc.frequency.cancelScheduledValues(ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(target, ctx.currentTime + 1.6);
    });
}

function scheduler() {
    const preset = currentPreset();
    const melody = preset.melody?.length ? preset.melody : [0];
    const root = preset.root || CONFIG.music.root;
    const beat = 60 / (preset.tempo || CONFIG.music.tempo);
    const stepDur = beat / 2;

    while (nextNoteTime < ctx.currentTime + 0.7) {
        // 每 8 个八分音符换一次和弦，正好压住一小节
        if (step % 8 === 0) setChord(Math.floor(step / 8));

        const semitone = melody[step % melody.length];
        if (semitone !== null && semitone !== undefined) {
            // 每两轮把旋律抬高一个八度，避免一直重复
            const lift = Math.floor(step / (melody.length * 2)) % 2 === 0 ? 0 : 12;
            playBell(nextNoteTime, semitone + lift, step % 4 === 0 ? 0.24 : 0.15, root);
        }

        nextNoteTime += stepDur;
        step++;
    }
}

export function isMusicPlaying() {
    return playing;
}

export async function startMusic() {
    ensureContext();
    if (ctx.state === 'suspended') await ctx.resume();

    playing = true;
    step = 0;
    nextNoteTime = ctx.currentTime + 0.1;
    setChord(0);

    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(CONFIG.music.volume, ctx.currentTime + 1.2);

    if (timer) clearInterval(timer);
    timer = setInterval(scheduler, 220);
    scheduler();
}

export function stopMusic() {
    if (!ctx) return;
    playing = false;
    if (timer) clearInterval(timer);
    timer = null;

    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
}

export async function toggleMusic() {
    if (playing) {
        stopMusic();
        return false;
    }
    await startMusic();
    return true;
}
