// /fangfa/ —— 奈史密斯法则：公式、前提与本站的算法（指南页）。
// 与 /duibi/、/about/ 同族：松绿标题行（左 h1 + 导语 + 主动作，右配图）→
// 逐段讲解（标题、导语、逐条要点）→ 常见问题（问答与首页同一套 details 样式），
// 末段带回工具的主动作。文案按 content/fangfa.json 原样渲染，站长在 Studio
// 里重排即跟随；正文里对口径对比页的提及在文案中以 markdown 链接给出，
// 与其他正文一样经 inline() 原样渲染。
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Prose, inline } from "../site/prose";

type Props = { route: Route; content: PageContent; config: SiteConfig };

const HEAD_PHOTO = {
  src: "/images/derived/hands-map-notes.w960.webp",
  alt: "俯视一双手在摊开的地图上用笔做徒步笔记，写好的行程纸压在地图上",
  caption: "公式给的是底数；把负重、休息与缓冲补上，才是出发前能交给队友的时间",
};

export function FangfaPage({ route, content, config }: Props) {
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
              {s.table ? (
                <div className="table-block">
                  <div className="table-wrap">
                    <table className="data">
                      {s.table.caption ? <caption>{s.table.caption}</caption> : null}
                      <thead>
                        <tr>
                          {s.table.columns.map((column, index) => (
                            <th key={index} scope="col">{column}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {s.table.rows.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.cells.map((cell, cellIndex) => (
                              <td key={cellIndex}>{inline(cell, `r${rowIndex}c${cellIndex}`)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="table-note">
                    {inline("表中数值按奈史密斯原始常数手工算出，不含负重、体能、休息与缓冲；把任一行的数字填进[首页计算器](/)，奈史密斯口径的结果应与表中一致。", `${s.id}-note`)}
                  </p>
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

export default FangfaPage;
