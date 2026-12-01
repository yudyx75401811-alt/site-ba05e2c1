// checks/measure-accuracy.mjs — 独立重算对照：4 组未见过的输入，页面上每个数（移动/休息/缓冲/
// 总用时/抵达/最晚出发/建议折返）必须等于脚本自己按公开口径算出的值。
// 另验：主口径不含下坡（平缓 vs 陡峭移动时间不变）；示例表的奈史密斯行可核对（6 km/+300 → 1 小时 42 分）。
import { chromium } from "playwright";

const BASE = process.env.SHIPSITE_URL || "http://127.0.0.1:4173/";
const FITNESS = { novice: 1.25, regular: 1.0, strong: 0.85 };
const minutesOf = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const clock = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
function recompute(i) {
  const base = (i.distanceKm / i.paceKmh) * 60 + (i.ascentM / 600) * 60;
  const moving = Math.round(base * (1 + i.packKg / 100) * FITNESS[i.fitness]);
  const rest = Math.round((moving / 60) * i.restPerHour);
  const total = moving + rest + Math.round(i.bufferMin || 0);
  return { moving, rest, buffer: Math.round(i.bufferMin || 0), total, arrival: clock(minutesOf(i.startTime) + total), latest: clock(minutesOf(i.duskTime) - total), turnaround: clock(minutesOf(i.duskTime) - Math.round(total / 2)) };
}
function parseMinutes(s) {
  const long = String(s).match(/^(\d+) 小时 (\d{2}) 分$/);
  if (long) return Number(long[1]) * 60 + Number(long[2]);
  const short = String(s).match(/^(\d+) 分钟$/);
  return short ? Number(short[1]) : null;
}
function parseBlock(text, labels) {
  const lines = String(text).split("\n").map((s) => s.trim()).filter(Boolean);
  const out = {};
  for (const [key, label] of Object.entries(labels)) {
    const i = lines.findIndex((l) => l.startsWith(label));
    out[key] = null;
    if (i < 0) continue;
    for (const cand of [lines[i].slice(label.length), lines[i + 1], lines[i + 2]]) {
      if (!cand) continue;
      const v = parseMinutes(cand.trim());
      if (v !== null) { out[key] = v; break; }
    }
  }
  return out;
}
function parseMoments(text) {
  const lines = String(text).split("\n").map((s) => s.trim()).filter(Boolean);
  const get = (label) => {
    const i = lines.findIndex((l) => l.startsWith(label));
    if (i < 0) return null;
    const m = [lines[i].slice(label.length), lines[i + 1], lines[i + 2]].join(" ").match(/(\d{2}:\d{2})/);
    return m ? m[1] : null;
  };
  return { arrival: get("预计抵达"), latest: get("最晚出发") };
}

const CASES = [
  { name: "case1-9.5km-450up", distanceKm: "9.5", ascentM: "450", descentM: "650", paceKmh: "4.5", startTime: "07:30", duskTime: "18:30", packKg: "8", restPerHour: "10", bufferMin: "15", fitness: "strong", descentGrade: "gentle" },
  { name: "case2-24km-2200up", distanceKm: "24", ascentM: "2200", descentM: "1800", paceKmh: "4", startTime: "05:30", duskTime: "19:30", packKg: "15", restPerHour: "15", bufferMin: "45", fitness: "novice", descentGrade: "steep" },
  { name: "case3-3.2km-short", distanceKm: "3.2", ascentM: "120", descentM: "300", paceKmh: "5.5", startTime: "14:00", duskTime: "21:00", packKg: "5", restPerHour: "5", bufferMin: "0", fitness: "regular", descentGrade: "gentle" },
  { name: "case4-17.3km-steepdown", distanceKm: "17.3", ascentM: "900", descentM: "1200", paceKmh: "4.8", startTime: "08:15", duskTime: "20:15", packKg: "8", restPerHour: "10", bufferMin: "25", fitness: "regular", descentGrade: "steep" },
];

let allOk = true;
const fail = (line) => { allOk = false; console.log(line); };

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(new URL("/", BASE).href, { waitUntil: "load" });
await page.waitForSelector('[data-tool="hiking-time"]');

const pick = (page, sel, v) => (sel === "#pack-kg" ? page.fill(sel, String(v)) : page.selectOption(sel, String(v)));
const FILL = { distanceKm: "#distance-km", ascentM: "#ascent-m", descentM: "#descent-m", paceKmh: "#pace-kmh", startTime: "#start-time", duskTime: "#dusk-time" };
const PICK = { packKg: "#pack-kg", restPerHour: "#rest-min-hour", fitness: "#fitness", descentGrade: "#descent-grade" };

