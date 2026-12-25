import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldFetchFull, revisionsEqual, FULL_REFRESH_MS } from '../lib/sync.mjs';

const rev = { '舰队模拟器': 100, '模块:装备数据': 200, '模块:舰队模拟器': 300 };
const now = Date.parse('2026-12-25T12:00:00Z');

function previous(updatedAt, sourceRevisions = rev) {
  return { updatedAt: new Date(updatedAt).toISOString(), sourceRevisions };
}

test('修订号一致且未到兜底周期时跳过完整同步', () => {
  assert.equal(revisionsEqual(rev, { ...rev }), true);
  assert.equal(shouldFetchFull({ previous: previous(now - 3600_000), revisions: rev, now }), false);
});

test('任一源页面修订号变化即触发完整同步', () => {
  const changed = { ...rev, '模块:装备数据': 201 };
  assert.equal(shouldFetchFull({ previous: previous(now - 3600_000), revisions: changed, now }), true);
});

test('超过 7 天兜底周期强制完整同步', () => {
  assert.equal(shouldFetchFull({ previous: previous(now - FULL_REFRESH_MS - 1), revisions: rev, now }), true);
});

test('缺少上次修订号或时间时触发完整同步', () => {
  assert.equal(shouldFetchFull({ previous: null, revisions: rev, now }), true);
  assert.equal(shouldFetchFull({ previous: { updatedAt: new Date(now).toISOString() }, revisions: rev, now }), true);
  assert.equal(shouldFetchFull({ previous: previous(now), revisions: null, now }), true);
});
