// 徒步时间计算器 — 计算引擎。
// 纯函数：输入为表单原始字符串，输出为结构化结果或字段级错误。
// 主口径（验收合同）：移动分钟 = round((距离 ÷ 平地步速 × 60 + 累计爬升 ÷ 600 × 60) × (1 + 背包公斤 ÷ 100) × 体能系数)
// 休息 = round(移动分钟 ÷ 60 × 每移动小时休息分钟)；总用时 = 移动 + 休息 + 缓冲。
// 对照口径：奈史密斯(1892)、奈史密斯+朗缪尔(1984)、托布勒(1993)、DIN 33466；等效平地距离用 Scarf(1992)。

export type RawInputs = {
  distanceKm: string;
  ascentM: string;
  descentM: string;
  paceKmh: string;
  startTime: string;
  duskTime: string;
  packKg: string;
  restPerHour: string;
  bufferMin: string;
  fitness: string; // novice | regular | strong
  descentGrade: string; // gentle | steep
};

export const FITNESS_TIERS = [
  { id: "novice", label: "新手 ×1.25", mult: 1.25 },
  { id: "regular", label: "常规 ×1.00", mult: 1.0 },
  { id: "strong", label: "强健 ×0.85", mult: 0.85 },
] as const;

export const REST_OPTIONS = [
  { value: "0", label: "不休息" },
  { value: "5", label: "每小时 5 分钟" },
  { value: "10", label: "每小时 10 分钟" },
  { value: "15", label: "每小时 15 分钟" },
] as const;

export const GRADE_OPTIONS = [
  { value: "gentle", label: "平缓（每 300 米 −10 分）" },
  { value: "steep", label: "陡峭（每 300 米 +10 分）" },
] as const;

/** T1 预填样例：打开页面即算出结果的真实行程 —— 12 公里、+800/−800 米、5 km/h，
 *  08:00 出发、19:00 天黑前返回。移动 4 小时 02 分，总用时 5 小时 02 分，
 *  抵达 13:02，最晚出发 13:58。 */
export const DEFAULT_RAW: RawInputs = {
  distanceKm: "12",
  ascentM: "800",
  descentM: "800",
  paceKmh: "5",
  startTime: "08:00",
  duskTime: "19:00",
  packKg: "8",
  restPerHour: "10",
  bufferMin: "20",
  fitness: "regular",
  descentGrade: "gentle",
};

export type FieldError = { field: string; message: string };
export type Warning = { field?: string; message: string };

export type MethodRow = {
  id: string;
  name: string;
  minutes: number;
  paceMinPerKm: number;
  note: string;
  correction?: number; // 朗缪尔修正（分钟，带符号）
};

export type BreakdownRow = { label: string; detail: string; minutes: number; signed: boolean };

export type HikeResult = {
  ok: true;
  moving: number;
  rest: number;
  buffer: number;
  total: number;
  startMin: number;
  duskMin: number;
  arrival: number; // 分钟（自 00:00）
  arrivalOverday: boolean;
  latestDeparture: number;
  latestOverday: boolean;
  margin: number; // 天黑余量（分钟，可为负）
  turnaround: number;
  avgSpeedKmh: number;
  paceMinPerKm: number;
  packMult: number;
  fitnessMult: number;
  fitnessLabel: string;
  descentGrade: "gentle" | "steep";
  langmuirCorrection: number;
  methods: MethodRow[];
  agreement: { min: number; max: number };
  team?: MethodRow;
  difficulty: { eqKm: number; level: string; levelIndex: number; description: string };
  breakdown: BreakdownRow[];
  warnings: Warning[];
  summary: string;
};

export type HikeFailure = { ok: false; error: FieldError; warnings: Warning[] };
export type HikeOutcome = HikeResult | HikeFailure;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

function parseNum(s: string): { value: number | null; invalid: boolean } {
  const t = s.trim().replace(",", ".");
  if (t === "") return { value: null, invalid: false };
  const n = Number(t);
  if (!Number.isFinite(n)) return { value: null, invalid: true };
  return { value: n, invalid: false };
}

