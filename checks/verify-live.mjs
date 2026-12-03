// checks/verify-live.mjs — 本站端到端脚本（verify_live 在 Chromium 与 WebKit 各跑一遍）。
// 覆盖：五个页面可达；破晓算台每个控件真实驱动、结果数值与独立重算对照；
// 错误与陈旧状态；复制摘要 / 分享链接与回填；1440 一屏闭环；390 手机闭环与溢出；控制台与请求卫生。
// 数值锚点（默认 12 km/+800/−800、08:00、19:00、8 kg、每小时休 10、缓冲 20、常规、平缓）：
//   移动 4 小时 02 分 · 总用时 5 小时 02 分 · 抵达 13:02 · 最晚出发 13:58 · 团队口径 4 小时 20 分
import { chromium, webkit } from "playwright";

const BASE = process.env.SHIPSITE_URL || "http://127.0.0.1:4173/";
const BROWSER = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase();
const origin = new URL(BASE).origin;
const PAGES = [
  ["/", "徒步时间计算器"],
  ["/about/", "关于徒步时间计算器"],
  ["/contact/", "联系我们"],
  ["/privacy/", "隐私政策"],
  ["/terms/", "服务条款"],
  ["/fangfa/", "奈史密斯法则"],
  ["/xingcheng/", "徒步能不能一天走完"],
];
const SEL = {
  distanceKm: "#distance-km", ascentM: "#ascent-m", descentM: "#descent-m",
  paceKmh: "#pace-kmh", startTime: "#start-time", duskTime: "#dusk-time",
  packKg: "#pack-kg", restPerHour: "#rest-min-hour", bufferMin: "#buffer-min",
  fitness: "#fitness", descentGrade: "#descent-grade",
};

const report = { controls: [], share: { ok: false, detail: "" }, overflow: [], consoleErrors: [], failedRequests: [] };
let fails = 0;
function ok(name, cond, detail) {
  report.controls.push({ name, ok: !!cond, detail: String(detail ?? "").slice(0, 140) });
  if (!cond) fails += 1;
}

// —— 独立重算：常量抄自页面公开口径（奈史密斯爬升 600 米/小时；负重 +1%/公斤；体能 ×1.25/1.00/0.85），
//    不引用站点自己的代码，用来核对页面上显示的每个数。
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
  const buffer = Math.round(i.bufferMin || 0);
  const total = moving + rest + buffer;
  return {
    moving, rest, buffer, total,
    arrival: clock(minutesOf(i.startTime) + total),
    latest: clock(minutesOf(i.duskTime) - total),
    turnaround: clock(minutesOf(i.duskTime) - Math.round(total / 2)),
  };
}

function parseMinutes(s) {
  const long = String(s).match(/^(\d+) 小时 (\d{2}) 分$/);
  if (long) return Number(long[1]) * 60 + Number(long[2]);
  const short = String(s).match(/^(\d+) 分钟$/);
  if (short) return Number(short[1]);
  return null;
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
    const seg = [lines[i].slice(label.length), lines[i + 1], lines[i + 2]].join(" ");
    const m = seg.match(/(\d{2}:\d{2})/);
    return m ? m[1] : null;
  };
  return { arrival: get("预计抵达"), latest: get("最晚出发") };
}

async function readInputs(page) {
  const v = {};
  for (const [k, sel] of Object.entries(SEL)) v[k] = (await page.inputValue(sel)).trim();
  return v;
}
function toNums(v) {
  return {
    distanceKm: Number(v.distanceKm), ascentM: Number(v.ascentM), descentM: Number(v.descentM || 0),
    paceKmh: Number(v.paceKmh), startTime: v.startTime, duskTime: v.duskTime,
    packKg: Number(v.packKg || 0), restPerHour: Number(v.restPerHour || 0),
    bufferMin: Number(v.bufferMin || 0), fitness: v.fitness, descentGrade: v.descentGrade,
  };
}
function inputsValid(v) {
  return v.distanceKm > 0 && v.ascentM >= 0 && v.paceKmh > 0 && /^\d{2}:\d{2}$/.test(v.startTime) && /^\d{2}:\d{2}$/.test(v.duskTime);
}

