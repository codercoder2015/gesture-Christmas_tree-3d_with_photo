/**
 * 成品配置占位文件。
 *
 * 编辑页「导出成品」时会用真实的定制数据覆盖这个文件（模板、配色、标题、姓名、
 * 告白、照片、音乐）。原项目里它保持 null —— 所以直接打开 index.html 完全不受影响，
 * 走的还是 URL 参数那一套。
 *
 * 导出的成品长这样：
 *   export default {
 *       template: 'pink-confession',
 *       theme: 'pink',
 *       title: '圣诞许愿树',
 *       names: ['阿澈', '小鱼'],
 *       confession: '愿每个冬天，都有人替你捂手。',
 *       music: { preset: 'jingle', volume: 0.32 },
 *       photos: [{ url: 'images/photo-1.jpg', kind: 'couple' }],
 *       gift: true,
 *   };
 */
export default null;
