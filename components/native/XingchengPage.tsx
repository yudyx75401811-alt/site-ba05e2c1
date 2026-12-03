// /xingcheng/ —— 徒步能不能一天走完：四个数字帮你判断（指南页）。
// 与 /fangfa/、/duibi/ 同族：松绿标题行（左 h1 + 导语 + 主动作，右配图）→
// 逐段讲解（标题、导语、逐条要点）→ 常见问题（问答与首页同一套 details 样式），
// 末段带回工具的主动作。文案按 content/xingcheng.json 原样渲染，站长在 Studio
// 里重排即跟随；正文里对方法页、对比页的提及在文案中以 markdown 链接给出，
// 与其他正文一样经 inline() 原样渲染。
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Prose, inline } from "../site/prose";

type Props = { route: Route; content: PageContent; config: SiteConfig };

const HEAD_PHOTO = {
  src: "/images/derived/ridge-dawn.w960.webp",
  alt: "日出时分层叠的山脊，太阳在左侧山口泛出晨光，山谷里蒙着薄雾",
  caption: "可用日长是四个数字里最硬的一个：同一条山脊，夏天和冬天给出的答案可能相反",
};

export function XingchengPage({ route, content, config }: Props) {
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

export default XingchengPage;
