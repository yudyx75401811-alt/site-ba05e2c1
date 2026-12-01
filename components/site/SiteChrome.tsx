"use client";

// 站点页眉与页脚（本站自己的 chrome，平台不改写本文件）。
// 契约：SiteHeader/SiteFooter 命名导出；props 都带 config: SiteConfig 与可选
// currentPath（静态兜底）；aria-current 用 usePathname 求得，不依赖每页传参；
// config.nav 渲染页眉导航条；config.brandLogo 画成 <img className="brand-logo">；
// config.footerGroups 与 footerNote 渲染页脚；每页第一条是跳到正文的 skip link。
// 冻结文案（config.footerNote）一律经本站共用的渲染器 inline() 输出，不裸排。
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "../../lib/site-config";
import { footerRights, uiStringsFor } from "../../lib/ui-strings";
import { trackPageView } from "../../lib/track";
import { inline } from "./prose";

function norm(path: string | null | undefined): string {
  const p = (path ?? "").replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  // 每次页面浏览上报一次 page_view（entrance 旗标见 trackPageView）。
  useEffect(() => {
    trackPageView();
  }, [pathname]);
  const here = norm(pathname ?? currentPath);
  const t = uiStringsFor(config.language);
  const brand = config.nav[0] ?? { label: config.brandName, href: "/" };
  const links = config.nav.slice(1);
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">
        {t.skipLink}
      </a>
      <div className="wrap header-row">
        <a className="brand" href={brand.href} aria-current={norm(brand.href) === here ? "page" : undefined}>
          {config.brandLogo ? (
            // 方角等高线方标：纯装饰，站点名已可读
            <img src={config.brandLogo} alt="" width={28} height={28} className="brand-logo" />
          ) : null}
          <span className="brand-name">{brand.label}</span>
        </a>
        <nav className="site-nav" aria-label={t.navLabel}>
          {links.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={norm(item.href) === here ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const here = norm(pathname ?? currentPath);
  const t = uiStringsFor(config.language);
  const groups = config.footerGroups ?? [];
  const brand = config.nav[0] ?? { label: config.brandName, href: "/" };
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        {groups.map((group) => (
          <div className="footer-group" key={group.title}>
            <h2 className="footer-title">{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href} aria-current={norm(link.href) === here ? "page" : undefined}>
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
        {config.footerNote ? <p className="footer-note">{inline(config.footerNote, "note")}</p> : null}
        <p className="footer-made">
          {t.footerMade}{" "}
          <a className="footer-credit" href="https://shipsite.ai" rel="noopener noreferrer">
            {t.footerCredit}
          </a>
        </p>
      </div>
    </footer>
  );
}
