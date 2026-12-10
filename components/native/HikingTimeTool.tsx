"use client";

// 徒步时间计算器：破晓算台。参数列 → 金色等号 → 结果井。
// 所有计算在浏览器本地同步完成（lib/hiking.ts），无请求、无假进度。
// DOM 契约：data-tool="hiking-time"；每个输入 data-tool-input=<spec id>；
// 结果在唯一元素 data-tool-output 里；根元素 data-state="success" | "error"。
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_RAW,
  computeHike,
  decodeShare,
  encodeShare,
  estimateSunset,
  fmtClock,
  fmtDuration,
  fmtNumber,
  type RawInputs,
} from "../../lib/hiking";
import { track, trackTaskError } from "../../lib/track";
import { fill, type UiStrings } from "../../lib/ui-strings";

type ComputeResult = ReturnType<typeof computeHike>;
type Good = Extract<ComputeResult, { ok: true }>;
type Bad = Extract<ComputeResult, { ok: false }>;

const PRESET_GRADE: Record<string, string> = {
  dayHike: "gentle",
  summit: "steep",
  easyLoop: "gentle",
  imperial: "gentle",
};

function signedMinutes(minutes: number, signed: boolean): string {
  if (!signed) return fmtDuration(Math.abs(minutes));
  if (minutes === 0) return "±0";
  return `${minutes < 0 ? "−" : "+"}${fmtDuration(Math.abs(minutes))}`;
}

