// Pure route-time engine for the hiking time calculator.
// Naismith base: 5 km/h on level ground + one hour per 600 m of ascent.
// Personal pace and pack correction apply to that complete base; descent is
// retained in the trip summary but is not silently added to the main formula.
export type RouteTimeInputs = {
  distanceKm: string;
  ascentM: string;
  descentM: string;
  date: string;
  startTime: string;
  sunsetTime: string;
  darkTime: string;
  pacePercent: string;
  packKg: string;
  restMinPerHour: string;
  bufferMin: string;
  turnaroundRatio: string;
};

export const DEFAULT_ROUTE_TIME: RouteTimeInputs = {
  distanceKm: "",
  ascentM: "",
  descentM: "",
  date: "",
  startTime: "",
  sunsetTime: "",
  darkTime: "",
  pacePercent: "100",
  packKg: "0",
  restMinPerHour: "10",
  bufferMin: "30",
  turnaroundRatio: "50",
};

export type RouteTimeErrorCode =
  | "required"
  | "number"
  | "distanceZero"
  | "negative"
  | "paceZero"
  | "clock"
  | "date";

export type RouteTimeResult = {
  ok: true;
  baseMinutes: number;
  movingMinutes: number;
  restMinutes: number;
  bufferMinutes: number;
  totalMinutes: number;
  arrivalMinutes: number;
  sunsetMarginMinutes: number;
  darkMarginMinutes: number;
  latestStartMinutes: number;
  turnaroundMinutes: number;
  flatPaceKmh: number;
  movingPaceMinPerKm: number;
  arrivalNextDay: boolean;
  warnings: ("sunset" | "dark" | "turnaround")[];
  startMin: number;
  sunsetMin: number;
  darkMin: number;
  arrivalRaw: number;
  summary: string;
};

export type RouteTimeOutcome =
  | RouteTimeResult
  | { ok: false; field: keyof RouteTimeInputs; code: RouteTimeErrorCode };

export function parseClock(value: string): number | null {
  const match = /^(\d{1,2})[:：](\d{1,2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatClock(value: number): string {
  const minutes = ((Math.round(value) % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function formatDuration(value: number): string {
  const minutes = Math.round(Math.abs(value));
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return hours > 0 ? `${hours} 小时 ${rest} 分` : `${minutes} 分钟`;
}

function numberValue(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function requiredNumber(
  raw: RouteTimeInputs,
  field: keyof RouteTimeInputs,
): { value: number } | { ok: false; field: keyof RouteTimeInputs; code: RouteTimeErrorCode } {
  const value = numberValue(raw[field]);
  if (value === null) return { ok: false, field, code: "required" };
  if (Number.isNaN(value)) return { ok: false, field, code: "number" };
  return { value };
}

export function computeRouteTime(raw: RouteTimeInputs): RouteTimeOutcome {
  const distance = requiredNumber(raw, "distanceKm");
  if (!("value" in distance)) return distance;
  if (distance.value === 0) return { ok: false, field: "distanceKm", code: "distanceZero" };
  if (distance.value < 0) return { ok: false, field: "distanceKm", code: "negative" };

  const ascent = requiredNumber(raw, "ascentM");
  if (!("value" in ascent)) return ascent;
  if (ascent.value < 0) return { ok: false, field: "ascentM", code: "negative" };
  const descent = requiredNumber(raw, "descentM");
  if (!("value" in descent)) return descent;
  if (descent.value < 0) return { ok: false, field: "descentM", code: "negative" };

  const pace = requiredNumber(raw, "pacePercent");
  if (!("value" in pace)) return pace;
  if (pace.value === 0) return { ok: false, field: "pacePercent", code: "paceZero" };
  if (pace.value < 0) return { ok: false, field: "pacePercent", code: "negative" };
  const pack = requiredNumber(raw, "packKg");
  if (!("value" in pack)) return pack;
  if (pack.value < 0) return { ok: false, field: "packKg", code: "negative" };
  const restRate = requiredNumber(raw, "restMinPerHour");
  if (!("value" in restRate)) return restRate;
  if (restRate.value < 0) return { ok: false, field: "restMinPerHour", code: "negative" };
  const buffer = requiredNumber(raw, "bufferMin");
  if (!("value" in buffer)) return buffer;
  if (buffer.value < 0) return { ok: false, field: "bufferMin", code: "negative" };
  const ratio = requiredNumber(raw, "turnaroundRatio");
  if (!("value" in ratio)) return ratio;
  if (ratio.value < 0) return { ok: false, field: "turnaroundRatio", code: "negative" };

  for (const field of ["startTime", "sunsetTime", "darkTime"] as const) {
    if (!raw[field].trim()) return { ok: false, field, code: "required" };
    if (parseClock(raw[field]) === null) return { ok: false, field, code: "clock" };
  }
  if (!raw.date.trim()) return { ok: false, field: "date", code: "required" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return { ok: false, field: "date", code: "date" };

  const start = parseClock(raw.startTime) as number;
  const sunset = parseClock(raw.sunsetTime) as number;
  const dark = parseClock(raw.darkTime) as number;
  const baseMinutes = (distance.value / 5) * 60 + (ascent.value / 600) * 60;
  const movingMinutes = Math.round(baseMinutes * (100 / pace.value) * (1 + pack.value / 100));
  const restMinutes = Math.round((movingMinutes / 60) * restRate.value);
  const bufferMinutes = Math.round(buffer.value);
  const totalMinutes = movingMinutes + restMinutes + bufferMinutes;
  const arrivalRaw = start + totalMinutes;
  const boundedRatio = Math.min(100, ratio.value);
  const warnings: RouteTimeResult["warnings"] = [];
  if (sunset - arrivalRaw < 0) warnings.push("sunset");
  if (dark - arrivalRaw < 0) warnings.push("dark");
  if (ratio.value > 100) warnings.push("turnaround");

  return {
    ok: true,
    baseMinutes: Math.round(baseMinutes),
    movingMinutes,
    restMinutes,
    bufferMinutes,
    totalMinutes,
    arrivalMinutes: arrivalRaw,
    sunsetMarginMinutes: sunset - arrivalRaw,
    darkMarginMinutes: dark - arrivalRaw,
    latestStartMinutes: dark - totalMinutes,
    turnaroundMinutes: start + Math.round(totalMinutes * (boundedRatio / 100)),
    flatPaceKmh: 5 * (pace.value / 100),
    movingPaceMinPerKm: distance.value > 0 ? movingMinutes / distance.value : 0,
    arrivalNextDay: arrivalRaw >= 1440,
    warnings,
    startMin: start,
    sunsetMin: sunset,
    darkMin: dark,
    arrivalRaw,
    summary: `徒步日期 ${raw.date}，预计 ${formatClock(arrivalRaw)} 抵达。`,
  };
}
