// /about/ —— 关于本站：计算口径与数据来源。
// 版式：松绿标题行（左 h1，右配图）→「本站是什么」导语段 →
// 两组双栏散文（口径 | 限制；不做什么 | 谁在维护 + 进入工具的主按钮）。
// 各段按 content/about.json 的数组顺序渲染：第一段作导语，其余两两成行。
import type { PageContent, PageSection } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Prose } from "../site/prose";

type Props = { route: Route; content: PageContent; config: SiteConfig };

const HEAD_PHOTO = {
  src: "/images/derived/plan-table-map.w480.webp",
  alt: "俯视木桌：摊开的地图、铅笔与笔记本，一人手指地图上的路线",
  caption: "路程、爬升与配速都从出发前的这一步来——工具的输入就是这张桌上的数字",
};

export function AboutPage({ route, content, config }: Props) {
  const [intro, ...rest] = content.sections;
  const cta = content.ctas.find((c) => c.primary) ?? content.ctas[0];
  const rows: PageSection[][] = [];
  for (let i = 0; i < rest.length; i += 2) rows.push(rest.slice(i, i + 2));
  const lastRow = rows.length - 1;
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="page-head">
          <div className="wrap page-head-grid">
            <div className="page-head-copy">
              <h1>{content.h1 ?? content.title}</h1>
            </div>
            <figure className="page-head-photo">
              <img src={HEAD_PHOTO.src} alt={HEAD_PHOTO.alt} />
              <figcaption>{HEAD_PHOTO.caption}</figcaption>
            </figure>
          </div>
        </section>
        {intro ? (
          <section className="sec" id={intro.id}>
            <div className="wrap">
              <div className="sec-head">
                <h2>{intro.title}</h2>
              </div>
              <Prose text={intro.body} className="sec-body sec-lead" />
            </div>
          </section>
        ) : null}
        {rows.map((row, ri) => (
          <section
            className={ri % 2 === 1 ? "sec sec-tone" : "sec"}
            key={row.map((s) => s.id).join("-")}
          >
            <div className="wrap duo duo-prose">
              {row.map((s, si) => (
                <div className="prose-col" id={s.id} key={s.id}>
                  <div className="sec-head">
                    <h2>{s.title}</h2>
                  </div>
                  <Prose text={s.body} className="sec-body" />
                  {s.id === "how-it-calculates" ? (
                    <p className="section-link">
                      几种常用估时口径放在一起比：<a href="/duibi/">五种口径对照与适用路线</a>。
                    </p>
                  ) : null}
                  {ri === lastRow && si === row.length - 1 && cta ? (
                    <a className="primary about-cta" href={cta.href}>
                      {cta.label}
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ))}
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}

export default AboutPage;
