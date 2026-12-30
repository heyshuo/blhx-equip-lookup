import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve, extname, join } from "node:path";
import { readEquipmentData, syncEquipmentData } from "./lib/sync.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const dataFile = resolve(root, "data/equipment.json");
const publicDir = resolve(root, "public");
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || "127.0.0.1";
const syncInterval = Number(process.env.SYNC_INTERVAL_MS || 24 * 3600 * 1000);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

let cache = await readEquipmentData(dataFile);
let syncing = false;
let lastSyncError = "";

async function runSync() {
  if (syncing) return { ok: false, error: "同步正在进行中" };
  const age = cache?.updatedAt
    ? Date.now() - Date.parse(cache.updatedAt)
    : Infinity;
  if (age < syncInterval) return { ok: true, skipped: true };
  syncing = true;
  try {
    const summary = await syncEquipmentData(dataFile);
    if (summary.skipped) {
      console.log(
        `[sync] 源页面未变化，跳过完整同步（上次 ${summary.updatedAt}）`,
      );
      return { ok: true, ...summary };
    }
    cache = await readEquipmentData(dataFile);
    lastSyncError = "";
    console.log(
      `[sync] 完成 ${summary.updatedAt}，装备 ${summary.equipment}，兵装 ${summary.spWeapon}`,
    );
    return { ok: true, ...summary };
  } catch (err) {
    lastSyncError = err.message;
    console.warn(`[sync] 失败，继续使用缓存：${err.message}`);
    return { ok: false, error: err.message };
  } finally {
    syncing = false;
  }
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

async function serveStatic(req, res, pathname) {
  let file;
  if (pathname === "/" || pathname === "/index.html") {
    file = join(publicDir, "index.html");
  } else if (pathname.startsWith("/lib/")) {
    const name = pathname.slice("/lib/".length);
    if (!/^[a-z0-9._-]+\.mjs$/i.test(name)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    file = resolve(root, "lib", name);
  } else {
    const name = pathname.slice(1);
    if (!/^[a-z0-9._/-]+$/i.test(name) || name.includes("..")) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    file = resolve(publicDir, name);
    if (!file.startsWith(publicDir)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
  }

  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error("not a file");
    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type": MIME[extname(file)] || "application/octet-stream",
      "Content-Length": body.length,
      "Cache-Control": "no-cache",
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const p = url.pathname;

  if (p === "/api/data" && req.method === "GET") {
    if (!cache)
      return sendJson(res, 503, { error: "装备数据尚未就绪", lastSyncError });
    return sendJson(res, 200, cache);
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405);
    res.end("Method not allowed");
    return;
  }

  await serveStatic(req, res, p);
});

server.listen(port, host, () => {
  console.log(`碧蓝航线装备码查询已启动，监听 ${host}:${port}`);
  if (!cache) console.warn("未找到本地数据，正在尝试首次同步");
  runSync();
  setInterval(() => runSync(), syncInterval);
});
