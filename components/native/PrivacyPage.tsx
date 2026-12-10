// /privacy/ —— 隐私政策：单一阅读栏的法律文档页（与条款页同一套版式）。
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { inline, Prose } from "../site/prose";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export function PrivacyPage({ route, content, config }: Props) {
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="page-head">
          <div className="wrap">
            <h1 className="doc-h1">{content.h1 ?? content.title}</h1>
            {content.heroText ? <p className="doc-lead">{inline(content.heroText, "hero")}</p> : null}
          </div>
        </section>
        <article className="doc-article">
          <div className="wrap doc-col">
            {content.sections.map((s) => (
              <section className="doc-sec" id={s.id} key={s.id}>
                <h2>{s.title}</h2>
                <Prose text={s.body} className="doc-body" />
              </section>
            ))}
          </div>
        </article>
      </main>
      <SiteFooter config={config} currentPath={route.path} />
    </>
  );
}

export default PrivacyPage;
