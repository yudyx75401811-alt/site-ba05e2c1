"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { DEFAULT_ROUTE_TIME, computeRouteTime, formatClock, formatDuration, type RouteTimeInputs, type RouteTimeResult } from "../../lib/route-time";
import type { UiStrings } from "../../lib/ui-strings";

type Strings = UiStrings["routeTime"];
type State = "empty" | "working" | "valid" | "error";
type Failure = { field: keyof RouteTimeInputs; code: string };
type FieldProps = { id: keyof RouteTimeInputs; label: string; value: string; unit?: string; type?: "number" | "date" | "time"; min?: string; max?: string; hint?: string; error?: string; onChange: (key: keyof RouteTimeInputs, value: string) => void };
const PRIMARY: (keyof RouteTimeInputs)[] = ["distanceKm", "ascentM", "descentM", "date", "startTime", "sunsetTime", "darkTime"];
const ADVANCED: (keyof RouteTimeInputs)[] = ["pacePercent", "packKg", "restMinPerHour", "bufferMin", "turnaroundRatio"];
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function Field({ id, label, value, unit, type = "number", min = "0", max, hint, error, onChange }: FieldProps) {
  const helpId = `${id}-help`;
  return <div className={`rt-field${error ? " has-error" : ""}`}>
    <label htmlFor={id}>{label}{unit && <span className="rt-unit">{unit}</span>}</label>
    <input id={id} name={id} data-tool-input={id.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)} type={type} inputMode={type === "number" ? "decimal" : undefined} min={type === "number" ? min : undefined} max={type === "number" ? max : undefined} step={type === "number" ? "any" : undefined} value={value} required aria-invalid={Boolean(error)} aria-describedby={(hint || error) ? helpId : undefined} onChange={(e) => onChange(id, e.target.value)} />
    {hint && !error && <span className="rt-field-hint" id={helpId}>{hint}</span>}
    {error && <span className="rt-field-error" id={helpId} role="alert">{error}</span>}
  </div>;
}

