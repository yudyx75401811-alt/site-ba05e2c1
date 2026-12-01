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

// task_error：核心动作失败时上报一条，props.reason 是本站自己的短代码
// （例如 copy_summary_failed），绝不带错误原文或访客输入。
export function trackTaskError(reason: string, tags: string[] = []): void {
  track("task_error", { reason }, tags);
}

// page_view：每次页面浏览上报。本标签页第一次浏览（sessionStorage 旗标）或
// 来路是别的站点时，props 带 entrance:true；entrance 再带 returning（localStorage
// 只记首次来访日期，非个人身份，不加 id）。存储不可用就不带对应旗标。
export function trackPageView(): void {
  try {
    let firstInTab = false;
    try {
      if (sessionStorage.getItem("shipsite_pv") === "1") {
        firstInTab = false;
      } else {
        sessionStorage.setItem("shipsite_pv", "1");
        firstInTab = true;
      }
    } catch {
      firstInTab = false; /* 存储不可用：只按来路判断 */
    }
    let crossSite = false;
    try {
      const ref = document.referrer ? new URL(document.referrer) : null;
      crossSite = !!ref && ref.host !== location.host;
    } catch {
      crossSite = false;
    }
    const entrance = firstInTab || crossSite;
    const props: Record<string, unknown> = { entrance };
    if (entrance) {
      try {
        const today = new Date().toISOString().slice(0, 10);
        const first = localStorage.getItem("shipsite_first_visit");
        if (!first) localStorage.setItem("shipsite_first_visit", today);
        props.returning = !!first && first !== today;
      } catch {
        /* 无 localStorage：不带 returning 旗标 */
      }
    }
    track("page_view", props);
  } catch {
    /* 上报失败不影响页面 */
  }
}
