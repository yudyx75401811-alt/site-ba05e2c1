"use client";

// 联系表单（客户端）：POST /api/_site/contact，站点自己的 Worker 存进 D1。
// 所有界面词从 lib/ui-strings.ts 由页面按语言传入；本组件不读站点配置。
import { useState, type FormEvent } from "react";
import type { UiStrings } from "../../lib/ui-strings";
import { trackTaskError } from "../../lib/track";

type Props = { strings: UiStrings["contact"] };

export function ContactForm({ strings: s }: Props) {
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setSending(true);
    setStatus(s.sending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
          path: typeof location !== "undefined" ? location.pathname : "/",
        }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (res.ok && body?.ok) {
        setStatus(s.success);
        form.reset();
      } else {
        setStatus(`${s.error}${s.tryAgain}`);
        trackTaskError("contact_send_failed");
      }
    } catch {
      setStatus(`${s.error}${s.tryAgain}`);
      trackTaskError("contact_send_failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <form data-shipsite-contact onSubmit={onSubmit}>
      <div className="f-row">
        <label htmlFor="cf-name">{s.nameLabel}</label>
        <input id="cf-name" name="name" type="text" autoComplete="name" placeholder={s.namePlaceholder} />
      </div>
      <div className="f-row">
        <label htmlFor="cf-email">{s.emailLabel}</label>
        <input id="cf-email" name="email" type="email" required autoComplete="email" placeholder={s.emailPlaceholder} />
      </div>
      <div className="f-row">
        <label htmlFor="cf-message">{s.messageLabel}</label>
        <textarea id="cf-message" name="message" rows={7} required placeholder={s.messagePlaceholder} />
      </div>
      <p className="contact-hint">{s.requiredHint}</p>
      <button type="submit" className="primary contact-send" disabled={sending}>
        {sending ? s.sending : s.submit}
      </button>
      <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}

export default ContactForm;