export function HikingTimeTool({ strings: t }: { strings: Strings }) {
  const [raw, setRaw] = useState<RouteTimeInputs>({ ...DEFAULT_ROUTE_TIME });
  const [state, setState] = useState<State>("empty");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [result, setResult] = useState<RouteTimeResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (result && window.matchMedia("(max-width: 699px)").matches) outputRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [result]);

  const missing = PRIMARY.find((key) => raw[key].trim() === "");
  const errorFor = (key: keyof RouteTimeInputs) => {
    if (failure?.field !== key) return undefined;
    if (failure.code === "required") return t.errors.required;
    if (failure.code === "number") return t.errors.number;
    if (failure.code === "distanceZero") return t.errors.distanceZero;
    if (failure.code === "negative") return t.errors.negative;
    if (failure.code === "paceZero") return t.errors.paceZero;
    if (failure.code === "clock") return t.errors.clock;
    return t.errors.date;
  };
  function change(key: keyof RouteTimeInputs, value: string) {
    setRaw((old) => ({ ...old, [key]: value }));
    setState("empty"); setFailure(null); setResult(null); setCopied(false); setCopyFailed(false);
  }
  function showFailure(next: Failure) {
    setFailure(next); setResult(null); setState("error");
    if (ADVANCED.includes(next.field)) setOptionsOpen(true);
    requestAnimationFrame(() => document.getElementById(next.field)?.focus());
  }
  function calculate(event: FormEvent) {
    event.preventDefault();
    if (state === "working") return;
    if (missing) { showFailure({ field: missing, code: "required" }); return; }
    const outcome = computeRouteTime(raw);
    if (!outcome.ok) { showFailure({ field: outcome.field, code: outcome.code }); return; }
    setFailure(null); setCopied(false); setCopyFailed(false); setState("working");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { setResult(outcome); setState("valid"); }, 140);
  }
  function reset() {
    if (timer.current) clearTimeout(timer.current);
    setRaw({ ...DEFAULT_ROUTE_TIME }); setState("empty"); setFailure(null); setResult(null); setCopied(false); setCopyFailed(false); setOptionsOpen(false);
    requestAnimationFrame(() => document.getElementById("distanceKm")?.focus());
  }
  async function copySummary() {
    if (!result) return;
    setCopyFailed(false);
    try { await navigator.clipboard.writeText(result.summary); setCopied(true); }
    catch {
      try {
        const area = document.createElement("textarea"); area.value = result.summary; area.style.position = "fixed"; area.style.opacity = "0";
        document.body.appendChild(area); area.select(); const ok = document.execCommand("copy"); area.remove();
        if (!ok) throw new Error("copy"); setCopied(true);
      } catch { setCopied(false); setCopyFailed(true); }
    }
  }

  const primaryLabel = state === "working" ? t.working : missing === "distanceKm" ? t.missingDistance : missing ? t.missingRequired : t.ready;
  const nextDay = result ? result.arrivalMinutes >= 1440 : false;

  return <section className="ht-root rt-root" data-tool="hiking-time" data-capability="hiking-time" data-operation="formula" data-state={state === "valid" ? "done" : state === "empty" ? "idle" : state} aria-label={t.regionLabel}>
    <form className="ht-controls rt-controls" onSubmit={calculate} noValidate>
      <div className="rt-primary-grid">
        <Field id="distanceKm" label={t.distanceLabel} unit={t.distanceUnit} value={raw.distanceKm} error={errorFor("distanceKm")} onChange={change} />
        <Field id="ascentM" label={t.ascentLabel} unit={t.verticalUnit} value={raw.ascentM} error={errorFor("ascentM")} onChange={change} />
        <Field id="descentM" label={t.descentLabel} unit={t.verticalUnit} value={raw.descentM} error={errorFor("descentM")} onChange={change} />
        <Field id="date" label={t.dateLabel} type="date" value={raw.date} error={errorFor("date")} onChange={change} />
        <Field id="startTime" label={t.startLabel} type="time" value={raw.startTime} error={errorFor("startTime")} onChange={change} />
        <Field id="sunsetTime" label={t.sunsetLabel} type="time" value={raw.sunsetTime} error={errorFor("sunsetTime")} onChange={change} />
        <Field id="darkTime" label={t.darkLabel} type="time" value={raw.darkTime} error={errorFor("darkTime")} onChange={change} />
      </div>
      <details className="ht-fold rt-options" open={optionsOpen} onToggle={(e) => setOptionsOpen(e.currentTarget.open)}>
        <summary className="ht-fold-summary">{t.options}</summary>
        <div className="rt-options-grid ht-fold-body">
          <Field id="pacePercent" label={t.paceLabel} unit={t.percentUnit} value={raw.pacePercent} min="1" hint={t.optionsHint} error={errorFor("pacePercent")} onChange={change} />
          <Field id="packKg" label={t.packLabel} unit={t.packUnit} value={raw.packKg} error={errorFor("packKg")} onChange={change} />
          <Field id="restMinPerHour" label={t.restLabel} unit={t.restUnit} value={raw.restMinPerHour} max="60" error={errorFor("restMinPerHour")} onChange={change} />
          <Field id="bufferMin" label={t.bufferLabel} unit={t.minuteUnit} value={raw.bufferMin} error={errorFor("bufferMin")} onChange={change} />
          <Field id="turnaroundRatio" label={t.turnaroundLabel} unit={t.percentUnit} value={raw.turnaroundRatio} max="100" error={errorFor("turnaroundRatio")} onChange={change} />
        </div>
      </details>
      <div className="ht-action-row rt-action-row"><button type="submit" className="primary ht-submit rt-submit" aria-disabled={Boolean(missing) || state === "working"} aria-busy={state === "working"}>{primaryLabel}</button></div>
      {state === "working" && <div className="rt-working" role="status"><span>{t.working}</span><progress aria-label={t.working} /></div>}
    </form>

    {result && <div className="ht-result rt-result" ref={outputRef}><div className="ht-result-inner rt-result-inner" data-tool-output data-state="valid" role="region" aria-label={t.resultRegion}>
      <div className="ht-total-block rt-total-block"><span className="ht-total-label">{t.totalLabel}</span><strong className="ht-total-value total">{formatDuration(result.totalMinutes)}</strong></div>
      <dl className="rt-breakdown">
        <div data-field="moving-min"><dt>{t.movingLabel}</dt><dd>{formatDuration(result.movingMinutes)}</dd></div>
        <div data-field="rest-min"><dt>{t.restResultLabel}</dt><dd>{formatDuration(result.restMinutes)}</dd></div>
        <div data-field="buffer-min"><dt>{t.bufferResultLabel}</dt><dd>{formatDuration(result.bufferMinutes)}</dd></div>
      </dl>
      <div className="ht-moments rt-moments">
        <div data-field="arrival"><span className="ht-moment-label">{t.arrivalLabel}</span><strong className="ht-moment-value">{formatClock(result.arrivalMinutes)}{nextDay && <small>{t.nextDay}</small>}</strong></div>
        <div data-field="latest-start"><span className="ht-moment-label">{t.latestLabel}</span><strong className="ht-moment-value">{formatClock(result.latestStartMinutes)}</strong></div>
        <div data-field="turnaround"><span className="ht-moment-label">{t.turnaroundResultLabel}</span><strong className="ht-moment-value">{formatClock(result.turnaroundMinutes)}</strong></div>
      </div>
      <Timeline result={result} t={t} />
      <dl className="rt-margins">
        <div data-field="margin"><dt>{t.sunsetMarginLabel}</dt><dd>{formatDuration(Math.abs(result.sunsetMarginMinutes))} <small>{result.sunsetMarginMinutes >= 0 ? t.before : t.after}</small></dd></div>
        <div data-field="dark-margin"><dt>{t.darkMarginLabel}</dt><dd>{formatDuration(Math.abs(result.darkMarginMinutes))} <small>{result.darkMarginMinutes >= 0 ? t.before : t.after}</small></dd></div>
      </dl>
      <dl className="rt-pace-readout"><div data-field="pace-kmh"><dt>{t.flatPaceLabel}</dt><dd>{result.flatPaceKmh.toFixed(1)} km/h</dd></div><div><dt>{t.movingPaceLabel}</dt><dd>{result.movingPaceMinPerKm.toFixed(1)} {t.minutesPerKm}</dd></div></dl>
      {result.warnings.length > 0 && <ul className="rt-warnings">{result.warnings.map((warning) => <li key={warning}>{warning === "sunset" ? t.sunsetWarning : warning === "dark" ? t.darkWarning : t.turnaroundWarning}</li>)}</ul>}
      <div className="ht-result-actions rt-result-actions"><button type="button" className="secondary" data-shipsite-export="summary" onClick={copySummary}>{copied ? t.copied : t.copy}</button><button type="button" className="text-action" onClick={reset}>{t.reset}</button></div>
      <p className={`rt-copy-status${copyFailed ? " is-error" : ""}`} role="status" aria-live="polite">{copyFailed ? t.copyFailed : copied ? t.copied : ""}</p>
    </div></div>}
  </section>;
}