export function parseClock(s: string): number | null {
  const t = s.trim();
  const m = /^(\d{1,2})[:：](\d{1,2})$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function fmtDuration(minutes: number): string {
  const m = Math.round(Math.abs(minutes));
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  return h > 0 ? `${h} 小时 ${mm} 分` : `${mm} 分钟`;
}

export function fmtClock(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function fmtNumber(n: number, digits = 1): string {
  return Number(n.toFixed(digits)).toString();
}

function fitnessFor(id: string) {
  return FITNESS_TIERS.find((t) => t.id === id) ?? FITNESS_TIERS[1];
}

function langmuirCorrectionMinutes(descentM: number, grade: "gentle" | "steep"): number {
  if (descentM <= 0) return 0;
  const raw = (descentM / 300) * 10;
  return grade === "gentle" ? -raw : raw;
}

// 托布勒徒步速度函数 v = 6·e^(−3.5·|s+0.05|)（s 为坡度 m/m），按上/下坡段分别计。
export function toblerMinutes(distanceKm: number, ascentM: number, descentM: number): number {
  const totalVert = ascentM + descentM;
  const dUp = totalVert > 0 ? distanceKm * (ascentM / totalVert) : distanceKm;
  const dDown = distanceKm - dUp;
  const speed = (slope: number) => 6 * Math.exp(-3.5 * Math.abs(slope + 0.05));
  let minutes = 0;
  if (dUp > 0) {
    const sUp = ascentM / (dUp * 1000);
    minutes += dUp / speed(sUp) * 60;
  }
  if (dDown > 0) {
    const sDown = descentM > 0 ? -descentM / (dDown * 1000) : 0;
    minutes += dDown / speed(sDown) * 60;
  }
  return minutes;
}

// DIN 33466：平地 4 km/h、上坡 300 米/小时、下坡 500 米/小时；取最大项，加其余项之和的一半。
export function dinMinutes(distanceKm: number, ascentM: number, descentM: number): number {
  const flat = (distanceKm / 4) * 60;
  const up = (ascentM / 300) * 60;
  const down = (descentM / 500) * 60;
  const items = [
    { v: flat, used: false },
    { v: up, used: false },
    { v: down, used: false },
  ];
  let maxIdx = 0;
  items.forEach((it, i) => {
    if (it.v > items[maxIdx].v) maxIdx = i;
  });
  items[maxIdx].used = true;
  const restSum = items.filter((it) => !it.used).reduce((a, b) => a + b.v, 0);
  return items[maxIdx].v + restSum / 2;
}

// Scarf(1992) 等效平地距离：距离 + 7.92 × 爬升公里数。
export function scarfEquivalentKm(distanceKm: number, ascentM: number): number {
  return distanceKm + 7.92 * (ascentM / 1000);
}

// NOAA 天文算法估算日落（本地时钟，按访客设备的时区）。极昼/极夜返回 polar。
export function estimateSunset(
  dateStr: string,
  lat: number,
  lon: number
): { ok: true; time: string } | { ok: false; reason: "invalid" | "polar" } {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateStr.trim());
  if (!m) return { ok: false, reason: "invalid" };
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return { ok: false, reason: "invalid" };
  }
  const jd = Date.UTC(y, mo - 1, d) / 86400000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const L0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
  const M = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const C =
    Math.sin(rad(M)) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(rad(2 * M)) * (0.019993 - 0.000101 * t) +
    Math.sin(rad(3 * M)) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 0.052954 * t;
  const appLong = trueLong - 0.00569 - 0.00478 * Math.sin(rad(omega));
  const meanObliq = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliq = meanObliq + 0.00256 * Math.cos(rad(omega));
  const decl = deg(Math.asin(Math.sin(rad(obliq)) * Math.sin(rad(appLong))));
  const varY = Math.tan(rad(obliq / 2)) ** 2;
  const eqTime =
    4 *
    deg(
      varY * Math.sin(rad(2 * L0)) -
        2 * e * Math.sin(rad(M)) +
        4 * e * varY * Math.sin(rad(M)) * Math.cos(rad(2 * L0)) -
        0.5 * varY ** 2 * Math.sin(rad(4 * L0)) -
        1.25 * e ** 2 * Math.sin(rad(2 * M))
    );
  const cosHA =
    Math.cos(rad(90.833)) / (Math.cos(rad(lat)) * Math.cos(rad(decl))) -
    Math.tan(rad(lat)) * Math.tan(rad(decl));
  if (cosHA < -1 || cosHA > 1) return { ok: false, reason: "polar" };
  const HA = deg(Math.acos(cosHA));
  const solarNoonUTC = 720 - 4 * lon - eqTime;
  const sunsetUTC = solarNoonUTC + 4 * HA;
  const tzOffset = new Date(y, mo - 1, d).getTimezoneOffset();
  const local = sunsetUTC - tzOffset;
  return { ok: true, time: fmtClock(local) };
}

