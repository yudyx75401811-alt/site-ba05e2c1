// 站点页眉与页脚（本站自己的 chrome，平台不改写本文件）。
// 契约：SiteHeader/SiteFooter 命名导出；config.nav 渲染并对当前路由给
// aria-current="page"；config.brandLogo 用作方标图；config.footerGroups 与
// footerNote 渲染页脚；每页第一条是跳到正文的 skip link。
import { siteConfig } from "../../lib/site-config";
import { footerRights, uiStrings } from "../../lib/ui-strings";

function norm(path: string): string {
  const p = path.replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

export function SiteHeader({ route = "" }: { route?: string }) {
  const nav = siteConfig.nav;
  const brand = nav[0] ?? { label: "徒步时间计算器", href: "/" };
  const rest = nav.slice(1);
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">
        {uiStrings.skipLink}
      </a>
      <div className="wrap header-row">
        <a className="brand" href={brand.href} aria-current={norm(brand.href) === norm(route) ? "page" : undefined}>
          {siteConfig.brandLogo ? (
            // 方角等号方标：纯装饰，站点名已可读
            <img src={siteConfig.brandLogo} alt="" width={28} height={28} className="brand-mark" />
          ) : null}
          <span className="brand-name">{brand.label}</span>
        </a>
        <nav className="site-nav" aria-label={uiStrings.navLabel}>
          {rest.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={norm(item.href) === norm(route) ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ route = "" }: { route?: string }) {
  const groups = siteConfig.footerGroups ?? [];
  const brand = siteConfig.nav[0] ?? { label: "徒步时间计算器", href: "/" };
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        {groups.map((group) => (
          <div className="footer-group" key={group.title}>
            <h2 className="footer-title">{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} aria-current={norm(link.href) === norm(route) ? "page" : undefined}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="wrap footer-small">
        <p className="footer-rights">{footerRights(new Date().getFullYear(), brand.label)}</p>
        {siteConfig.footerNote ? <p className="footer-note">{siteConfig.footerNote}</p> : null}
        <p className="footer-made">{uiStrings.footerMade}</p>
      </div>
    </footer>
  );
}