function Timeline({ result, t }: { result: RouteTimeResult; t: Strings }) {
  const day = 1440;
  let end = result.darkMin < result.startMin ? result.darkMin + day : result.darkMin;
  const sunset = result.sunsetMin < result.startMin ? result.sunsetMin + day : result.sunsetMin;
  end = Math.max(end, sunset, result.arrivalMinutes, result.startMin + 1);
  const span = end - result.startMin;
  const at = (minutes: number) => clamp(((minutes - result.startMin) / span) * 100, 0, 100);
  const arrival = at(result.arrivalMinutes);
  return <figure className="ht-timeline rt-timeline"><figcaption>{t.timelineCaption}</figcaption>
    <div className="rt-track" aria-hidden="true"><span className="rt-elapsed" style={{ width: `${arrival}%` }} /><i className="rt-marker is-start" style={{ left: "0%" }} /><i className="rt-marker is-arrival" style={{ left: `${arrival}%` }} /><i className="rt-marker is-sunset" style={{ left: `${at(sunset)}%` }} /><i className="rt-marker is-dark" style={{ left: `${at(end)}%` }} /></div>
    <div className="rt-track-labels"><span>{t.timelineStart}<b>{formatClock(result.startMin)}</b></span><span>{t.timelineArrival}<b>{formatClock(result.arrivalMinutes)}</b></span><span>{t.timelineSunset}<b>{formatClock(result.sunsetMin)}</b></span><span>{t.timelineDark}<b>{formatClock(result.darkMin)}</b></span></div>
  </figure>;
}

export default HikingTimeTool;
