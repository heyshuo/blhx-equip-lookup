import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export const SOURCE_URL =
  "https://wiki.biligame.com/blhx/api.php?action=parse&page=%E8%88%B0%E9%98%9F%E6%A8%A1%E6%8B%9F%E5%99%A8&prop=text&format=json";

export const PAGE_URL =
  "https://wiki.biligame.com/blhx/%E8%88%B0%E9%98%9F%E6%A8%A1%E6%8B%9F%E5%99%A8";

export const REVISION_PAGES = [
  "舰队模拟器",
  "模块:装备数据",
  "模块:舰队模拟器",
];
export const FULL_REFRESH_MS = 7 * 24 * 3600 * 1000;

const REVISION_URL = `https://wiki.biligame.com/blhx/api.php?${new URLSearchParams(
  {
    action: "query",
    prop: "revisions",
    rvprop: "ids|timestamp",
    format: "json",
    titles: REVISION_PAGES.join("|"),
  },
)}`;

const HEADERS = {
  "User-Agent": "blhx-equip-lookup/1.0 (+https://wiki.biligame.com/blhx)",
};

function extractObject(html, divId) {
  const startTag = `<div id="${divId}">`;
  const start = html.indexOf(startTag);
  if (start === -1) throw new Error(`未找到数据块 ${divId}`);
  const from = start + startTag.length;
  const end = html.indexOf("</div>", from);
  if (end === -1) throw new Error(`数据块 ${divId} 未闭合`);
  const text = html.slice(from, end).trim();
  return JSON.parse(text);
}

function extractIcons(html) {
  const map = new Map();
  const re = /<div id="(equipIcon|spweaponIcon)(\d+)"><img[^>]*src="([^"]+)"/g;
  for (const m of html.matchAll(re)) {
    map.set(m[2], m[3]);
  }
  return map;
}

function normalize(raw, icons) {
  const out = {};
  for (const [id, item] of Object.entries(raw)) {
    out[id] = {
      id,
      name: item.cn_name || `装备 ${id}`,
      icon: icons.get(id) || "",
      rarity: item.rarity ?? 0,
      type: item.type ?? 0,
      tech: item.tech ?? 0,
    };
  }
  return out;
}

export function revisionsEqual(a, b) {
  if (!a || !b) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => a[k] === b[k]);
}

export function shouldFetchFull({
  previous,
  revisions,
  now = Date.now(),
  fullRefreshMs = FULL_REFRESH_MS,
}) {
  if (!previous?.updatedAt || !previous?.sourceRevisions) return true;
  if (!revisionsEqual(previous.sourceRevisions, revisions)) return true;
  const age = now - Date.parse(previous.updatedAt);
  return !Number.isFinite(age) || age >= fullRefreshMs;
}

export async function fetchSourceRevisions() {
  const res = await fetch(REVISION_URL, { headers: HEADERS });
  if (!res.ok) throw new Error(`修订号查询失败，HTTP ${res.status}`);
  const json = await res.json();
  const pages = json?.query?.pages;
  if (!pages || typeof pages !== "object")
    throw new Error("修订号返回格式异常");
  const out = {};
  for (const page of Object.values(pages)) {
    const revid = page?.revisions?.[0]?.revid;
    if (page.title && revid !== undefined) out[page.title] = revid;
  }
  if (!REVISION_PAGES.every((title) => out[title] !== undefined)) {
    throw new Error("部分源页面修订号缺失");
  }
  return out;
}

export function parseWikiHtml(html, sourceRevisions = null) {
  const rawEquip = extractObject(html, "equipdata");
  const rawSp = extractObject(html, "spweapondata");
  const icons = extractIcons(html);
  const equipment = normalize(rawEquip, icons);
  const spWeapon = normalize(rawSp, icons);

  const equipCount = Object.keys(equipment).length;
  const spCount = Object.keys(spWeapon).length;
  if (equipCount < 500 || spCount < 100) {
    throw new Error(`数据条目异常，装备 ${equipCount}，兵装 ${spCount}`);
  }
  const allIds = [...Object.keys(equipment), ...Object.keys(spWeapon)];
  const missingIcons = allIds.filter(
    (id) => !equipment[id]?.icon && !spWeapon[id]?.icon,
  );
  if (missingIcons.length > allIds.length * 0.05) {
    throw new Error(`图标缺失过多，${missingIcons.length}/${allIds.length}`);
  }

  return {
    updatedAt: new Date().toISOString(),
    source: PAGE_URL,
    sourceRevisions,
    equipment,
    spWeapon,
  };
}

export async function fetchEquipmentData(sourceRevisions = null) {
  const res = await fetch(SOURCE_URL, { headers: HEADERS });
  if (!res.ok) throw new Error(`WIKI 请求失败，HTTP ${res.status}`);
  const json = await res.json();
  const html = json?.parse?.text?.["*"];
  if (typeof html !== "string" || html.length < 10000) {
    throw new Error("WIKI 返回内容为空或格式异常");
  }
  return parseWikiHtml(html, sourceRevisions);
}

export async function readEquipmentData(dataFile) {
  try {
    return JSON.parse(await readFile(dataFile, "utf8"));
  } catch {
    return null;
  }
}

export async function syncEquipmentData(dataFile, { force = false } = {}) {
  const previous = await readEquipmentData(dataFile);
  let revisions = null;
  if (!force) {
    try {
      revisions = await fetchSourceRevisions();
    } catch {
      revisions = null;
    }
    if (revisions && !shouldFetchFull({ previous, revisions })) {
      return {
        updatedAt: previous.updatedAt,
        equipment: Object.keys(previous.equipment).length,
        spWeapon: Object.keys(previous.spWeapon).length,
        skipped: true,
        reason: "unchanged",
      };
    }
  }

  const next = await fetchEquipmentData(revisions);
  const target = resolve(dataFile);
  await mkdir(dirname(target), { recursive: true });
  const tmp = `${target}.tmp`;
  await writeFile(tmp, JSON.stringify(next, null, 2), "utf8");
  await rename(tmp, target);
  return {
    updatedAt: next.updatedAt,
    equipment: Object.keys(next.equipment).length,
    spWeapon: Object.keys(next.spWeapon).length,
    skipped: false,
  };
}
