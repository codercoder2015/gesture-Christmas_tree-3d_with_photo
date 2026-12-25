/**
 * 零依赖静态服务器。
 *
 * 为什么不直接双击 index.html：本项目用了 ES Module + importmap，
 * file:// 协议下浏览器会以 CORS 为由拦掉所有 js 模块导入，页面只剩黑屏。
 * 必须通过 http:// 打开。
 *
 * 用法：
 *   node server.mjs          # 默认 http://localhost:8000
 *   node server.mjs 8080     # 换端口
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2]) || Number(process.env.PORT) || 8000;

/**
 * 本机在局域网里的 IPv4 地址，供同 wifi 的访客访问。
 * 一台机器常有好几张网卡（VPN / 虚拟机 / WSL），靠网段猜哪张才是真实内网：
 * 192.168 > 10 > 172.16-31 > 其他 > 169.254（链路本地，基本没用）。
 */
function lanAddresses() {
    const ips = [];
    for (const nets of Object.values(os.networkInterfaces())) {
        for (const net of nets || []) {
            if (net.family !== 'IPv4' || net.internal) continue;
            ips.push(net.address);
        }
    }
    const score = (ip) => {
        if (ip.startsWith('192.168.')) return 0;
        if (ip.startsWith('10.')) return 1;
        if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
        if (ip.startsWith('169.254.')) return 4;
        return 3;
    };
    return ips.sort((a, b) => score(a) - score(b));
}

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.task': 'application/octet-stream',
};

const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    // 给前端查本机局域网 IP，用于生成分享二维码
    if (urlPath === '/__lan') {
        res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ port: PORT, addresses: lanAddresses() }));
        return;
    }

    let filePath = path.join(ROOT, urlPath);

    // 防目录穿越：拼出来的路径必须仍在项目目录内
    if (!filePath.startsWith(ROOT)) {
        res.writeHead(403).end('Forbidden');
        return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 Not Found');
            return;
        }
        res.writeHead(200, {
            'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
            // manifest 改完刷新就能生效，省得纠结浏览器缓存
            'Cache-Control': 'no-cache',
        });
        res.end(data);
    });
});

server.on('error', (err) => {
    // 端口被占：多半是上一次的服务还在后台跑，给个人话版本的解决办法
    if (err.code === 'EADDRINUSE') {
        console.error('');
        console.error(`✗ 端口 ${PORT} 已被占用，服务没有启动。`);
        console.error('');
        console.error('  可能是上一次启动的服务还挂在后台。三个办法，选一个：');
        console.error('');
        console.error(`  1. 换端口启动：  node server.mjs ${PORT + 1}`);
        console.error('     （地址变成 http://localhost:' + (PORT + 1) + '）');
        console.error('');
        console.error('  2. 回到原来那个终端窗口，按 Ctrl+C 停掉旧服务');
        console.error('');
        console.error('  3. 直接结束占用端口的进程（PowerShell）：');
        console.error(`       Get-NetTCPConnection -LocalPort ${PORT} -State Listen | Select -Expand OwningProcess`);
        console.error('       Stop-Process -Id <上一步输出的数字> -Force');
        console.error('');
        console.error('     或者用 Git Bash / CMD：');
        console.error(`       netstat -ano | findstr :${PORT}`);
        console.error('       taskkill /PID <上面最后一列的数字> /F');
        console.error('');
        process.exit(1);
    }
    throw err;
});

server.listen(PORT, () => {
    console.log('');
    console.log(`  圣诞许愿树已启动 →  http://localhost:${PORT}`);
    const lan = lanAddresses();
    if (lan.length) {
        console.log(`  同一 wifi 扫码/访问   http://${lan[0]}:${PORT}`);
        for (const ip of lan.slice(1)) {
            console.log(`  其他网卡   http://${ip}:${PORT}`);
        }
    }
    console.log('  停止服务：在这个窗口按 Ctrl+C');
    console.log('');
});

// Ctrl+C / 关闭窗口时干净地释放端口，避免变成"僵尸服务"占着端口
for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => {
        console.log(`\n  服务已停止，端口 ${PORT} 已释放。\n`);
        server.close(() => process.exit(0));
        // 有 keep-alive 长连接时不陪它耗着，500ms 后强制退出
        setTimeout(() => process.exit(0), 500).unref();
    });
}
