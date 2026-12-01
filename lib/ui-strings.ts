// 全站访客可见的界面词都从这里按 key 取：页眉页脚、工具的每个字段、状态、
// 提示与按钮，以及联系表单。页面把 uiStringsFor(config.language) 作为 props
// 传给客户端组件；客户端组件不导入 lib/site-config。

const zh = {
  skipLink: "跳到主要内容",
  navLabel: "主导航",
  footerMade: "计算在浏览器本地完成，输入不上传。",
  footerCredit: "由 Shipsite 构建",
  freshnessLabel: "本页数据与来源最后核对",

  faqTitle: "常见问题",

  tool: {
    regionLabel: "徒步时间计算器",
    outputLabel: "总用时与行程摘要",
    badge: "本地处理 · 数据不上传 · 输入即出结果",
    fields: {
      distance: { label: "路线长度", hint: "轨迹或攻略里的数字，按公里填", placeholder: "12.5" },
      ascent: { label: "累计爬升", hint: "全程上坡相加，按米填", placeholder: "800" },
      descent: { label: "累计下降", hint: "只用于长下坡提示，不计入用时", placeholder: "800" },
      pace: { label: "平地步速", hint: "多数人走山道在 4–5 公里/小时", placeholder: "5" },
      start: { label: "出发时间", hint: "24 小时制", placeholder: "08:00" },
      dusk: { label: "天黑期限", hint: "须在天黑前返回的时刻", placeholder: "19:00" },
      pack: { label: "背包重量（公斤）", hint: "每多 1 公斤约多 1%，即 ×（1 + 公斤 ÷ 100）", placeholder: "8" },
      rest: { label: "每小时休息", hint: "按移动小时累计" },
      buffer: { label: "缓冲时间", hint: "找路、拍照等零头", placeholder: "20" },
      fitness: { label: "体能档" },
      grade: { label: "下坡坡度" },
    },
    restOptions: ["不休息", "每小时 5 分钟", "每小时 10 分钟", "每小时 15 分钟"] as const,
    fitnessOptions: [
      { value: "novice", label: "新手 ×1.25（移动时间多四分之一）" },
      { value: "regular", label: "常规 ×1.00" },
      { value: "strong", label: "强健 ×0.85（少 15%）" },
    ] as const,
    gradeOptions: [
      { value: "gentle", label: "平缓（5–12°，每 300 米 −10 分）" },
      { value: "steep", label: "陡峭（超过 12°，每 300 米 +10 分）" },
    ] as const,
    foldSummary: "日落估算（日期 · 纬度 · 经度）",
    astronomy: {
      legend: "天文估算日落（本地计算）",
      dateLabel: "日期",
      latLabel: "纬度（°，北正南负）",
      lonLabel: "经度（°，东正西负）",
      datePlaceholder: "2026-05-01",
      button: "估算日落并填入",
      note: "用 NOAA 天文算法在你设备上估算，填入后标注为估算值。",
      polar: "这一天该纬度没有日落（极昼或极夜）。",
      invalid: "日期或经纬度没填对。",
      estimatedMark: "（天文估算）",
    },
    chipsTitle: "示例路线",
    chips: [
      { label: "日间徒步 12 公里", preset: "dayHike" },
      { label: "山顶挑战 20 公里", preset: "summit" },
    ] as const,
    chipsMore: [
      { label: "轻松环线 6 公里", preset: "easyLoop" },
      { label: "英制路线 7.5 英里", preset: "imperial" },
    ] as const,
    moreExamples: "更多示例",
    fewerExamples: "收起示例",
    chipsCredit: "示例取常见单日行程的典型参数，按奈史密斯法则手算校核；点一下即填入，改任意数字就是你的路线。",
    resetDefaults: "恢复默认值",
    presets: {
      dayHike: { distanceKm: "12", ascentM: "800", descentM: "800", paceKmh: "5", packKg: "8", restPerHour: "10", bufferMin: "20", startTime: "08:00", duskTime: "19:00" },
      summit: { distanceKm: "20", ascentM: "1500", descentM: "1500", paceKmh: "4", packKg: "15", restPerHour: "15", bufferMin: "30", startTime: "06:00", duskTime: "19:00" },
      easyLoop: { distanceKm: "6", ascentM: "300", descentM: "200", paceKmh: "5", packKg: "5", restPerHour: "5", bufferMin: "10", startTime: "09:00", duskTime: "19:00" },
      imperial: { distanceKm: "12.1", ascentM: "790", descentM: "790", paceKmh: "5", packKg: "8", restPerHour: "10", bufferMin: "20", startTime: "08:00", duskTime: "19:00" },
    } as Record<string, Partial<Record<string, string>>>,
    totalLabel: "总用时（含休息与缓冲）",
    movingLabel: "移动",
    restLabel: "休息",
    bufferLabel: "缓冲",
    notIncluded: "未含该项",
    staleSuffix: "——下面是上一次输入的结果（旧值）",
    bandMovingLabel: "移动",
    bandRestLabel: "休息·缓冲",
    bandDuskLabel: "天黑",
    moments: {
      arrival: "预计抵达",
      latest: "最晚出发",
      margin: "天黑余量",
      turnaround: "建议折返",
      turnaroundNote: "按返程约占总用时一半估算",
    } as const,
    marginWarn: "预计抵达已过天黑期限：建议更早出发、缩短路线或改为两天。",
    latestGone: "错过最晚出发：今天来不及了。",
    descentHint: "长下坡提示：累计下降 {meters} 米（{grade}）。口径未计下坡时间，陡峭长下坡实际会更慢。",
    gradeGentle: "平缓",
    gradeSteep: "陡峭",
    descentSideSteep: "陡峭下坡加",
    descentSideGentle: "平缓下坡减",
    avgLine: "平均速度 {speed} km/h，配速 {pace} 分/公里",
    copySummary: "复制行程摘要",
    copied: "已复制",
    copyShare: "复制分享链接",
    shareCopied: "分享链接已复制",
    methodsTitle: "四种口径，一眼对照",
    methodsIntro: "下表按各口径的原始常数计算，不含负重与休息，供你对照不同算法的分歧。",
    methodNames: {
      naismith: "奈史密斯法则",
      langmuir: "奈史密斯＋朗缪尔",
      "naismith-langmuir": "奈史密斯＋朗缪尔",
      tobler: "托布勒速度函数",
      din: "DIN 33466",
    } as const,
    methodNotes: {
      naismith: "平地 5 km/h，每爬升 600 米加 1 小时（1892）",
      langmuir: "在上式基础上，{side}每 300 米下降 10 分钟（{signed} 分）",
      "naismith-langmuir": "在上式基础上，{side}每 300 米下降 10 分钟（{signed} 分）",
      tobler: "v = 6·e^(−3.5·|s+0.05|)，按上、下坡分段积分（1993）",
      din: "平地 4 km/h；取大项加其余项之和的一半（1983）",
    } as Record<string, string>,
    paceHeader: "配速",
    timeHeader: "用时",
    methodHeader: "方法",
    noteHeader: "口径说明",
    paceUnit: "分/公里",
    teamToggle: "加一行团队节奏口径",
    teamName: "团队节奏",
    teamNote: "4 km/h 平速，爬升 450 米/小时，含朗缪尔下坡修正",
    agreement: "四种口径一致区间：{a} – {b}",
    difficultyTitle: "难度评级",
    difficultyEq: "等效平地距离",
    difficultyLevel: "难度",
    scarfNote: "Scarf 等效法：距离 + 7.92 × 爬升公里数（1992）",
    difficultyCalib: "难度按你的体能档校准（{tier}）：等效距离越出各档门槛即升一级。",
    difficultyLevels: ["简单", "中等", "困难", "费力", "极难"] as const,
    sourcesUpdated: "系数版本以各来源条目所注年份为准",
    breakdownTitle: "主口径逐步拆解",
    breakdown: {
      flat: "平地 {km} 公里 ÷ {pace} km/h × 60",
      climb: "爬升 {m} 米 ÷ 600 米/小时 × 60",
      base: "基础小计",
      fitness: "体能 {label}",
      pack: "负重 {kg} 公斤（×{mult}）",
      moving: "移动小计",
      rest: "休息 {perHour} 分钟/移动小时",
      bufferLine: "缓冲",
      total: "总用时",
    } as Record<string, string>,
    errorBandTitle: "估时一定有误差",
    errorBandText:
      "任何估时都是区间：2025 年一项对 25 条意大利山径的实测发现，两款主流路线 App 的预计时间平均比 GPS 实测分别多 48.9 与 69.1 分钟，路牌平均高估 29.6 分钟。",
    errorBandLinkLabel: "Vecchiato 等（2025），Medicina 61(1):115",
    errorBandLink: "https://pubmed.ncbi.nlm.nih.gov/39859097/",
    sourcesTitle: "公式出处",
    sources: [
      {
        label: "奈史密斯法则（1892）、朗缪尔修正（1984）与 Scarf 等效距离（1992）",
        url: "https://en.wikipedia.org/wiki/Naismith%27s_rule",
      },
      {
        label: "托布勒速度函数（1993）",
        url: "https://en.wikipedia.org/wiki/Tobler%27s_hiking_function",
      },
      {
        label: "DIN 33466（1983）",
        url: "https://de.wikipedia.org/wiki/Deutsches_Institut_f%C3%BCr_Normung",
      },
    ] as const,
  },

  contact: {
    formLabel: "给我们留言",
    nameLabel: "称呼（可不填）",
    namePlaceholder: "怎么称呼你",
    emailLabel: "回信邮箱",
    emailPlaceholder: "you@example.com",
    messageLabel: "想说的话",
    messagePlaceholder: "发现问题、公式疑问、合作或转载，都写在这里。",
    submit: "发送留言",
    sending: "正在发送…",
    success: "留言已收到，我们会尽快回信。",
    error: "发送失败：",
    tryAgain: "请稍后再试，或直接发邮件。",
    requiredHint: "邮箱和留言内容必须填写。",
  },
} as const;

export type UiStrings = typeof zh;

/** 把 "{slot}" 模板填成访客可见的句子（客户端组件用；值全部可序列化）。 */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** 页脚版权行（仅服务端 chrome 使用，不进客户端字符串包）。 */
export const footerRights = (year: number, name: string) => `© ${year} ${name}`;

/** 本站目前只有中文一种语言；其他语言键位保持一致，回退到中文包。 */
export function uiStringsFor(_language: string): UiStrings {
  return zh;
}

export const uiStrings = zh;
