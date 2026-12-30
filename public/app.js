import { decodeEquipCode } from "/lib/decode.mjs";

const EXAMPLE = "Mk9TNS9WR0UvUFZJLzE3TS8xMUVcMTBCOTI=";
const RARITY_CLASS = { 2: "r2", 3: "r3", 4: "r4", 5: "r5", 6: "r6" };

const input = document.getElementById("codeInput");
const results = document.getElementById("results");
const errorBox = document.getElementById("error");
const dataTime = document.getElementById("dataTime");

let data = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showError(msg) {
  errorBox.textContent = msg || "";
  errorBox.classList.toggle("hidden", !msg);
}

function updateTimeLabel() {
  if (!data?.updatedAt) return;
  const t = new Date(data.updatedAt).toLocaleString("zh-CN", { hour12: false });
  dataTime.textContent = `数据更新 ${t}`;
}

function renderSlot(slot) {
  const card = el(
    "div",
    `slot ${slot.empty ? "empty" : ""} ${slot.kind === "spWeapon" ? "sp" : ""}`,
  );
  const labelText =
    slot.kind === "spWeapon" ? "特殊兵装" : `${slot.slot} 号装备`;
  card.appendChild(el("div", "slot-label", labelText));

  const iconBox = el("div", `icon-box ${RARITY_CLASS[slot.rarity] || ""}`);
  if (slot.icon && !slot.empty && !slot.unknown) {
    const img = document.createElement("img");
    img.src = slot.icon;
    img.alt = slot.name || "";
    img.loading = "lazy";
    img.onerror = () => {
      iconBox.replaceChildren(el("span", "placeholder", "?"));
    };
    iconBox.appendChild(img);
  } else {
    iconBox.appendChild(el("span", "placeholder", slot.empty ? "—" : "?"));
  }
  card.appendChild(iconBox);

  const body = el("div", "slot-body");

  if (slot.empty) {
    body.appendChild(el("div", "slot-name", "空"));
  } else if (slot.unknown) {
    body.appendChild(el("div", "slot-warn", `未收录 ID（${slot.token}）`));
  } else if (slot.name) {
    body.appendChild(el("div", "slot-name", slot.name));
    if (slot.level > 0 || slot.kind === "spWeapon") {
      body.appendChild(el("div", "slot-level", `+${slot.level}`));
    }
    body.appendChild(el("div", "slot-id", `ID ${slot.id}`));
  }
  card.appendChild(body);
  return card;
}

function renderResult(result, index, total) {
  const box = el("section", "result");
  const head = el("div", "result-head");
  head.appendChild(
    el(
      "div",
      "result-title",
      total > 1
        ? `第 ${index + 1} 组，${result.single ? "单件装备" : "6 栏配装"}`
        : result.single
          ? "单件装备"
          : "6 栏配装",
    ),
  );
  head.appendChild(el("div", "result-code", result.code));
  box.appendChild(head);

  const slots = el("div", result.single ? "slots single" : "slots");
  for (const slot of result.slots) slots.appendChild(renderSlot(slot));
  box.appendChild(slots);
  return box;
}

function query() {
  if (!data) {
    showError("装备数据尚未加载完成，请稍候");
    return;
  }
  const lines = input.value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) {
    showError("请输入装备码或装备 ID");
    return;
  }

  const outputs = [];
  const errors = [];
  for (const line of lines) {
    const r = decodeEquipCode(line, data);
    if (r.ok) outputs.push(r);
    else errors.push(r.error);
  }

  results.replaceChildren();
  if (outputs.length) {
    outputs.forEach((r, i) =>
      results.appendChild(renderResult(r, i, outputs.length)),
    );
  }
  showError(errors.length ? errors.join("；") : "");
}

document.getElementById("queryBtn").addEventListener("click", query);
document.getElementById("exampleBtn").addEventListener("click", () => {
  input.value = EXAMPLE;
  query();
});
document.getElementById("clearBtn").addEventListener("click", () => {
  input.value = "";
  results.replaceChildren();
  showError("");
});
document.getElementById("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(input.value.trim());
  } catch {
    input.select();
    document.execCommand("copy");
  }
});
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    query();
  }
});

async function init() {
  const preset = new URLSearchParams(location.search).get("code");
  if (preset) input.value = preset;
  try {
    const res = await fetch("/api/data");
    if (!res.ok) throw new Error("数据接口不可用");
    data = await res.json();
    updateTimeLabel();
    if (input.value.trim()) query();
  } catch (err) {
    showError(`加载装备数据失败：${err.message}`);
  }
}
init();
