/**
 * 零依赖 ZIP 打包（只做「存储」不压缩）。
 *
 * 编辑页导出成品时要把整站文件 + 定制数据 + 照片打成一个 zip，
 * 引一个压缩库进来（JSZip 约 100KB）只为了打个包不划算 —— 照片本来就是 JPEG，
 * 再压也压不下去，直接按存储方式写进 zip 就够了，浏览器原生就能解。
 */

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[i] = c >>> 0;
    }
    return table;
})();

function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
        c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
}

const encoder = new TextEncoder();

function toBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (typeof data === 'string') return encoder.encode(data);
    throw new TypeError('ZIP 条目只接受字符串、Uint8Array 或 ArrayBuffer');
}

/** JS Date → DOS 时间/日期（zip 用的老格式，秒只有 2 秒精度）。 */
function dosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    return {
        time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
        date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    };
}

/**
 * @param {{name:string, data:string|Uint8Array|ArrayBuffer}[]} entries
 * @returns {Blob}
 */
export function createZip(entries) {
    const { time, date } = dosDateTime();
    const files = entries.map((entry) => {
        const nameBytes = encoder.encode(entry.name);
        const bytes = toBytes(entry.data);
        return { nameBytes, bytes, crc: crc32(bytes) };
    });

    const LOCAL_HEADER = 30;
    const CENTRAL_HEADER = 46;
    const EOCD = 22;

    let localSize = 0;
    let centralSize = 0;
    files.forEach((f) => {
        localSize += LOCAL_HEADER + f.nameBytes.length + f.bytes.length;
        centralSize += CENTRAL_HEADER + f.nameBytes.length;
    });

    const buffer = new ArrayBuffer(localSize + centralSize + EOCD);
    const view = new DataView(buffer);
    const out = new Uint8Array(buffer);

    let offset = 0;
    const offsets = [];

    files.forEach((f) => {
        offsets.push(offset);

        view.setUint32(offset, 0x04034b50, true);          // 本地文件头
        view.setUint16(offset + 4, 20, true);             // 解压所需版本
        view.setUint16(offset + 6, 0x0800, true);         // 通用标志：文件名 UTF-8
        view.setUint16(offset + 8, 0, true);              // 压缩方式：存储
        view.setUint16(offset + 10, time, true);
        view.setUint16(offset + 12, date, true);
        view.setUint32(offset + 14, f.crc, true);
        view.setUint32(offset + 18, f.bytes.length, true);
        view.setUint32(offset + 22, f.bytes.length, true);
        view.setUint16(offset + 26, f.nameBytes.length, true);
        view.setUint16(offset + 28, 0, true);             // 扩展字段长度
        offset += LOCAL_HEADER;

        out.set(f.nameBytes, offset);
        offset += f.nameBytes.length;
        out.set(f.bytes, offset);
        offset += f.bytes.length;
    });

    const centralStart = offset;

    files.forEach((f, i) => {
        view.setUint32(offset, 0x02014b50, true);         // 中央目录头
        view.setUint16(offset + 4, 20, true);             // 创建版本
        view.setUint16(offset + 6, 20, true);             // 解压所需版本
        view.setUint16(offset + 8, 0x0800, true);
        view.setUint16(offset + 10, 0, true);
        view.setUint16(offset + 12, time, true);
        view.setUint16(offset + 14, date, true);
        view.setUint32(offset + 16, f.crc, true);
        view.setUint32(offset + 20, f.bytes.length, true);
        view.setUint32(offset + 24, f.bytes.length, true);
        view.setUint16(offset + 28, f.nameBytes.length, true);
        view.setUint16(offset + 30, 0, true);             // 扩展字段
        view.setUint16(offset + 32, 0, true);             // 注释
        view.setUint16(offset + 34, 0, true);             // 起始磁盘
        view.setUint16(offset + 36, 0, true);             // 内部属性
        view.setUint32(offset + 38, 0, true);             // 外部属性
        view.setUint32(offset + 42, offsets[i], true);    // 本地头偏移
        offset += CENTRAL_HEADER;

        out.set(f.nameBytes, offset);
        offset += f.nameBytes.length;
    });

    view.setUint32(offset, 0x06054b50, true);              // 中央目录结束
    view.setUint16(offset + 4, 0, true);
    view.setUint16(offset + 6, 0, true);
    view.setUint16(offset + 8, files.length, true);
    view.setUint16(offset + 10, files.length, true);
    view.setUint32(offset + 12, offset - centralStart, true);
    view.setUint32(offset + 16, centralStart, true);
    view.setUint16(offset + 20, 0, true);

    return new Blob([buffer], { type: 'application/zip' });
}

/** base64 / dataURL → 字节。 */
export function dataUrlToBytes(dataUrl) {
    const base64 = String(dataUrl).replace(/^data:[^;]+;base64,/, '');
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}
