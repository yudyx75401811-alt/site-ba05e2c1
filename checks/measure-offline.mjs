// checks/measure-offline.mjs — P1（无信号也能继续算）：页面加载一次后断网，
// 改输入仍即时重算，四种口径与时刻全部还在（事件埋点失败不算数）。
import { chromium } from "playwright";

const BASE = process.env.SHIPSITE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
let allOk = true;

await page.goto(new URL("/", BASE).href, { waitUntil: "load" });
await page.waitForSelector('[data-tool="hiking-time"]');
await page.context().setOffline(true);
await page.fill("#distance-km", "14");

const total = (await page.locator(".total").innerText()).trim();
const moments = await page.locator(".ht-moments").innerText();
// 四种口径对照表渲染在工具 region 之后的页面区块里：读整页
const methods = await page.evaluate(() => document.body.innerText);
const totalOk = total.includes("5 小时 33 分"); // 14 km：268 移动 + 45 休息 + 20 缓冲 = 333
const arrivalOk = moments.includes("13:33");    // 08:00 + 333 分
const methodsOk = ["奈史密斯", "朗缪尔", "托布勒", "DIN"].every((s) => methods.includes(s));
if (totalOk) console.log(`MEASURE {"name":"offline total","ok":true,"value":333,"unit":"min","detail":"14 km offline → ${total}"}`);
else { allOk = false; console.log(`MEASURE {"name":"offline total","ok":false,"value":null,"unit":"min","detail":"expected 5 小时 33 分 got ${total}"}`); }
if (arrivalOk) console.log('MEASURE {"name":"offline arrival","ok":true,"value":"13:33","unit":"clock","detail":"arrival still computed offline"}');
else { allOk = false; console.log(`MEASURE {"name":"offline arrival","ok":false,"value":null,"unit":"clock","detail":"got ${moments.replace(/\n/g, " ").slice(0, 80)}"}`); }
if (methodsOk) console.log('MEASURE {"name":"offline four calibers","ok":true,"value":4,"unit":"rows","detail":"method comparison still rendered offline"}');
else { allOk = false; console.log('MEASURE {"name":"offline four calibers","ok":false,"value":null,"unit":"rows","detail":"method comparison missing offline"}'); }

await page.context().setOffline(false);
await browser.close();
console.log(`MEASURE {"name":"offline summary","ok":${allOk},"unit":"checks","detail":"recalc + arrival + methods offline"}`);
process.exit(allOk ? 0 : 1);
