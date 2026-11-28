// /contact/ —— 联系我们。
// 版式：左栏标题与三类留言卡片；右栏留言表单（结果井的深色面板）；
// 下方一行两栏（回复时间 | 帮不了什么）。手机上标题后紧跟表单。
// 表单数据 POST 到本站自己的 Worker（/api/_site/contact），存进站点 D1。
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { inline, Prose } from "../site/prose";
import { ContactForm } from "./ContactForm";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export function ContactPage({ route, content, config }: Props) {
  const t = uiStringsFor(config.language);
  const write = content.sections[0];
  const after = content.sections.slice(1);
  const cta = content.ctas.find((c) => c.primary) ?? content.ctas[0];
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="page-head contact-head">
          <div className="wrap contact-grid">
            <div className="contact-title">
              <h1>{content.h1 ?? content.title}</h1>
              {content.heroText ? <p className="doc-lead">{inline(content.heroText, "hero")}</p> : null}
              {cta ? (
                <a className="primary contact-cta" href={cta.href}>
                  {cta.label}
                </a>
              ) : null}
            </div>
            {write ? (
              <div className="contact-info-col" id={write.id}>
                <div className="sec-head">
                  <h2>{write.title}</h2>
                </div>
                <Prose text={write.body} className="sec-body" />
                {write.items && write.items.length > 0 ? (
                  <div className="sec-cards contact-cards">
                    {write.items.map((it) => (
                      <article className="card" key={it.title}>
                        <h3>{it.title}</h3>
                        <p>{inline(it.body, it.title)}</p>
                      </article>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="contact-form-col">
              <div className="form-card">
                <h2 className="form-title">{t.contact.formLabel}</h2>
                <ContactForm strings={t.contact} />
              </div>
            </div>
            {after.length > 0 ? (
              <div className="contact-after">
                {after.map((s) => (
                  <div className="prose-col" id={s.id} key={s.id}>
                    <div className="sec-head">
                      <h2>{s.title}</h2>
                    </div>
                    <Prose text={s.body} className="sec-body" />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}

export default ContactPage;
