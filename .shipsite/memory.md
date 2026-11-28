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
- 2026-11-28 · Maker chose build: On / : the hiking-time tool is an executable, bindable surface — its container renders data-capability="hiking-time" in the served HTML so the real-use script a — why: QA run_f9d5df0e-885 blocked with 9 findings that all sit in the built home page: the engine is proven correct (measure-accuracy and offline checks pass) but the page never emits the platform's data-capability attribute, pack-kg violates too (from run_f9d5df0e-885)
- 2026-11-28 · 首屏是"破晓算台"：参数列 → 64px 金色等号 → 结果井，结果井是页面上唯一亮着的面；照片只在 700px 以上作为标题带右半出现，手机上收起，保证第一组输入在首屏上半部。 — why: 品类里五家竞品把首屏做成参数表或三张公式卡，访客要的是"几个数字进、一个时间出"；把结果提成首屏唯一的主体，并用一条日照带承载最晚出发与天黑余量（ev_034、ev_042 都没自动给出）。 (from run_916add6e-77b-design)

## Open issues
- 2026-11-28 · render_draft 在本设计的四次运行里累计 21 次返回 site_browser_busy:no_free_browser，首页首屏始终没有出图；草稿 HTML 已完整保存在 render_draft 里，构建可直接按文档 + 草稿执行。 — why: 平台云端浏览器池被占满（工具自己写明"不须站长处理"），与本站的 HTML、CSS、图片路径都无关；self_check_draft（不启浏览器）跑通且只报过一条已在两处修掉的 phone_width 告警。 (from run_916add6e-77b-design)

## Lessons
_(none yet)_