for (const c of CASES) {
  for (const [k, sel] of Object.entries(FILL)) await page.fill(sel, String(c[k]));
  await page.fill("#buffer-min", String(c.bufferMin ?? ""));
  await ensureFold(page);
  for (const [k, sel] of Object.entries(PICK)) await pick(page, sel, String(c[k]));
  const exp = recompute(c);
  const split = parseBlock(await page.locator(".ht-split").innerText(), { moving: "移动", rest: "休息", buffer: "缓冲" });
  const total = parseMinutes(await page.locator(".total").innerText());
  const mom = parseMoments(await page.locator(".ht-moments").innerText());
  const turn = (await page.locator(".ht-turnaround b").innerText()).trim();
  const okLine =
    split.moving === exp.moving && split.rest === exp.rest && split.buffer === exp.buffer &&
    total === exp.total && mom.arrival === exp.arrival && mom.latest === exp.latest && turn === exp.turnaround;
  const value = { moving: exp.moving, rest: exp.rest, total: exp.total, arrival: exp.arrival, latest: exp.latest };
  if (okLine) console.log(`MEASURE {"name":"recompute ${c.name}","ok":true,"value":${JSON.stringify(value)},"unit":"min","detail":"displayed equals independent recompute"}`);
  else fail(`MEASURE {"name":"recompute ${c.name}","ok":false,"value":${JSON.stringify({ exp, split, total, mom, turn })},"unit":"min","detail":"mismatch"}`);
  if (!okLine) allOk = false;
}

// 主口径不含下坡：同一输入只切下坡坡度，移动时间必须不变
for (const [k, sel] of Object.entries(FILL)) await page.fill(sel, String(CASES[3][k]));
await page.fill("#buffer-min", String(CASES[3].bufferMin ?? ""));
await ensureFold(page);
for (const [k, sel] of Object.entries(PICK)) await pick(page, sel, String(CASES[3][k]));
const movingSteep = parseBlock(await page.locator(".ht-split").innerText(), { moving: "移动" }).moving;
await pick(page, "#descent-grade", "gentle");
const movingGentle = parseBlock(await page.locator(".ht-split").innerText(), { moving: "移动" }).moving;
if (movingSteep === movingGentle && movingSteep !== null) {
  console.log(`MEASURE {"name":"descent not in main caliber","ok":true,"value":${movingSteep},"unit":"min","detail":"gentle=steep=${movingSteep}"}`);
} else {
  fail(`MEASURE {"name":"descent not in main caliber","ok":false,"value":${JSON.stringify({ movingSteep, movingGentle })},"unit":"min","detail":"main moving must not change with grade"}`);
}

// 示例表可核对：6 km/+300 在奈史密斯口径 = 1 小时 42 分（content/home.json 示例表第 1 行）
for (const [k, sel] of Object.entries(FILL)) await page.fill(sel, String({ distanceKm: "6", ascentM: "300", descentM: "200", paceKmh: "5", startTime: "08:00", duskTime: "19:00" }[k]));
await page.fill("#buffer-min", "0");
await ensureFold(page);
for (const [k, sel] of Object.entries(PICK)) await pick(page, sel, String({ packKg: "8", restPerHour: "0", bufferMin: "0", fitness: "regular", descentGrade: "gentle" }[k]));
// 四种口径对照表在工具 region 之后的页面区块里：读整页
const methodsText = await page.evaluate(() => document.body.innerText);
const naismithOk = methodsText.includes("1 小时 42 分");
if (naismithOk) console.log('MEASURE {"name":"examples table naismith row","ok":true,"value":102,"unit":"min","detail":"6 km/+300 = 1 小时 42 分 in methods panel"}');
else fail('MEASURE {"name":"examples table naismith row","ok":false,"value":null,"unit":"min","detail":"6 km/+300 should read 1 小时 42 分"}');

await browser.close();
console.log(`MEASURE {"name":"accuracy summary","ok":${allOk},"unit":"cases","detail":"${CASES.length} unseen inputs + 2 caliber checks"}`);
process.exit(allOk ? 0 : 1);

async function ensureFold(page) {
  const det = page.locator('[data-tool="hiking-time"] details').first();
  if ((await det.getAttribute("open")) === null) await det.locator("summary").click();
}
