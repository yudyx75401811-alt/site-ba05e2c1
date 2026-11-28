"use client";

// 站点自己的匿名事件上报：POST /api/_site/events（站点自己的 Worker，写入 D1）。
// 不含任何个人身份信息；sendBeacon 优先，失败静默。

export function track(name: string, props: Record<string, unknown> = {}, tags: string[] = []): void {
  try {
    const body = JSON.stringify({
      name,
      path: typeof location !== "undefined" ? location.pathname : "/",
      props: { ...props, tags },
      occurredAt: new Date().toISOString(),
    });
    const url = "/api/_site/events";
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    } else if (typeof fetch !== "undefined") {
      fetch(url, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
    }
  } catch {
    /* 上报失败不影响工具 */
  }
}
