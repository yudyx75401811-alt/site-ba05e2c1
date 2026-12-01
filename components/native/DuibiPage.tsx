// /duibi/ —— 口径对比：徒步时间计算器哪个好、几种常用估时口径怎么选。
// 与 /about/ 同族：松绿标题行（左 h1 + 导语 + 主动作，右配图）→ 逐段口径对照
// （标题、导语、逐条对照行）→ 常见问题（问答与首页同一套 details 样式）。
// 各段按 content/duibi.json 的数组顺序渲染，站长在 Studio 里重排即跟随。
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Prose, inline } from "../site/prose";

type Props = { route: Route; content: PageContent; config: SiteConfig };

const HEAD_PHOTO = {
  src: "/images/derived/hikers-checking-phone.w960.webp",
  alt: "两名背着大包的徒步者沿碎石高山草甸上的窄土路向前走",
  caption: "同一条路，路标、App 和队友的记录常给出不同的时间——差在用的是哪种口径",
};

export function DuibiPage({ route, content, config }: Props) {
  const t = uiStringsFor(config.language);
  const primary = content.ctas.find((c) => c.primary) ?? content.ctas[0];
  const secondary = content.ctas.find((c) => c !== primary);
  const lastSection = content.sections.length - 1;
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="page-head">
          <div className="wrap page-head-grid">
            <div className="page-head-copy">
              <h1>{content.h1 ?? content.title}</h1>
              {content.heroText ? (
                <p className="page-head-lead">{inline(content.heroText, "lead")}</p>
              ) : null}
              {primary || secondary ? (
                <div className="hero-ctas">
                  {primary ? (
                    <a className="primary hero-cta" href={primary.href}>
                      {primary.label}
                    </a>
                  ) : null}
                  {secondary ? (
                    <a className="hero-cta" href={secondary.href}>
                      {secondary.label}
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
            <figure className="page-head-photo">
              <img src={HEAD_PHOTO.src} alt={HEAD_PHOTO.alt} />
              <figcaption>{HEAD_PHOTO.caption}</figcaption>
            </figure>
          </div>
        </section>
        {content.sections.map((s, i) => (
          <section className={i % 2 === 1 ? "sec sec-tone" : "sec"} id={s.id} key={s.id}>
            <div className="wrap">
              <div className="sec-head">
                <h2>{s.title}</h2>
              </div>
              {s.body ? (
                <Prose text={s.body} className={i === 0 ? "sec-body sec-lead" : "sec-body"} />
              ) : null}
              {s.items && s.items.length > 0 ? (
                <div className="cmp-rows">
                  {s.items.map((it) => (
                    <div className="cmp-row" key={it.title}>
                      <h3>{it.title}</h3>
                      <p>{inline(it.body, it.title)}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              {i === lastSection && primary ? (
                <a className="primary hero-cta duibi-cta" href={primary.href}>
                  {primary.label}
                </a>
              ) : null}
            </div>
          </section>
        ))}
        {content.faq && content.faq.length > 0 ? (
          <section className="sec sec-tone" id="faq">
            <div className="wrap faq-wrap">
              <div className="sec-head">
                <h2>{t.faqTitle}</h2>
              </div>
              <div className="faq-list">
                {content.faq.map((f) => (
                  <details className="faq-item" key={f.question}>
                    <summary>{f.question}</summary>
                    <p>{inline(f.answer, f.question)}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        ) : null}
        {route.lastModified ? (
          <div className="wrap">
            <p className="page-freshness">
              {t.freshnessLabel}：
              <time dateTime={route.lastModified}>{route.lastModified}</time>
            </p>
          </div>
        ) : null}
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}

export default DuibiPage;