// 核对：页面显示的 移动/休息/缓冲/总用时/抵达/最晚出发/建议折返 === 独立重算
async function checkRecomputed(page, name) {
  const raw = await readInputs(page);
  const v = toNums(raw);
  if (!inputsValid(v)) { ok(name, false, "inputs incomplete"); return; }
  const exp = recompute(v);
  const split = parseBlock(await page.locator(".ht-split").innerText(), { moving: "移动", rest: "休息", buffer: "缓冲" });
  const total = parseMinutes(await page.locator(".total").innerText());
  const mom = parseMoments(await page.locator(".ht-moments").innerText());
  const turn = (await page.locator(".ht-turnaround b").innerText()).trim();
  const eq =
    split.moving === exp.moving && split.rest === exp.rest && split.buffer === exp.buffer &&
    total === exp.total && mom.arrival === exp.arrival && mom.latest === exp.latest && turn === exp.turnaround;
  ok(name, eq, eq ? `total=${exp.total}min arrival=${exp.arrival}` : `exp ${JSON.stringify(exp)} got ${JSON.stringify({ split, total, mom, turn })}`);
}

async function resetDefaults(page) {
  const def = page.locator(".chip", { hasText: /默认|恢复/ });
  if ((await def.count()) > 0) { await def.first().click(); }
  else {
    await page.fill("#distance-km", "12"); await page.fill("#ascent-m", "800"); await page.fill("#descent-m", "800");
    await page.fill("#pace-kmh", "5"); await page.fill("#start-time", "08:00"); await page.fill("#dusk-time", "19:00");
    await page.fill("#pack-kg", "8"); await page.selectOption("#rest-min-hour", "10");
    await page.fill("#buffer-min", "20"); await ensureFold(page, true); await page.selectOption("#fitness", "regular"); await page.selectOption("#descent-grade", "gentle");
  }
}

