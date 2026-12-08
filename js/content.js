/**
 * 文案层：标题、两人姓名、告白文案。
 * 换模板时做一次淡入淡出，避免文字直接跳变。
 */
import { CONFIG } from './config.js';

let titleEl = null;
let namesEl = null;
let confessionEl = null;

export function initContent() {
    titleEl = document.getElementById('title');
    namesEl = document.getElementById('names');
    confessionEl = document.getElementById('confession');
}

/** 重新渲染当前文案（模板切换 / 编辑页改字都走这里）。 */
export function renderContent({ title, names, confession } = {}) {
    const copy = {
        title: title ?? CONFIG.content.title ?? '圣诞许愿树',
        names: names ?? CONFIG.content.names,
        confession: confession ?? CONFIG.content.confession,
    };

    if (copy.names) CONFIG.content.names = copy.names;
    if (copy.confession !== undefined) CONFIG.content.confession = copy.confession;
    CONFIG.content.title = copy.title;

    [titleEl, namesEl, confessionEl].forEach((el) => el?.classList.add('is-swapping'));

    requestAnimationFrame(() => {
        if (titleEl) titleEl.textContent = copy.title;

        if (namesEl) {
            namesEl.innerHTML = '';
            copy.names.forEach((name, i) => {
                if (i > 0) {
                    const sep = document.createElement('i');
                    sep.textContent = CONFIG.content.separator;
                    namesEl.appendChild(sep);
                }
                const span = document.createElement('span');
                span.textContent = name;
                namesEl.appendChild(span);
            });
        }

        if (confessionEl) confessionEl.textContent = copy.confession;

        setTimeout(() => {
            [titleEl, namesEl, confessionEl].forEach((el) => el?.classList.remove('is-swapping'));
        }, 30);
    });
}

/** 示例照片里没有文字时，把「情侣名」塞进分享文案里用（保留给后续导出使用）。 */
export function contentSnapshot() {
    return {
        title: CONFIG.content.title,
        names: [...CONFIG.content.names],
        confession: CONFIG.content.confession,
    };
}
