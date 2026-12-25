import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { access } from 'node:fs/promises';
import { syncEquipmentData, readEquipmentData } from '../lib/sync.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataFile = resolve(root, 'data/equipment.json');
const ifEmpty = process.argv.includes('--if-empty');

try {
  if (ifEmpty) {
    await access(dataFile);
    const existing = await readEquipmentData(dataFile);
    if (existing && Object.keys(existing.equipment || {}).length > 500) {
      console.log('已存在可用数据，跳过同步');
      process.exit(0);
    }
  }
  const result = await syncEquipmentData(dataFile, { force: process.argv.includes('--force') });
  if (result.skipped) {
    console.log(`源页面未变化，跳过完整同步（上次 ${result.updatedAt}）`);
  } else {
    console.log(`同步完成 ${result.updatedAt}，装备 ${result.equipment}，兵装 ${result.spWeapon}`);
  }
} catch (err) {
  console.error(`同步失败：${err.message}`);
  process.exitCode = 1;
}