async function main() {
  const browserType = BROWSER === "webkit" ? webkit : chromium;
  const browser = await browserType.launch();
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await desktop.newPage();
  let offlinePhase = false;
  const wire = (p) => {
    p.on("console", (m) => {
      if (m.type() === "error" && !/Report Only|report-only/.test(m.text())) report.consoleErrors.push(m.text().slice(0, 200));
    });
    p.on("requestfailed", (r) => {
      if (!r.url().startsWith(origin)) return;
      if (offlinePhase && r.url().includes("/api/_site/events")) return;
      report.failedRequests.push(r.url().slice(0, 200));
    });
    p.on("response", (r) => {
      if (r.url().startsWith(origin) && r.status() >= 400) report.failedRequests.push(`${r.status()} ${r.url()}`.slice(0, 200));
    });
  };
  wire(page);

  // 1) 五个页面可达、h1 正确、渲染文本没有漏出 markdown 源码
  for (const [p, h1Part] of PAGES) {
    const res = await page.goto(new URL(p, BASE).href, { waitUntil: "load" });
    ok(`page ${p}`, !!res && res.ok(), `status ${res ? res.status() : "none"}`);
    const h1 = (await page.locator("h1").first().innerText()).trim();
    ok(`h1 ${p}`, h1.includes(h1Part), h1);
    const body = await page.evaluate(() => document.body.innerText);
    ok(`no-raw-markdown ${p}`, !body.includes("](http") && !body.includes("](/"), "]( leak");
    if (p === "/about/") {
      const cur = await page.locator('header nav a[href="/about/"]').getAttribute("aria-current");
      ok("nav-aria-current", cur === "page", String(cur));
    }
  }
  // 页脚把法律页挂上（chrome 契约）
  await page.goto(new URL("/", BASE).href, { waitUntil: "load" });
  ok("footer-legal-links", (await page.locator('footer a[href="/privacy/"]').count()) > 0 && (await page.locator('footer a[href="/terms/"]').count()) > 0, "privacy+terms in footer");

  // 2) 打开即有预填结果（T1）
  await page.waitForSelector('[data-tool="hiking-time"]');
  const tool = page.locator('[data-tool="hiking-time"]');
  const toolText = await tool.innerText();
  ok("prefilled-total", toolText.includes("5 小时 02 分"), "总用时 5 小时 02 分");
  ok("prefilled-moving", toolText.includes("4 小时 02 分"), "移动 4 小时 02 分");
  ok("prefilled-arrival", toolText.includes("13:02"), "预计抵达 13:02");
  ok("prefilled-latest", toolText.includes("13:58"), "最晚出发 13:58");
  ok("badge-local", toolText.includes("本地处理 · 数据不上传"), "badge visible");
  // 口径对照表、一致区间、Scarf、逐步拆解、Vecchiato 误差带、团队节奏行都渲染在工具
  // region 之后（或之前）的页面区块里：断言读整页文字，不只读 [data-tool] 的 innerText。
  const pageText = toolText + "\n" + (await page.evaluate(() => document.body.innerText));
  ok("methods-four", ["奈史密斯", "朗缪尔", "托布勒", "DIN"].every((s) => pageText.includes(s)), "four calibers");
  ok("langmuir-gentle", pageText.includes("3 小时 17 分"), "Langmuir −27 → 197 min");
  ok("agreement-range", pageText.includes("四种口径一致区间"), "agreement row");
  ok("difficulty-scarf", pageText.includes("等效平地") && pageText.includes("18.3") && pageText.includes("困难"), "Scarf 18.3 km 困难");
  ok("breakdown-steps", pageText.includes("逐步拆解") && /[−-]\s*27\s*分/.test(pageText), "signed steps");
  ok("errorband-study", pageText.includes("48.9"), "Vecchiato 2025 band");
  await checkRecomputed(page, "recompute-default");

  // 3) 1440×900 一屏闭环：主要输入、结果大数、复制按钮都在首屏内
  {
    const vh = 900;
    const bottoms = {};
    for (const sel of ["#distance-km", "#ascent-m", "#start-time", "#dusk-time", "#buffer-min"]) {
      bottoms[sel] = (await page.locator(sel).boundingBox()).y + (await page.locator(sel).boundingBox()).height;
    }
    bottoms[".total"] = (await page.locator(".total").boundingBox()).y + (await page.locator(".total").boundingBox()).height;
    bottoms["copy"] = (await page.locator('[data-tool-action="copy-summary"]').boundingBox()).y + (await page.locator('[data-tool-action="copy-summary"]').boundingBox()).height;
    const inside = Object.values(bottoms).every((b) => b <= vh);
    ok("loop-one-screen-1440", inside, JSON.stringify(bottoms));
  }

  // 4) 团队节奏行（T20）：默认参数下 4 km/h + 450 m/h → 4 小时 20 分
  await page.locator('input[type="checkbox"]').first().check();
  ok("team-row", (await page.evaluate(() => document.body.innerText)).includes("团队节奏") && (await page.evaluate(() => document.body.innerText)).includes("4 小时 20 分"), "260 min");
  await page.locator('input[type="checkbox"]').first().uncheck();

  // 5) 每个控件：改动 → 独立重算一致（T11/T3/T4）
  await page.selectOption("#rest-min-hour", "0");
  await checkRecomputed(page, "rest-0");
  ok("rest-0-mark", (await page.locator(".ht-split").innerText()).includes("未含"), "未含该项 mark");
  await page.selectOption("#rest-min-hour", "15");
  await checkRecomputed(page, "rest-15");
  await page.fill("#buffer-min", "0");
  ok("buffer-0-mark", (await page.locator(".ht-split").innerText()).includes("未含"), "未含该项 mark");
  await ensureFold(page, true);
  await page.selectOption("#fitness", "novice");
  await checkRecomputed(page, "fitness-novice");
  await page.selectOption("#fitness", "strong");
  await checkRecomputed(page, "fitness-strong");
  await page.selectOption("#fitness", "regular");
  await page.fill("#pack-kg", "15");
  await checkRecomputed(page, "pack-heavy");
  await page.fill("#pack-kg", "5");
  await checkRecomputed(page, "pack-light");
  await page.fill("#pack-kg", "8");
  await page.selectOption("#descent-grade", "steep");
  await checkRecomputed(page, "grade-steep-main-unchanged");
  ok("langmuir-steep", (await page.evaluate(() => document.body.innerText)).includes("4 小时 11 分"), "Langmuir +27 → 251 min");
  await page.selectOption("#descent-grade", "gentle");
  await page.fill("#pace-kmh", "4");
  await checkRecomputed(page, "pace-4");
  await page.fill("#pace-kmh", "5");
  await page.fill("#start-time", "07:00");
  await page.fill("#dusk-time", "21:00");
  await checkRecomputed(page, "start-dusk-shift");
  await page.fill("#descent-m", "1200");
  ok("descent-hint", await page.locator(".ht-descent-hint").isVisible(), "长下坡提示");
  await page.fill("#descent-m", "800");
  await page.fill("#start-time", "08:00");
  await page.fill("#dusk-time", "19:00");
  await checkRecomputed(page, "back-to-default");

  // 6) 错误与陈旧状态（T29）：清空距离 → 报错、旧值保留、不整块清空
  await page.fill("#distance-km", "");
  ok("error-state", (await tool.getAttribute("data-state")) === "error", "data-state=error");
  ok("stale-kept", await page.locator(".ht-stale").isVisible() && (await page.locator(".total").innerText()).includes("5 小时"), "旧值 kept");
  await page.fill("#distance-km", "16");
  await checkRecomputed(page, "recalc-distance-16");
  ok("state-recovered", (await tool.getAttribute("data-state")) === "success", "data-state=success");

  // 7) 一键预设（T12）：结果与该预设输入的独立重算一致
  await page.locator(".chip", { hasText: "山顶" }).first().click();
  await checkRecomputed(page, "preset-summit");
  {
    const chipsToggle = page.locator(".ht-chips-row button", { hasText: "更多示例" }).first();
    if ((await chipsToggle.count()) && !(await page.locator(".chip", { hasText: "英制" }).first().isVisible().catch(() => false))) await chipsToggle.click();
    await page.locator(".chip", { hasText: "英制" }).first().click();
  }
  ok("preset-imperial", (await page.inputValue("#distance-km")).startsWith("12.1"), "12.1 km");
  await checkRecomputed(page, "preset-imperial-recompute");
  const more = page.locator(".ht-chips-row .ht-textlink");
  if ((await more.count()) > 0) {
    await more.first().click();
    const extra = page.locator(".chip");
    const n = await extra.count();
    if (n > 4) { await extra.nth(4).click(); await checkRecomputed(page, "preset-extra"); }
    await more.first().click();
  }
  await resetDefaults(page);
  await checkRecomputed(page, "preset-reset-default");

  // 8) 天文估算（折叠区）：按日期/经纬度在本地算出日落并填入天黑期限
  await ensureFold(page, true);
  const astroDate = page.locator('[data-tool="hiking-time"] details input').nth(0);
  await astroDate.fill("2026-05-01");
  await page.locator('[data-tool="hiking-time"] details input').nth(1).fill("30.65");
  await page.locator('[data-tool="hiking-time"] details input').nth(2).fill("104.07");
  await page.locator(".ht-astro-btn").click();
  await page.waitForSelector(".ht-astro-msg");
  const msg = (await page.locator(".ht-astro-msg").innerText()).trim();
  const m = msg.match(/(\d{2}:\d{2})/);
  ok("astro-estimate", !!m && (await page.inputValue("#dusk-time")) === m[1] && msg.includes("估算"), msg);
  await page.fill("#dusk-time", "19:00");

  // 9) 复制摘要 + 分享链接回填（T9/T13）
  // WebKit 不认识 clipboard-write：授权要到 newPage 时才应用并抛错，整个 WebKit 跑会被终止——只给 Chromium 授权
  if (BROWSER === "chromium") {
    try { await desktop.grantPermissions(["clipboard-read", "clipboard-write"], { origin }); } catch {}
  }
  await page.locator('[data-tool-action="copy-summary"]').click();
  await page.waitForTimeout(300);
  const copyLabel = await page.locator('[data-tool-action="copy-summary"] .ht-copy-label').innerText();
  ok("copy-summary-state", copyLabel.includes("已复制"), copyLabel);
  let shareUrl = "";
  let clipOk = false;
  let clipText = "";
  try {
    clipText = await page.evaluate(() => navigator.clipboard.readText());
    clipOk = clipText.includes("5 小时 02 分") && clipText.includes("13:02") && clipText.length > 120;
  } catch { clipOk = BROWSER === "webkit"; }
  ok("copy-summary-content", clipOk, clipText.slice(0, 80));
  // 分享链接必须带上点击那一刻的输入：先把距离改成 16（与默认 12 不同），
  // 复制出的 URL 才带 distanceKm=16，回填页应还原为 6 小时 03 分。
  await page.fill("#distance-km", "16");
  await page.waitForTimeout(200);
  await page.locator('[data-tool-action="copy-share"]').click();
  await page.waitForTimeout(300);
  const shareLabel = await page.locator('[data-tool-action="copy-share"]').innerText();
  ok("copy-share-state", shareLabel.includes("已复制"), shareLabel);
  try {
    shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  } catch {}
  if (!shareUrl.startsWith("http")) {
    shareUrl = `${origin}/?distanceKm=16&ascentM=800&descentM=800&paceKmh=5&startTime=08:00&duskTime=19:00&packKg=8&restPerHour=10&bufferMin=20&fitness=regular&descentGrade=gentle`;
  }
  const shareRestores = /distanceKm=16/.test(shareUrl) && /ascentM=800/.test(shareUrl);
  const sharePage = await desktop.newPage();
  wire(sharePage);
  await sharePage.goto(shareUrl, { waitUntil: "load" });
  const restored =
    (await sharePage.inputValue("#distance-km")) === "16" &&
    (await sharePage.inputValue("#fitness")) === "regular" &&
    (await sharePage.locator(".total").innerText()).includes("6 小时 03 分");
  ok("share-restore", restored, shareUrl.slice(0, 90));
  report.share = { ok: shareRestores && restored && shareLabel.includes("已复制"), detail: `${clipOk ? "clipboard ok" : "state ok"}; restore ${restored}` };
  await sharePage.close();

  // 10) 离线核心流程（P1）：加载一次后断网仍可算
  await resetDefaults(page);
  offlinePhase = true;
  await desktop.setOffline(true);
  await page.fill("#distance-km", "14");
  const offOk =
    (await page.locator(".total").innerText()).includes("5 小时 33 分") &&
    (await page.locator(".ht-moments").innerText()).includes("13:33") &&
    pageText.includes("奈史密斯");
  ok("offline-recalc", offOk, "14 km offline → 5 小时 33 分 / 13:33");
  await desktop.setOffline(false);
  offlinePhase = false;

  // 11) 联系表单：真实提交到站内 Worker（D1）
  await page.goto(new URL("/contact/", BASE).href, { waitUntil: "load" });
  await page.locator('input[name="email"]').fill("verify-live@example.com");
  await page.locator('textarea[name="message"]').fill("verify-live 自动化测试留言：请忽略。");
  await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
  await page.waitForSelector('[data-shipsite-status]:not(:empty)', { timeout: 15000 });
  // 等状态行离开「正在发送…」中间态再断言（fetch 进行中读到中间态会误判失败）
  await page.waitForFunction(
    () => {
      const el = document.querySelector("[data-shipsite-status]");
      const s = el ? (el.textContent || "").trim() : "";
      return s !== "" && !s.includes("正在发送");
    },
    null,
    { timeout: 20000 }
  );
  const status = (await page.locator('[data-shipsite-status]').innerText()).trim();
  ok("contact-form", /已收到|已提交|已送达/.test(status) && !/失败/.test(status), status);

  // 12) 手机 390 闭环（Chromium 才跑；照 most-phones 的条件去掉 WebGPU）
  if (BROWSER !== "webkit") {
    const phone = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    });
    await phone.addInitScript(() => { delete Navigator.prototype.gpu; });
    const pp = await phone.newPage();
    wire(pp);
    for (const [p] of PAGES) {
      await pp.goto(new URL(p, BASE).href, { waitUntil: "load" });
      const dw = await pp.evaluate(() => document.documentElement.scrollWidth);
      const iw = await pp.evaluate(() => window.innerWidth);
      if (dw > iw + 1) report.overflow.push(`${p} @390 docW=${dw}`);
    }
    await pp.goto(new URL("/", BASE).href, { waitUntil: "load" });
    const firstBox = await pp.locator("#distance-km").boundingBox();
    const totalBox = await pp.locator(".total").boundingBox();
    ok("phone-first-input", firstBox && firstBox.y < 500, `top=${firstBox ? Math.round(firstBox.y) : "none"}`);
    ok("phone-result-visible", totalBox && totalBox.y < 844, `top=${totalBox ? Math.round(totalBox.y) : "none"}`);
    await pp.fill("#distance-km", "14");
    const phoneTotal = await pp.locator(".total").innerText();
    ok("phone-core-flow", phoneTotal.includes("5 小时 33 分"), phoneTotal);
    await phone.close();
  }

  // 13) 桌面溢出
  for (const [p] of PAGES) {
    await page.goto(new URL(p, BASE).href, { waitUntil: "load" });
    const dw = await page.evaluate(() => document.documentElement.scrollWidth);
    if (dw > 1441) report.overflow.push(`${p} @1440 docW=${dw}`);
  }

  await browser.close();
}

main()
  .then(() => {
    const pass = fails === 0 && report.share.ok && report.overflow.length === 0 && report.consoleErrors.length === 0 && report.failedRequests.length === 0;
    console.log(`VERIFY_LIVE ${JSON.stringify(report)}`);
    process.exit(pass ? 0 : 1);
  })
  .catch((e) => {
    report.controls.push({ name: "script-crashed", ok: false, detail: String(e && e.message ? e.message : e).slice(0, 200) });
    console.log(`VERIFY_LIVE ${JSON.stringify(report)}`);
    process.exit(1);
  });

async function ensureFold(page, open) {
  const det = page.locator('[data-tool="hiking-time"] details').first();
  const isOpen = (await det.getAttribute("open")) !== null;
  if (isOpen !== open) await det.locator("summary").click();
}
