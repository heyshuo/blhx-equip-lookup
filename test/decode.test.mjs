import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { decodeEquipCode } from '../lib/decode.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(resolve(root, 'data/equipment.json'), 'utf8'));

test('NGA 样例，含金欧根炮+10、空槽、蓝八联砰砰+0', () => {
  const r = decodeEquipCode('MUExQS8wL1BJTy8wLzBcMA==', data);
  assert.equal(r.ok, true);
  assert.equal(r.slots.length, 6);
  assert.equal(r.slots[0].id, '43040');
  assert.equal(r.slots[0].name, '双联装203mmSKC主炮T3');
  assert.equal(r.slots[0].level, 10);
  assert.equal(r.slots[1].empty, true);
  assert.equal(r.slots[2].id, '26200');
  assert.equal(r.slots[2].name, '八联装40mm“砰砰”炮T1');
  assert.equal(r.slots[2].level, 0);
  assert.equal(r.slots[3].empty, true);
  assert.equal(r.slots[4].empty, true);
  assert.equal(r.slots[5].empty, true);
});

test('BWiki 前卫样例，5 装备 + 指挥刀T2', () => {
  const r = decodeEquipCode('Mk9TNS9WR0UvUFZJLzE3TS8xMUVcMTBCOTI=', data);
  assert.equal(r.ok, true);
  assert.deepEqual(
    r.slots.map((s) => (s.empty ? null : `${s.name}+${s.level}`)),
    [
      '试作型三联装406mm/50主炮T0+13',
      '试作型155mm三连装炮改T0+10',
      '双联装40mm博福斯STAAGT0+10',
      '高性能火控雷达T0+10',
      '6CRH穿甲弹T0+10',
      '指挥刀T2+10'
    ]
  );
});

test('BWiki 新泽西样例，+13 与兵装', () => {
  const r = decodeEquipCode('RTVIL0IwOS9QVkwvM0c5L1FMXDEwQjky', data);
  assert.equal(r.ok, true);
  assert.deepEqual(
    r.slots.map((s) => (s.empty ? null : `${s.name}+${s.level}`)),
    [
      '试作型双联装457mm主炮MkAT0+13',
      '试作型双联装137mm高平两用炮Mk1T0+13',
      '双联装40mm博福斯STAAGT0+13',
      '海军部火控台T0+13',
      '白鹰精英损管T0+13',
      '指挥刀T2+10'
    ]
  );
});

test('BWiki 普利茅斯样例，铁剑T2 与多级强化', () => {
  const r = decodeEquipCode('TE9MLzFDM0wvUTBSLzFORC8yRkpcVjQ3Mg==', data);
  assert.equal(r.ok, true);
  assert.equal(r.slots[0].name, '试作型四联装152mm主炮T0');
  assert.equal(r.slots[0].level, 13);
  assert.equal(r.slots[2].level, 11);
  assert.equal(r.slots[4].level, 7);
  assert.equal(r.slots[5].name, '铁剑T2');
});

test('单装备 ID 查询', () => {
  const r = decodeEquipCode('43040', data);
  assert.equal(r.ok, true);
  assert.equal(r.single, true);
  assert.equal(r.slots.length, 1);
  assert.equal(r.slots[0].name, '双联装203mmSKC主炮T3');
});

test('错误输入', () => {
  assert.equal(decodeEquipCode('', data).ok, false);
  assert.match(decodeEquipCode('not-base64!!!', data).error, /Base64/);
  assert.match(decodeEquipCode('99999', data).error, /未收录/);
  assert.match(decodeEquipCode('AAAA', data).error, /栏位数量/);
});