export function computeHike(raw: RawInputs): HikeOutcome {
  const warnings: Warning[] = [];

  const dist = parseNum(raw.distanceKm);
  if (dist.value === null && !dist.invalid) {
    return { ok: false, error: { field: "distance-km", message: "先填路线长度" }, warnings };
  }
  if (dist.invalid) {
    return { ok: false, error: { field: "distance-km", message: "路线长度要是数字，例如 12.5" }, warnings };
  }
  const distanceKm = dist.value as number;
  if (distanceKm < 0) {
    return { ok: false, error: { field: "distance-km", message: "路线长度不能是负数" }, warnings };
  }

  const asc = parseNum(raw.ascentM);
  if (asc.value === null && !asc.invalid) {
    return { ok: false, error: { field: "ascent-m", message: "先填累计爬升" }, warnings };
  }
  if (asc.invalid) {
    return { ok: false, error: { field: "ascent-m", message: "累计爬升要是数字，例如 800" }, warnings };
  }
  const ascentM = asc.value as number;
  if (ascentM < 0) {
    return { ok: false, error: { field: "ascent-m", message: "累计爬升不能是负数" }, warnings };
  }

  const pace = parseNum(raw.paceKmh);
  if (pace.value === null && !pace.invalid) {
    return { ok: false, error: { field: "pace-kmh", message: "先填平地步速" }, warnings };
  }
  if (pace.invalid) {
    return { ok: false, error: { field: "pace-kmh", message: "平地步速要是数字，例如 5" }, warnings };
  }
  const paceKmh = pace.value as number;
  if (paceKmh <= 0) {
    return { ok: false, error: { field: "pace-kmh", message: "平地步速需要大于 0" }, warnings };
  }

  const startMin = parseClock(raw.startTime);
  if (startMin === null) {
    return { ok: false, error: { field: "start-time", message: "先填出发时间，例如 08:00" }, warnings };
  }
  const duskMin = parseClock(raw.duskTime);
  if (duskMin === null) {
    return { ok: false, error: { field: "dusk-time", message: "先填天黑期限，例如 19:00" }, warnings };
  }

  // 可选项：缺失或没看懂时按 0 处理并提示，不阻断计算。
  const opt = (s: string, label: string): number => {
    const p = parseNum(s);
    if (p.value === null && !p.invalid) return 0;
    if (p.invalid || (p.value as number) < 0) {
      warnings.push({ field: label, message: `${label}没看懂，先按 0 计算` });
      return 0;
    }
    return p.value as number;
  };
  const descentRaw = parseNum(raw.descentM);
  const descentM =
    descentRaw.value === null && !descentRaw.invalid ? 0 : descentRaw.invalid || (descentRaw.value as number) < 0 ? 0 : (descentRaw.value as number);
  if (descentRaw.invalid) warnings.push({ field: "descent-m", message: "累计下降没看懂，先按 0 计算" });
  const packKg = opt(raw.packKg, "背包重量");
  const bufferMin = opt(raw.bufferMin, "缓冲时间");
  const restOpt = parseNum(raw.restPerHour);
  const restPerHour = restOpt.value === null || restOpt.invalid || restOpt.value < 0 || restOpt.value > 60 ? 10 : restOpt.value;
  if (restOpt.invalid) warnings.push({ field: "rest-min-hour", message: "每小时休息没看懂，先按 10 分钟算" });

  const tier = fitnessFor(raw.fitness);
  const grade: "gentle" | "steep" = raw.descentGrade === "steep" ? "steep" : "gentle";

  const baseMinutes = (distanceKm / paceKmh) * 60 + (ascentM / 600) * 60;
  const packMult = 1 + packKg / 100;
  const moving = Math.round(baseMinutes * packMult * tier.mult);
  const rest = Math.round((moving / 60) * restPerHour);
  const total = moving + rest + Math.round(bufferMin);
  const buffer = Math.round(bufferMin);

  const arrivalRaw = startMin + total;
  const arrivalOverday = arrivalRaw >= 1440;
  const arrival = ((arrivalRaw % 1440) + 1440) % 1440;
  const latestRaw = duskMin - total;
  const latestOverday = latestRaw < 0;
  const latestDeparture = ((latestRaw % 1440) + 1440) % 1440;
  const margin = duskMin - arrivalRaw;
  const turnaround = ((duskMin - Math.round(total / 2)) % 1440 + 1440) % 1440;

  const avgSpeedKmh = moving > 0 ? distanceKm / (moving / 60) : 0;
  const paceMinPerKm = distanceKm > 0 ? moving / distanceKm : 0;

  // 四种对照口径（按各自原始常数，不含负重、体能、休息）。
  const naismithRaw = (distanceKm / 5) * 60 + (ascentM / 600) * 60;
  const langmuirRaw = naismithRaw + langmuirCorrectionMinutes(descentM, grade);
  const langmuirCorrection = Math.round(langmuirCorrectionMinutes(descentM, grade));
  const naismith = Math.round(naismithRaw);
  const langmuir = Math.round(langmuirRaw);
  const tobler = Math.round(toblerMinutes(distanceKm, ascentM, descentM));
  const din = Math.round(dinMinutes(distanceKm, ascentM, descentM));

  const methods: MethodRow[] = [
    {
      id: "naismith",
      name: "奈史密斯法则",
      minutes: naismith,
      paceMinPerKm: distanceKm > 0 ? naismith / distanceKm : 0,
      note: "平地 5 km/h；每爬升 600 米加 1 小时（1892）",
    },
    {
      id: "naismith-langmuir",
      name: "奈史密斯＋朗缪尔",
      minutes: langmuir,
      paceMinPerKm: distanceKm > 0 ? langmuir / distanceKm : 0,
      note: grade === "gentle" ? "平缓下坡每 300 米减 10 分钟（1984）" : "陡峭下坡每 300 米加 10 分钟（1984）",
      correction: langmuirCorrection,
    },
    {
      id: "tobler",
      name: "托布勒速度函数",
      minutes: tobler,
      paceMinPerKm: distanceKm > 0 ? tobler / distanceKm : 0,
      note: "v = 6·e^(−3.5·|s+0.05|)，按上下坡分段（1993）",
    },
    {
      id: "din",
      name: "DIN 33466",
      minutes: din,
      paceMinPerKm: distanceKm > 0 ? din / distanceKm : 0,
      note: "平地 4 km/h、上 300 米/小时、下 500 米/小时；取大项加其余之和的一半",
    },
  ];
  const minutesList = methods.map((m) => m.minutes);
  const agreement = { min: Math.min(...minutesList), max: Math.max(...minutesList) };

  const teamBase = (distanceKm / 4) * 60 + (ascentM / 450) * 60;
  const teamMinutes = Math.round(teamBase + langmuirCorrectionMinutes(descentM, grade));
  const team: MethodRow = {
    id: "team",
    name: "团队节奏",
    minutes: teamMinutes,
    paceMinPerKm: distanceKm > 0 ? teamMinutes / distanceKm : 0,
    note: "4 km/h 平速 + 每小时爬升 450 米，含朗缪尔下坡修正",
    correction: langmuirCorrection,
  };

  // 难度：Scarf 等效平地距离，按访客自己的体能档校准阈值。
  const eqKm = scarfEquivalentKm(distanceKm, ascentM);
  const effectiveEq = eqKm * tier.mult;
  const levels = [
    { name: "简单", max: 10, description: "适合任何人的半天行程" },
    { name: "中等", max: 16, description: "需要基本体能的一天行程" },
    { name: "困难", max: 21, description: "需要付出较大努力的全日徒步" },
    { name: "费力", max: 26, description: "长距离大爬升，建议早出发并带足补给" },
    { name: "极难", max: Infinity, description: "接近一天极限，建议分段或改为过夜路线" },
  ];
  let levelIndex = levels.findIndex((l) => effectiveEq < l.max);
  if (levelIndex < 0) levelIndex = levels.length - 1;
  const difficulty = {
    eqKm,
    level: levels[levelIndex].name,
    levelIndex,
    description: levels[levelIndex].description,
  };

  // 主口径逐步拆解（带符号；总行等于结果井的大数字）。
  const packDelta = moving - Math.round(baseMinutes * tier.mult);
  const fitnessDelta = Math.round(baseMinutes * tier.mult) - Math.round(baseMinutes);
  const baseRounded = Math.round(baseMinutes);
  const breakdown: BreakdownRow[] = [
    { label: "平地基础", detail: `${fmtNumber(distanceKm, 2)} 公里 ÷ ${fmtNumber(paceKmh, 2)} km/h × 60`, minutes: Math.round((distanceKm / paceKmh) * 60), signed: true },
    { label: "爬升基础", detail: `${fmtNumber(ascentM, 0)} 米 ÷ 600 米 × 60`, minutes: Math.round((ascentM / 600) * 60), signed: true },
    { label: "基础小计", detail: "上两行相加", minutes: baseRounded, signed: false },
    { label: "体能", detail: `${tier.label}`, minutes: fitnessDelta, signed: true },
    { label: "负重", detail: `${fmtNumber(packKg, 1)} 公斤 ×${fmtNumber(packMult, 2)}`, minutes: packDelta, signed: true },
    { label: "移动小计", detail: "口径的移动时间", minutes: moving, signed: false },
    { label: "休息", detail: `每移动小时 ${fmtNumber(restPerHour, 0)} 分钟`, minutes: rest, signed: true },
    { label: "缓冲", detail: "找路、拍照、零头", minutes: buffer, signed: true },
    { label: "总用时", detail: "移动 + 休息 + 缓冲", minutes: total, signed: false },
  ];

  if (distanceKm > 60) warnings.push({ message: "路线超过 60 公里，一天走完不现实，注意分段与过夜安排。" });
  if (margin < 0) warnings.push({ message: "预计抵达晚于天黑期限，建议更早出发或缩短路线。" });

  const gradeLabel = grade === "gentle" ? "平缓" : "陡峭";
  const summary = [
    `【徒步时间估算】${fmtNumber(distanceKm, 2)} 公里 · 爬升 +${fmtNumber(ascentM, 0)} 米 / 下降 −${fmtNumber(descentM, 0)} 米`,
    `移动 ${fmtDuration(moving)} ＋ 休息 ${fmtDuration(rest)} ＋ 缓冲 ${fmtDuration(buffer)} ＝ 总用时 ${fmtDuration(total)}`,
    `出发 ${fmtClock(startMin)} → 预计 ${fmtClock(arrival)} 抵达；最晚 ${fmtClock(latestDeparture)} 出发（${fmtClock(duskMin)} 天黑前）`,
    `四种口径 ${fmtDuration(agreement.min)}–${fmtDuration(agreement.max)} · 等效平地 ${fmtNumber(eqKm, 1)} 公里（${difficulty.level}）`,
    `口径：平地步速 ${fmtNumber(paceKmh, 2)} km/h · 负重 ${fmtNumber(packKg, 1)} 公斤（×${fmtNumber(packMult, 2)}）· 每移动小时休息 ${fmtNumber(restPerHour, 0)} 分钟 · 缓冲 ${fmtDuration(buffer)}`,
    `—— 徒步时间计算器（浏览器本地计算，输入不上传）`,
  ].join("\n");

  return {
    ok: true,
    moving,
    rest,
    buffer,
    total,
    startMin,
    duskMin,
    arrival,
    arrivalOverday,
    latestDeparture,
    latestOverday,
    margin,
    turnaround,
    avgSpeedKmh,
    paceMinPerKm,
    packMult,
    fitnessMult: tier.mult,
    fitnessLabel: tier.label,
    descentGrade: grade,
    langmuirCorrection,
    methods,
    agreement,
    team,
    difficulty,
    breakdown,
    warnings,
    summary,
  };
}

// 分享链接：把全部输入编进 URL 查询串，无账户、无服务器。
const SHARE_KEYS: (keyof RawInputs)[] = [
  "distanceKm",
  "ascentM",
  "descentM",
  "paceKmh",
  "startTime",
  "duskTime",
  "packKg",
  "restPerHour",
  "bufferMin",
  "fitness",
  "descentGrade",
];

export function encodeShare(raw: RawInputs): string {
  const p = new URLSearchParams();
  SHARE_KEYS.forEach((k) => {
    if (raw[k]) p.set(k, raw[k]);
  });
  return p.toString();
}

export function decodeShare(search: string): Partial<RawInputs> {
  const p = new URLSearchParams(search);
  const out: Partial<RawInputs> = {};
  SHARE_KEYS.forEach((k) => {
    const v = p.get(k);
    if (v !== null) out[k] = v;
  });
  return out;
}
