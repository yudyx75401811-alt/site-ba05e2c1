// /privacy/ —— 隐私政策：单一阅读栏的法律文档页（与条款页同一套版式）。
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { Prose } from "../site/prose";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export function PrivacyPage({ route, content }: Props) {
  return (
    <>
      <SiteHeader route={route.path} />
      <main id="main">
        <article className="doc-article">
          <div className="wrap doc-col">
            <h1 className="doc-h1">{content.h1 ?? content.title}</h1>
            {content.heroText ? <p className="doc-lead">{content.heroText}</p> : null}
            {content.sections.map((s) => (
              <section className="doc-sec" id={s.id} key={s.id}>
                <h2>{s.title}</h2>
                <Prose text={s.body} className="doc-body" />
              </section>
            ))}
          </div>
        </article>
      </main>
      <SiteFooter route={route.path} />
    </>
  );
}

export default PrivacyPage;
