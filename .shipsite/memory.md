# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-09 · 2026-12-09 策略师决定项 strat-2026-12-09-1af9aec2（原判「奈史密斯法则」新页与 /fangfa/ 重复）按规则改为补强 /fangfa/：已在 content/fangfa.json faq 追加两条真实 FAQ（下山修正＝奈史密斯-朗缪尔、误差约一小时上下），其余内容未动。不要再为该决定项建新页。 — why: owner 明确改为补强该页；重复建页会被判与 /fangfa/ 重复。 (from run_56022e72-86a)
- 2026-12-01 · /fangfa/（奈史密斯法则指南）已建：components/native/FangfaPage.tsx 按 content/fangfa.json 原样渲染，入页脚「本站」组、sitemap（index true）与 checks/verify-live.mjs。内页路由 title 必须带 PRD 路由表目标关键词原文（含空格），且 /duibi/、/fangfa/ 与首页一样用 route.lastModified 渲染 pag — why: PRD 原把 /fangfa/ 列为「上线后待建」；本次 run_ead11294 被 content-keyword-placement（title 缺「徒步时间计算器 哪个好」的空格）与 content-freshness（无可见更新标记）拦下后按 PRD 路由表修复。 (from run_ead11294-cf8)
- 2026-11-28 · Maker chose build: On / : the hiking-time tool is an executable, bindable surface — its container renders data-capability="hiking-time" in the served HTML so the real-use script a — why: QA run_f9d5df0e-885 blocked with 9 findings that all sit in the built home page: the engine is proven correct (measure-accuracy and offline checks pass) but the page never emits the platform's data-capability attribute, pack-kg violates too (from run_f9d5df0e-885)
- 2026-11-28 · 首屏是"破晓算台"：参数列 → 64px 金色等号 → 结果井，结果井是页面上唯一亮着的面；照片只在 700px 以上作为标题带右半出现，手机上收起，保证第一组输入在首屏上半部。 — why: 品类里五家竞品把首屏做成参数表或三张公式卡，访客要的是"几个数字进、一个时间出"；把结果提成首屏唯一的主体，并用一条日照带承载最晚出发与天黑余量（ev_034、ev_042 都没自动给出）。 (from run_916add6e-77b-design)

## Open issues
- 2026-11-28 · render_draft 在本设计的四次运行里累计 21 次返回 site_browser_busy:no_free_browser，首页首屏始终没有出图；草稿 HTML 已完整保存在 render_draft 里，构建可直接按文档 + 草稿执行。 — why: 平台云端浏览器池被占满（工具自己写明"不须站长处理"），与本站的 HTML、CSS、图片路径都无关；self_check_draft（不启浏览器）跑通且只报过一条已在两处修掉的 phone_width 告警。 (from run_916add6e-77b-design)

## Lessons
- 2026-12-12 · 设计契约必须闭合 JSON 围栏，且 tool_specs 每个验收输入都需有效非空；组件标准要逐项写出主次按钮、未就绪、上传区、输入、选择和滑杆状态。 — why: 本轮 check_design 明确指出围栏、空样例及组件状态缺项；在这些修正前首页绘制无法通过。 (from run_6316e457-ffc-design)
- 2026-12-10 · Offline token checks against en.wikipedia.org get rate-limited (HTTP 429 error page as "page text"), making every token look "not on page"; verify data-row tokens against a stored full fetch (web_fetch chunks) or QA's ow — why: This run's scratch checker reported 33 blanket failures including the pre-existing row QA itself had passed; traced to the 429 error page being matched as the article text. (from run_830b4712-2cf)
- 2026-12-03 · 新增指南页的固定接线（/xingcheng/「能否一天走完」已按此接好）：components/native/registry.tsx 加 import + 路由项；config.footerGroups「本站」组加入口（页眉保持 4 项，visual.navigationModel 不动）；checks/verify-live.mjs 的 PAGES 清单加一行；sitemap lastmod 与页面 freshness 都取 rou — why: 每次新增指南页都要重新摸一遍这四处接线（上一轮为此花了多轮 grep）；漏掉 verify-live PAGES 会让 real-path 检查对页面无覆盖，漏掉 lastModified 会让 sitemap/freshness 用错日期。 (from run_a3948f5f-800)
- 2026-12-01 · 跨页链接必须写在 content/*.json 正文里作 markdown 链接（经 components/site/prose.tsx 的 inline() 渲染成真 <a>）；只写在 TSX 里的站内链接不算数——查链与 real-path 探针只读渲染后的正文。 — why: run_ead11294 前三次构建检查的链接假失败都源于把 /duibi/↔/fangfa/ 交叉链接写成 TSX-only 块；改成文案级 markdown 链接后一次通过。 (from run_ead11294-cf8)
