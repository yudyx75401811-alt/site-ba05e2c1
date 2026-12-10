// / —— 首页：破晓算台。
// 破晓带（松绿底宋体标题 + 破晓照片）→ 算台（参数列 | 金色等号 | 结果井）
// → 流程、口径、行程摘要、示例表、常见问题。
// 各段按 content/home.json 的数组顺序渲染（站长在 Studio 里重排即跟随）。
import type { ReactNode } from "react";
import type { PageContent, PageSection, PageTable } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { HikingTimeTool } from "./HikingTimeTool";

type Props = { route: Route; content: PageContent; config: SiteConfig };

// 配图：构建时生成的派生文件（public/images/derived/，体积约为源图的十分之一）。
// alt 描述画面本身；caption 说明它证明的正文句子。
const HERO_PHOTO = {
  src: "/images/derived/ridge-dawn.w960.webp",
  alt: "日出时层叠山脊沐着金色薄雾，前景是暗色草坡与树木剪影",
};

const SECTION_MEDIA: Record<
  string,
  { src: string; alt: string; caption: string; variant: "tall" | "strip" | "big" }
> = {
  "how-it-works": {
    src: "/images/derived/plan-table-map.w480.webp",
    alt: "俯视木桌：摊开的地图、铅笔与笔记本，一人手指地图上的路线",
    caption: "出发前在桌前核对地图与路线——工具的几个输入正来自这一步",
    variant: "tall",
  },
  assumptions: {
    src: "/images/derived/rocky-trail.w480.webp",
    alt: "林坡碎石路面近景：覆苔巨石、砾石、松针与低矮苔藓",
    caption: "碎石陡坡就是下坡档位要修正的路况",
    variant: "strip",
  },
  "trip-summary": {
    src: "/images/derived/hikers-checking-phone.w960.webp",
    alt: "两名重装徒步者走在阴天的高山草甸小径上",
    caption: "算完把摘要发进群，同行的人按同一份时间出发",
    variant: "big",
  },
};

// 正文里的行内 markdown 链接：[文字](网址) 渲染成真链接（来源引用必须可点）。
function inline(text: string, keyBase: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let i = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    nodes.push(
      <a key={`${keyBase}-l${i}`} href={m[2]}>
        {m[1]}
      </a>,
    );
    last = m.index + m[0].length;
    i += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function Prose({ text, className }: { text: string; className?: string }) {
  const paras = text.split(/\n{2,}/);
  return (
    <div className={className}>
      {paras.map((p, i) => (
        <p key={i}>{inline(p, `p${i}`)}</p>
      ))}
    </div>
  );
}

function ExampleTable({ table }: { table: PageTable }) {
  return (
    <div className="table-block">
      <div className="table-wrap">
        <table className="data">
          {table.caption ? <caption>{table.caption}</caption> : null}
          <thead>
            <tr>
              {table.columns.map((c, i) => (
                <th key={i} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => (
              <tr key={i}>
                {r.cells.map((c, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {inline(c, `r${i}c${j}`)}
                    </th>
                  ) : (
                    <td key={j}>{inline(c, `r${i}c${j}`)}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="table-note">
        表中数值按奈史密斯原始常数（平地每小时 5 公里、每爬升 600 米加 1 小时）手工算出，不含负重、体能、休息与缓冲；把任一行的数字填进上方工具，结果应与表中一致。
      </p>
    </div>
  );
}

function SectionMedia({ id }: { id: string }) {
  const media = SECTION_MEDIA[id];
  if (!media) return null;
  return (
    <figure className={`duo-media v-${media.variant}`}>
      <img src={media.src} alt={media.alt} loading="lazy" />
      <figcaption>{media.caption}</figcaption>
    </figure>
  );
}

function SectionRow({ s }: { s: PageSection }) {
  // 步骤段：标题 + 导语 + 编号步骤，右栏配图。
  if (s.steps && s.steps.length > 0) {
    return (
      <section className="sec" id={s.id}>
        <div className="wrap duo">
          <div className="duo-main">
            <div className="sec-head">
              <h2>{s.title}</h2>
            </div>
            {s.body ? <Prose text={s.body} className="sec-body" /> : null}
            <ol className="sec-steps">
              {s.steps.map((st) => (
                <li key={st.title}>
                  <b>{st.title}</b>
                  <span>{inline(st.body, st.title)}</span>
                </li>
              ))}
            </ol>
          </div>
          <SectionMedia id={s.id} />
        </div>
      </section>
    );
  }
  // 表格段：导语在上，全幅表格，来源与核对日期在表下说一次。
  if (s.table) {
    return (
      <section className="sec sec-tone" id={s.id}>
        <div className="wrap">
          <div className="sec-head">
            <h2>{s.title}</h2>
          </div>
          {s.body ? <Prose text={s.body} className="sec-body" /> : null}
          <ExampleTable table={s.table} />
        </div>
      </section>
    );
  }
  // 要点段：导语 + 卡片组，右栏配图。
  return (
    <section className="sec" id={s.id}>
      <div className="wrap duo">
        <div className="duo-main">
          <div className="sec-head">
            <h2>{s.title}</h2>
          </div>
          {s.body ? <Prose text={s.body} className="sec-body" /> : null}
          {s.items && s.items.length > 0 ? (
            <div className="sec-cards">
              {s.items.map((it) => (
                <article className="card" key={it.title}>
                  <h3>{it.title}</h3>
                  <p>{inline(it.body, it.title)}</p>
                </article>
              ))}
            </div>
          ) : null}
          {s.id === "assumptions" ? (
            <p className="section-link">
              每种口径适合什么路线、同一条路线各算什么时间，见
              <a href="/duibi/">几种常用估时口径怎么选</a>。
            </p>
          ) : null}
        </div>
        <SectionMedia id={s.id} />
      </div>
    </section>
  );
}

export function HomePage({ route, content, config }: Props) {
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="hero-band">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <h1>{content.h1 ?? content.title}</h1>
              {content.heroText ? <p className="hero-lead">{inline(content.heroText, "hero")}</p> : null}
              {content.ctas && content.ctas.length > 0 ? (
                <div className="hero-ctas">
                  {content.ctas.map((c) => (
                    <a key={c.href} className={c.primary ? "primary hero-cta" : "hero-cta"} href={c.href}>
                      {c.label}
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
            <figure className="hero-photo">
              <img src={HERO_PHOTO.src} alt={HERO_PHOTO.alt} />
            </figure>
          </div>
        </section>
        <section className="tool-zone" id="tool">
          <div className="wrap">
            <HikingTimeTool strings={t} tags={[]} />
          </div>
        </section>
        {content.sections.map((s) => (
          <SectionRow key={s.id} s={s} />
        ))}
        {route.lastModified ? (
          <div className="wrap">
            <p className="page-freshness">
              {t.freshnessLabel}：<time dateTime={route.lastModified}>{route.lastModified}</time>
            </p>
          </div>
        ) : null}
        {content.faq && content.faq.length > 0 ? (
          <section className="sec" id="faq">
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
        <section className="sec sec-closing" aria-label="回到计算器">
          <div className="wrap">
            <p>
              口径、前提与常见问题都在上面了。回到上方<a href="#tool">填入路线长度</a>
              ，一分钟算出你这一天的时间。
            </p>
          </div>
        </section>
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}

export default HomePage;
