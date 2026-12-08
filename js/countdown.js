/**
 * 圣诞倒计时：始终倒数到「下一个」12 月 25 日 0 点。
 * 12 月 26 日打开也不会变成负数，而是自动指向明年。
 */
import { CONFIG } from './config.js';

let root = null;
let nums = [];
let timer = null;

function nextChristmas() {
    const now = new Date();
    const { month, day } = CONFIG.countdown;
    let target = new Date(now.getFullYear(), month - 1, day, 0, 0, 0, 0);
    if (target.getTime() <= now.getTime()) {
        target = new Date(now.getFullYear() + 1, month - 1, day, 0, 0, 0, 0);
    }
    return target;
}

export function initCountdown() {
    root = document.getElementById('countdown');
    if (!root) return;

    nums = Array.from(root.querySelectorAll('.cd-item b'));
    root.querySelector('.cd-label').textContent = CONFIG.countdown.label;

    tick();
    timer = setInterval(tick, 1000);
}

function tick() {
    if (!root) return;

    const diff = Math.max(0, nextChristmas().getTime() - Date.now());
    const totalSec = Math.floor(diff / 1000);

    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;

    const values = [days, hours, minutes, seconds];
    nums.forEach((el, i) => {
        const text = String(values[i] ?? 0).padStart(2, '0');
        if (el.textContent !== text) el.textContent = text;
    });
}

export function setCountdown(show, position = 'left') {
    if (!root) root = document.getElementById('countdown');
    if (!root) return;
    root.hidden = !show;
    root.dataset.pos = position;
}

export function stopCountdown() {
    if (timer) clearInterval(timer);
    timer = null;
}
