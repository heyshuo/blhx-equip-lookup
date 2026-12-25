import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export const SOURCE_URL =
  'https://wiki.biligame.com/blhx/api.php?action=parse&page=%E8%88%B0%E9%98%9F%E6%A8%A1%E6%8B%9F%E5%99%A8&prop=text&format=json';

export const PAGE_URL = 'https://wiki.biligame.com/blhx/%E8%88%B0%E9%98%9F%E6%A8%A1%E6%8B%9F%E5%99%A8';

function extractObject(html, divId) {
  const startTag = `<div id="${divId}">`;
  const start = html.indexOf(startTag);
  if (start === -1) throw new Error(`未找到数据块 ${divId}`);
  const from = start + startTag.length;
  const end = html.indexOf('</div>', from);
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
      icon: icons.get(id) || '',
      rarity: item.rarity ?? 0,
      type: item.type ?? 0,
      tech: item.tech ?? 0
    };
  }
  return out;
}

export function parseWikiHtml(html) {
  const rawEquip = extractObject(html, 'equipdata');
  const rawSp = extractObject(html, 'spweapondata');
  const icons = extractIcons(html);
  const equipment = normalize(rawEquip, icons);
  const spWeapon = normalize(rawSp, icons);

  const equipCount = Object.keys(equipment).length;
  const spCount = Object.keys(spWeapon).length;
  if (equipCount < 500 || spCount < 100) {
    throw new Error(`数据条目异常，装备 ${equipCount}，兵装 ${spCount}`);
  }
  const allIds = [...Object.keys(equipment), ...Object.keys(spWeapon)];
  const missingIcons = allIds.filter((id) => !equipment[id]?.icon && !spWeapon[id]?.icon);
  if (missingIcons.length > allIds.length * 0.05) {
    throw new Error(`图标缺失过多，${missingIcons.length}/${allIds.length}`);
  }

  return {
    updatedAt: new Date().toISOString(),
    source: PAGE_URL,
    equipment,
    spWeapon
  };
}

export async function fetchEquipmentData() {
  const res = await fetch(SOURCE_URL, {
    headers: { 'User-Agent': 'blhx-equip-lookup/1.0 (+https://wiki.biligame.com/blhx)' }
  });
  if (!res.ok) throw new Error(`WIKI 请求失败，HTTP ${res.status}`);
  const json = await res.json();
  const html = json?.parse?.text?.['*'];
  if (typeof html !== 'string' || html.length < 10000) {
    throw new Error('WIKI 返回内容为空或格式异常');
  }
  return parseWikiHtml(html);
}

export async function readEquipmentData(dataFile) {
  try {
    return JSON.parse(await readFile(dataFile, 'utf8'));
  } catch {
    return null;
  }
}

export async function syncEquipmentData(dataFile) {
  const next = await fetchEquipmentData();
  const target = resolve(dataFile);
  await mkdir(dirname(target), { recursive: true });
  const tmp = `${target}.tmp`;
  await writeFile(tmp, JSON.stringify(next, null, 2), 'utf8');
  await rename(tmp, target);
  return {
    updatedAt: next.updatedAt,
    equipment: Object.keys(next.equipment).length,
    spWeapon: Object.keys(next.spWeapon).length
  };
}
