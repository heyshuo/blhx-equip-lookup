const MAX_LEVEL = 13;
const BASE32 = /^[0-9A-V]+$/i;

function findByEncodedValue(table, value) {
  for (let lv = 0; lv <= MAX_LEVEL; lv += 1) {
    const id = value - lv;
    const entry = table[String(id)];
    if (entry && id > 0) return { ...entry, level: lv };
  }
  return null;
}

function decodeToken(token, table, slot, isSpWeapon) {
  if (!token || token === "0") {
    return { slot, empty: true, kind: isSpWeapon ? "spWeapon" : "equipment" };
  }
  const upper = token.toUpperCase();
  if (!BASE32.test(upper)) {
    return {
      slot,
      empty: false,
      invalid: true,
      token,
      kind: isSpWeapon ? "spWeapon" : "equipment",
    };
  }
  const value = parseInt(upper, 32);
  const hit = findByEncodedValue(table, value);
  if (!hit) {
    return {
      slot,
      empty: false,
      unknown: true,
      token,
      value,
      kind: isSpWeapon ? "spWeapon" : "equipment",
    };
  }
  return {
    slot,
    ...hit,
    empty: false,
    kind: isSpWeapon ? "spWeapon" : "equipment",
  };
}

export function decodeEquipCode(input, data) {
  const code = String(input ?? "").replace(/\s+/g, "");
  if (!code) return { ok: false, error: "请输入装备码或装备 ID" };

  if (/^\d{3,7}$/.test(code)) {
    const entry = data.equipment[code] || data.spWeapon[code];
    if (!entry) return { ok: false, error: `未收录 ID ${code}` };
    return {
      ok: true,
      single: true,
      code,
      slots: [
        {
          slot: 1,
          ...entry,
          level: 0,
          empty: false,
          kind: entry.type >= 100 ? "spWeapon" : "equipment",
        },
      ],
    };
  }

  let raw;
  try {
    raw = atob(code);
  } catch {
    return { ok: false, error: "装备码不是有效的 Base64 字符串" };
  }

  const slashParts = raw.split("/");
  if (slashParts.length !== 5) {
    return {
      ok: false,
      error: `装备码栏位数量不正确（解析到 ${slashParts.length} 段，应为 5 段）`,
    };
  }
  const lastParts = slashParts[4].split("\\");
  if (lastParts.length !== 2) {
    return { ok: false, error: "装备码缺少特殊兵装分隔符" };
  }

  const tokens = [...slashParts.slice(0, 4), ...lastParts];
  const slots = tokens.map((token, i) =>
    decodeToken(
      token,
      i === 5 ? data.spWeapon : data.equipment,
      i + 1,
      i === 5,
    ),
  );

  const invalid = slots.find((s) => s.invalid);
  if (invalid) return { ok: false, error: `第 ${invalid.slot} 栏编码无效` };

  return { ok: true, single: false, code, raw, slots };
}