export function HikingTimeTool({ strings, tags }: { strings: UiStrings; tags: string[] }) {
  const t = strings.tool;
  const [raw, setRaw] = useState<RawInputs>(DEFAULT_RAW);
  const computed = useMemo(() => computeHike(raw), [raw]);
  const [lastGood, setLastGood] = useState<Good | null>(null);
  const [team, setTeam] = useState(false);
  const [moreExamples, setMoreExamples] = useState(false);
  const [foldOpen, setFoldOpen] = useState(false); // 默认收起：让算台的输入—结果闭环保持在一屏内（P4/P5）
  const [astro, setAstro] = useState({ date: "", lat: "", lon: "" });
  const [astroMsg, setAstroMsg] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [shareState, setShareState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (computed.ok) setLastGood(computed);
  }, [computed]);

  // 天文估算的日期默认今天；分享链接带参数时还原全部输入。
  useEffect(() => {
    setAstro((a) => (a.date ? a : { ...a, date: new Date().toISOString().slice(0, 10) }));
    const patch = decodeShare(window.location.search);
    if (Object.keys(patch).length > 0) setRaw((r) => ({ ...r, ...patch }));
  }, []);

  // 「更多参数」默认收起：高级项一次点击可达（P4/P5）。

  const startedRef = useRef(false);
  const completedRef = useRef(false);
  function change(key: keyof RawInputs) {
    return (value: string) => {
      setRaw((r) => ({ ...r, [key]: value }));
      if (!startedRef.current) {
        startedRef.current = true;
        track("task_start", { tool: "hiking-time" }, tags);
      }
    };
  }
  useEffect(() => {
    if (computed.ok && startedRef.current && !completedRef.current) {
      completedRef.current = true;
      track("task_complete", { tool: "hiking-time", totalMin: computed.total }, tags);
    }
  }, [computed, tags]);

  const result: Good | null = computed.ok ? computed : lastGood;
  const stale = !computed.ok && result !== null;
  const error: Bad | null = computed.ok ? null : computed;
  const state = computed.ok ? "success" : "error";

  const copyTimer = useRef<number | null>(null);
  function flash(setter: (s: "idle" | "copied" | "failed") => void, value: "copied" | "failed") {
    setter(value);
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => {
      setCopyState("idle");
      setShareState("idle");
    }, 2200);
  }
  async function copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    }
  }
  async function copySummary() {
    if (!result) return;
    const ok = await copyText(result.summary);
    flash(setCopyState, ok ? "copied" : "failed");
    track("export", { kind: "summary", ok }, tags);
    if (!ok) trackTaskError("copy_summary_failed", tags);
  }
  async function copyShare() {
    const query = encodeShare(raw);
    const url = `${window.location.origin}${window.location.pathname}${query ? `?${query}` : ""}`;
    const ok = await copyText(url);
    flash(setShareState, ok ? "copied" : "failed");
    track("export", { kind: "share-link", ok }, tags);
    if (!ok) trackTaskError("copy_share_failed", tags);
  }
  function applyPreset(id: string) {
    const patch = t.presets[id] ?? {};
    setRaw({ ...DEFAULT_RAW, ...patch, fitness: "regular", descentGrade: PRESET_GRADE[id] ?? "gentle" } as RawInputs);
    track("preset_used", { preset: id }, tags);
  }
  function resetDefaults() {
    setRaw(DEFAULT_RAW);
    setAstroMsg(null);
  }
  function runAstronomy() {
    const lat = Number(astro.lat);
    const lon = Number(astro.lon);
    if (!astro.date || astro.lat.trim() === "" || astro.lon.trim() === "" || Number.isNaN(lat) || Number.isNaN(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      setAstroMsg(t.astronomy.invalid);
      return;
    }
    const res = estimateSunset(astro.date, lat, lon);
    if (!res.ok) {
      setAstroMsg(t.astronomy.polar);
      return;
    }
    change("duskTime")(res.time);
    setAstroMsg(`${res.time}${t.astronomy.estimatedMark} ${t.astronomy.note}`);
  }

  const err = (field: string) => (error !== null && error.error.field === field ? error.error.message : null);

  return (
    <>
      <section className="ht-root" data-capability="hiking-time" data-operation="formula" data-tool="hiking-time" data-state={state} aria-label={t.regionLabel}>
      <p className="ht-badge" role="note">{t.badge}</p>
      <div className="bench">
        <div className="bench-params">
          <div className="ht-grid2">
            <Field id="distance-km" field={raw.distanceKm} label={t.fields.distance.label} hint={t.fields.distance.hint} placeholder={t.fields.distance.placeholder} onValue={change("distanceKm")} error={err("distance-km")} />
            <Field id="ascent-m" field={raw.ascentM} label={t.fields.ascent.label} hint={t.fields.ascent.hint} placeholder={t.fields.ascent.placeholder} onValue={change("ascentM")} error={err("ascent-m")} />
            <Field id="descent-m" field={raw.descentM} label={t.fields.descent.label} hint={t.fields.descent.hint} placeholder={t.fields.descent.placeholder} onValue={change("descentM")} error={err("descent-m")} />
            <Field id="pace-kmh" field={raw.paceKmh} label={t.fields.pace.label} hint={t.fields.pace.hint} placeholder={t.fields.pace.placeholder} onValue={change("paceKmh")} error={err("pace-kmh")} />
          </div>
          <div className="ht-grid2">
            <Field id="start-time" field={raw.startTime} label={t.fields.start.label} hint={t.fields.start.hint} placeholder={t.fields.start.placeholder} onValue={change("startTime")} error={err("start-time")} />
            <Field id="dusk-time" field={raw.duskTime} label={t.fields.dusk.label} hint={t.fields.dusk.hint} placeholder={t.fields.dusk.placeholder} onValue={change("duskTime")} error={err("dusk-time")} />
          </div>
          <div className="ht-grid3">
            <div className="ht-field">
              <label htmlFor="pack-kg">{t.fields.pack.label}</label>
              <input
                id="pack-kg"
                data-tool-input="pack-kg"
                type="number"
                inputMode="decimal"
                min={0}
                step={1}
                autoComplete="off"
                value={raw.packKg}
                placeholder={t.fields.pack.placeholder}
                onChange={(e) => change("packKg")(e.target.value)}
                aria-describedby="pack-kg-hint"
              />
              <p className="ht-hint" id="pack-kg-hint">
                {t.fields.pack.hint}
              </p>
            </div>
            <div className="ht-field">
              <label htmlFor="rest-min-hour">{t.fields.rest.label}</label>
              <select id="rest-min-hour" data-tool-input="rest-min-hour" value={raw.restPerHour} onChange={(e) => change("restPerHour")(e.target.value)}>
                {t.restOptions.map((label, i) => (
                  <option key={label} value={String([0, 5, 10, 15][i])}>
                    {label}
                  </option>
                ))}
              </select>
              <p className="ht-hint">{t.fields.rest.hint}</p>
            </div>
            <Field id="buffer-min" field={raw.bufferMin} label={t.fields.buffer.label} hint={t.fields.buffer.hint} placeholder={t.fields.buffer.placeholder} onValue={change("bufferMin")} error={err("buffer-min")} />
          </div>
          {/* 体能与下坡是访客常调的个人参数：常驻可见（折叠里的控件真实访客与自动
              化访客都点不到）；只有日落估算这种可选增强收进折叠。 */}
          <div className="ht-grid2 ht-personal">
            <div className="ht-field">
              <label htmlFor="fitness">{t.fields.fitness.label}</label>
              <select id="fitness" data-tool-input="fitness" value={raw.fitness} onChange={(e) => change("fitness")(e.target.value)}>
                {t.fitnessOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ht-field">
              <label htmlFor="descent-grade">{t.fields.grade.label}</label>
              <select id="descent-grade" data-tool-input="descent-grade" value={raw.descentGrade} onChange={(e) => change("descentGrade")(e.target.value)}>
                {t.gradeOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <div className="eq" aria-hidden="true">
          =
        </div>
        <div className="well">
          <div data-tool-output role="region" aria-live="polite" aria-label={t.outputLabel}>
            {stale && error ? (
              <p className="ht-stale" role="status">
                {error.error.message}
                {t.staleSuffix}
              </p>
            ) : null}
            {!result && error ? <p className="ht-empty">{error.error.message}</p> : null}
            {result ? (
              <>
                <p className="ht-total-label">{t.totalLabel}</p>
                <p className="total" key={result.total}>
                  {fmtDuration(result.total)}
                </p>
                <p className="ht-formula">
                  {(raw.distanceKm || "—") + " 公里 ÷ " + (raw.paceKmh || "—") + " km/h ＋ " + (raw.ascentM || "0") + " 米 ÷ 600 米，体能 ×" + fmtNumber(result.fitnessMult, 2) + "，负重 ×" + fmtNumber(result.packMult, 2)}
                </p>
                <div className="ht-split">
                  <SplitRow label={t.movingLabel} minutes={result.moving} share={result.total > 0 ? result.moving / result.total : 0} mark={null} />
                  <SplitRow label={t.restLabel} minutes={result.rest} share={result.total > 0 ? result.rest / result.total : 0} mark={result.rest === 0 ? t.notIncluded : null} />
                  <SplitRow label={t.bufferLabel} minutes={result.buffer} share={result.total > 0 ? result.buffer / result.total : 0} mark={result.buffer === 0 ? t.notIncluded : null} />
                </div>
                <DaylightBand
                  startMin={result.startMin}
                  movingMin={result.moving}
                  arrival={result.arrival}
                  duskMin={result.duskMin}
                  margin={result.margin}
                  strings={strings}
                />
                <div className="ht-moments">
                  <div className="ht-moment">
                    <span>{t.moments.arrival}</span>
                    <b>{fmtClock(result.arrival)}</b>
                  </div>
                  <div className="ht-moment">
                    <span>{t.moments.latest}</span>
                    <b>{fmtClock(result.latestDeparture)}</b>
                  </div>
                  <div className="ht-moment">
                    <span>{t.moments.margin}</span>
                    <b>{result.margin < 0 ? `−${fmtDuration(-result.margin)}` : fmtDuration(result.margin)}</b>
                  </div>
                </div>
                <p className="ht-turnaround">
                  {t.moments.turnaround} <b>{fmtClock(result.turnaround)}</b> · {t.moments.turnaroundNote}
                </p>
                {result.margin < 0 ? (
                  <p className="ht-warn" role="status">
                    {t.marginWarn}
                  </p>
                ) : null}
                {Number(raw.descentM || "0") >= 600 ? (
                  <p className="ht-descent-hint">{fill(t.descentHint, { meters: fmtNumber(Number(raw.descentM), 0), grade: raw.descentGrade === "steep" ? t.gradeSteep : t.gradeGentle })}</p>
                ) : null}
                <p className="ht-avg">{fill(t.avgLine, { speed: fmtNumber(result.avgSpeedKmh, 1), pace: fmtNumber(result.paceMinPerKm, 1) })}</p>
              </>
            ) : null}
          </div>
          <div className="ht-actions capability-actions">
            <button type="button" className="primary ht-copy" data-tool-action="copy-summary" onClick={copySummary} disabled={!result}>
              <svg className="ht-copy-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                <rect className="ht-copy-rect" x="9" y="9" width="11" height="11" rx="1.5" />
                <path className="ht-copy-check" d="M5 12.5l3.5 3.5L16 8.5" fill="none" />
              </svg>
              <span className="ht-copy-label">{copyState === "copied" ? t.copied : copyState === "failed" ? strings.contact.error : t.copySummary}</span>
              <span className="ht-copy-bubble" aria-hidden="true">
                {t.copied}
              </span>
            </button>
            <button type="button" className="ht-textlink" data-tool-action="copy-share" onClick={copyShare}>
              {shareState === "copied" ? t.shareCopied : t.copyShare}
            </button>
          </div>
        </div>
        {/* 日落估算是可选增强：桌面在参数列之下（网格第二行第一列），
            手机在结果井之下——不占首屏，结果先见。 */}
        <details className="ht-fold" open={foldOpen} onToggle={(e) => setFoldOpen((e.target as HTMLDetailsElement).open)}>
          <summary>{t.foldSummary}</summary>
          <div className="ht-fold-body">
            <fieldset className="ht-astro">
              <legend>{t.astronomy.legend}</legend>
              <div className="ht-astro-grid">
                <label className="ht-astro-cell">
                  <span>{t.astronomy.dateLabel}</span>
                  <input type="date" value={astro.date} onChange={(e) => setAstro({ ...astro, date: e.target.value })} placeholder={t.astronomy.datePlaceholder} />
                </label>
                <label className="ht-astro-cell">
                  <span>{t.astronomy.latLabel}</span>
                  <input inputMode="decimal" value={astro.lat} onChange={(e) => setAstro({ ...astro, lat: e.target.value })} placeholder="30.25" />
                </label>
                <label className="ht-astro-cell">
                  <span>{t.astronomy.lonLabel}</span>
                  <input inputMode="decimal" value={astro.lon} onChange={(e) => setAstro({ ...astro, lon: e.target.value })} placeholder="120.16" />
                </label>
              </div>
              <button type="button" className="ghost ht-astro-btn" onClick={runAstronomy}>
                {t.astronomy.button}
              </button>
              {astroMsg ? <p className="ht-hint ht-astro-msg" role="status">{astroMsg}</p> : null}
            </fieldset>
          </div>
        </details>
        <div className="ht-chips-row">
        <span className="ht-chips-label" aria-hidden="true">
          {t.chipsTitle}
        </span>
        {t.chips.map((chip) => (
          <button key={chip.preset} type="button" className="chip" data-shipsite-example={chip.preset} onClick={() => applyPreset(chip.preset)}>
            {chip.label}
          </button>
        ))}
        {moreExamples
          ? t.chipsMore.map((chip) => (
              <button key={chip.preset} type="button" className="chip" data-shipsite-example={chip.preset} onClick={() => applyPreset(chip.preset)}>
                {chip.label}
              </button>
            ))
          : null}
        <button type="button" className="ht-textlink" onClick={() => setMoreExamples((v) => !v)} aria-expanded={moreExamples}>
          {moreExamples ? t.fewerExamples : t.moreExamples}
        </button>
        <button type="button" className="ht-textlink" onClick={resetDefaults}>
          {t.resetDefaults}
        </button>
      </div>
        <p className="ht-example-credit" data-shipsite-example-credit>
          {t.chipsCredit}
        </p>
      </div>
      </section>
      {result ? <MethodsPanel result={result} strings={strings} team={team} onTeam={setTeam} /> : null}
    </>
  );
}

function Field({
  id,
  field,
  label,
  hint,
  placeholder,
  onValue,
  error,
}: {
  id: string;
  field: string;
  label: string;
  hint: string;
  placeholder: string;
  onValue: (value: string) => void;
  error: string | null;
}) {
  return (
    <div className={"ht-field" + (error ? " is-error" : "")}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        data-tool-input={id}
        value={field}
        placeholder={placeholder}
        inputMode="decimal"
        autoComplete="off"
        onChange={(e) => onValue(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-hint` : undefined}
      />
      <p className="ht-hint" id={`${id}-hint`}>
        {error ?? hint}
      </p>
    </div>
  );
}

function SplitRow({ label, minutes, share, mark }: { label: string; minutes: number; share: number; mark: string | null }) {
  return (
    <div className="ht-split-row">
      <span className="ht-split-label">{label}</span>
      <span className="ht-split-bar" aria-hidden="true">
        <i style={{ width: `${Math.max(Math.min(share * 100, 100), minutes > 0 ? 2 : 0)}%` }} />
      </span>
      <b>{fmtDuration(minutes)}</b>
      {mark ? <em className="ht-notincluded">{mark}</em> : null}
    </div>
  );
}

function DaylightBand({
  startMin,
  movingMin,
  arrival,
  duskMin,
  margin,
  strings,
}: {
  startMin: number;
  movingMin: number;
  arrival: number;
  duskMin: number;
  margin: number;
  strings: UiStrings;
}) {
  const t = strings.tool;
  const bandStart = Math.min(6 * 60, startMin, duskMin - 30);
  const bandEnd = Math.max(20 * 60, duskMin, arrival) + 30;
  const span = Math.max(bandEnd - bandStart, 60);
  const pct = (m: number) => Math.min(Math.max(((m - bandStart) / span) * 100, 0), 100);
  const seg = (a: number, b: number) => ({ left: `${pct(a)}%`, width: `${Math.max(pct(b) - pct(a), 0)}%` });
  const label = `${fmtClock(startMin)} 出发，${fmtClock(arrival)} 抵达，${fmtClock(duskMin)} 天黑，天黑余量 ${fmtDuration(Math.max(margin, 0))}`;
  return (
    <div className="ht-band">
      <div className="ht-band-track" role="img" aria-label={label}>
        <span className="seg seg-pre" style={seg(bandStart, startMin)} />
        <span className="seg seg-move" style={seg(startMin, startMin + movingMin)} />
        <span className="seg seg-rest" style={seg(startMin + movingMin, arrival)} />
        <span className="seg seg-spare" style={seg(arrival, duskMin)} />
        <span className="seg seg-night" style={seg(duskMin, bandEnd)} />
        <span className="seg-duskline" style={{ left: `${pct(duskMin)}%` }} />
      </div>
      <div className="ht-band-labels" aria-hidden="true">
        <span style={{ left: `max(22px, ${pct(startMin)}%)` }}>{fmtClock(startMin)}</span>
        <span style={{ left: `${pct(arrival)}%` }}>{fmtClock(arrival)}</span>
        <span className="ht-band-dusk" style={{ left: `${pct(duskMin)}%` }}>
          {fmtClock(duskMin)} {t.bandDuskLabel}
        </span>
      </div>
    </div>
  );
}

function MethodsPanel({
  result,
  strings,
  team,
  onTeam,
}: {
  result: Good;
  strings: UiStrings;
  team: boolean;
  onTeam: (v: boolean) => void;
}) {
  const t = strings.tool;
  const nameOf = (id: string) => (t.methodNames as Record<string, string>)[id] ?? id;
  const langmuirNote = fill(t.methodNotes.langmuir, {
    side: result.descentGrade === "steep" ? t.descentSideSteep : t.descentSideGentle,
    signed: `${result.descentGrade === "steep" ? "+" : "−"}${Math.abs(result.langmuirCorrection)}`,
  });
  return (
    <div className="ht-methods">
      <h2>{t.methodsTitle}</h2>
      <p className="ht-methods-intro">{t.methodsIntro}</p>
      <div className="ht-table-wrap">
        <table className="ht-table">
          <thead>
            <tr>
              <th scope="col">{t.methodHeader}</th>
              <th scope="col">{t.timeHeader}</th>
              <th scope="col">{t.paceHeader}</th>
              <th scope="col">{t.noteHeader}</th>
            </tr>
          </thead>
          <tbody>
            {result.methods.map((m) => (
              <tr key={m.id}>
                <th scope="row">{nameOf(m.id)}</th>
                <td>{fmtDuration(m.minutes)}</td>
                <td>
                  {fmtNumber(m.paceMinPerKm, 1)} {t.paceUnit}
                </td>
                <td>{m.id === "naismith-langmuir" ? langmuirNote : m.note}</td>
              </tr>
            ))}
            {team && result.team ? (
              <tr className="ht-team-row">
                <th scope="row">{t.teamName}</th>
                <td>{fmtDuration(result.team.minutes)}</td>
                <td>
                  {fmtNumber(result.team.paceMinPerKm, 1)} {t.paceUnit}
                </td>
                <td>{t.teamNote}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="ht-agreement">{fill(t.agreement, { a: fmtDuration(result.agreement.min), b: fmtDuration(result.agreement.max) })}</p>
      <label className="ht-toggle">
        <input type="checkbox" checked={team} onChange={(e) => onTeam(e.target.checked)} />
        <span>{t.teamToggle}</span>
      </label>

      <div className="ht-difficulty">
        <h3>
          {t.difficultyTitle}：<b>{result.difficulty.level}</b>
        </h3>
        <p>
          {t.difficultyEq} <b>{fmtNumber(result.difficulty.eqKm, 1)} 公里</b> — {result.difficulty.description}
        </p>
        <div className="ht-levels" aria-hidden="true">
          {t.difficultyLevels.map((name, i) => (
            <span key={name} className={i === result.difficulty.levelIndex ? "is-active" : undefined}>
              {name}
            </span>
          ))}
        </div>
        <p className="ht-diff-note">
          {t.scarfNote} {fill(t.difficultyCalib, { tier: result.fitnessLabel })}
        </p>
      </div>

      <div className="ht-breakdown">
        <h3>{t.breakdownTitle}</h3>
        <div className="ht-table-wrap">
          <table className="ht-table ht-table-breakdown">
            <tbody>
              {result.breakdown.map((row) => (
                <tr key={row.label} className={row.label === "总用时" || row.label === "移动小计" || row.label === "基础小计" ? "is-subtotal" : undefined}>
                  <th scope="row">{row.label}</th>
                  <td>{row.detail}</td>
                  <td className="ht-num">{signedMinutes(row.minutes, row.signed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ht-errorband">
        <h3>{t.errorBandTitle}</h3>
        <p>
          {t.errorBandText}{" "}
          <a href={t.errorBandLink} target="_blank" rel="noopener noreferrer">
            {t.errorBandLinkLabel}
          </a>
        </p>
      </div>

      <p className="ht-sources">
        <b>{t.sourcesTitle}：</b>
        {t.sources.map((s, i) => (
          <span key={s.url}>
            {i > 0 ? "；" : ""}
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          </span>
        ))}
        ，{t.sourcesUpdated}
      </p>
    </div>
  );
}
