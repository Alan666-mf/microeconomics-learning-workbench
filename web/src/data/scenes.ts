export type SceneRenderer = "flagship" | "generic";

export interface SceneMeta {
  id: string;
  number: string;
  path: string;
  title: string;
  shortTitle: string;
  chapterId: string;
  chapterNumber: number;
  chapter: string;
  kicker: string;
  summary: string;
  accent: string;
  accentSoft: string;
  concepts: string[];
  renderer: SceneRenderer;
  flagship: boolean;
}

const chapterMeta = {
  1: { chapter: "第 1 章", accent: "#476d8b", soft: "#e7eef3" },
  2: { chapter: "第 2 章", accent: "#2f6fa7", soft: "#e3eef7" },
  3: { chapter: "第 3 章", accent: "#bb5b43", soft: "#f2ddd6" },
  4: { chapter: "第 4 章", accent: "#7e6832", soft: "#f3ecd9" },
  5: { chapter: "第 5 章", accent: "#8c5e35", soft: "#f2e6d9" },
  6: { chapter: "第 6 章", accent: "#34715f", soft: "#e2efe9" },
  7: { chapter: "第 7 章", accent: "#1f6b58", soft: "#dcece6" },
  8: { chapter: "第 8 章", accent: "#6d53a5", soft: "#e9e1f4" },
  9: { chapter: "第 9 章", accent: "#526b73", soft: "#e7eef0" },
  10: { chapter: "第 10 章", accent: "#7b5b3d", soft: "#efe5da" },
  11: { chapter: "第 11 章", accent: "#9a4c3b", soft: "#f4e1dc" }
} as const;

interface SceneSeed {
  id: string;
  chapterNumber: keyof typeof chapterMeta;
  title: string;
  shortTitle: string;
  kicker: string;
  summary: string;
  concepts: string[];
  renderer?: SceneRenderer;
  flagship?: boolean;
}

const seeds: SceneSeed[] = [
  {
    id: "ppf",
    chapterNumber: 1,
    title: "生产可能性边界",
    shortTitle: "生产可能性边界",
    kicker: "稀缺、选择与机会成本",
    summary: "移动生产组合，比较边界内、边界上与边界外的资源配置，并观察技术进步的作用。",
    concepts: ["生产可能性边界", "机会成本", "资源配置效率", "技术进步"],
    flagship: true
  },
  {
    id: "market-equilibrium",
    chapterNumber: 2,
    title: "供求均衡与比较静态",
    shortTitle: "供求均衡",
    kicker: "需求、供给与均衡调整",
    summary: "调整需求、供给和收入，观察均衡价格、均衡数量以及消费者剩余与生产者剩余的变化。",
    concepts: ["需求曲线", "供给曲线", "市场均衡", "比较静态"],
    flagship: true
  },
  {
    id: "price-control",
    chapterNumber: 2,
    title: "价格管制",
    shortTitle: "价格管制",
    kicker: "最高限价与最低限价",
    summary: "设置最高限价或最低限价，观察短缺、过剩、成交量与福利变化。",
    concepts: ["最高限价", "最低限价", "短缺", "过剩"]
  },
  {
    id: "elasticity-revenue",
    chapterNumber: 2,
    title: "弹性与总收益",
    shortTitle: "弹性与总收益",
    kicker: "价格弹性与总收益",
    summary: "比较需求曲线不同位置的点弹性，观察价格、总收益和边际收益的变化。",
    concepts: ["点价格弹性", "单位弹性", "总收益", "边际收益"],
    renderer: "flagship",
    flagship: true
  },
  {
    id: "cobweb",
    chapterNumber: 2,
    title: "蛛网模型",
    shortTitle: "蛛网模型",
    kicker: "价格与产量的跨期调整",
    summary: "比较供给弹性与需求弹性，观察价格和产量序列收敛、发散或循环。",
    concepts: ["蛛网模型", "跨期均衡", "收敛", "发散"]
  },
  {
    id: "tax-incidence",
    chapterNumber: 2,
    title: "税收归宿",
    shortTitle: "税收归宿",
    kicker: "从量税与税负分担",
    summary: "调整税率，观察消费者价格、生产者价格、成交量、税收收入和无谓损失的变化。",
    concepts: ["供给与需求", "从量税", "税负分担", "无谓损失"],
    renderer: "flagship",
    flagship: true
  },
  {
    id: "consumer-choice",
    chapterNumber: 3,
    title: "消费者均衡",
    shortTitle: "消费者均衡",
    kicker: "预算约束与效用最大化",
    summary: "调整收入、价格和偏好权重，观察预算线、无差异曲线和最优组合的变化。",
    concepts: ["预算约束", "无差异曲线", "边际替代率", "Cobb-Douglas 偏好"],
    renderer: "flagship",
    flagship: true
  },
  {
    id: "income-substitution",
    chapterNumber: 3,
    title: "收入效应与替代效应",
    shortTitle: "收入与替代效应",
    kicker: "价格下降的总效应分解",
    summary: "改变商品价格，分解替代效应与收入效应，比较正常品、低档品与吉芬品。",
    concepts: ["替代效应", "收入效应", "正常品", "低档品"],
    flagship: true
  },
  {
    id: "price-consumption-curve",
    chapterNumber: 3,
    title: "价格消费曲线",
    shortTitle: "价格消费曲线",
    kicker: "从最优组合到需求曲线",
    summary: "连续改变商品价格，追踪消费者均衡点，并把价格与需求量映射为需求曲线。",
    concepts: ["价格消费曲线", "需求曲线", "最优消费组合"],
    flagship: true
  },
  {
    id: "marginal-utility",
    chapterNumber: 3,
    title: "边际效用与总效用",
    shortTitle: "边际效用",
    kicker: "总效用的斜率",
    summary: "改变消费数量，观察总效用、边际效用以及边际效用递减。",
    concepts: ["总效用", "边际效用", "边际效用递减规律"],
    flagship: true
  },
  {
    id: "consumer-surplus",
    chapterNumber: 3,
    title: "消费者剩余",
    shortTitle: "消费者剩余",
    kicker: "支付意愿与实际支付",
    summary: "移动价格线，观察需求曲线下方、价格线上方的消费者剩余面积。",
    concepts: ["支付意愿", "消费者剩余", "需求曲线"]
  },
  {
    id: "giffen-good",
    chapterNumber: 3,
    title: "吉芬品",
    shortTitle: "吉芬品",
    kicker: "负收入效应超过替代效应",
    summary: "比较价格下降时的替代效应与收入效应，理解吉芬品需求曲线为何可能向上倾斜。",
    concepts: ["吉芬品", "低档品", "收入效应", "替代效应"]
  },
  {
    id: "production-stages",
    chapterNumber: 4,
    title: "生产三阶段",
    shortTitle: "生产三阶段",
    kicker: "TP、AP 与 MP 的关系",
    summary: "调整可变要素投入，观察总产量、平均产量、边际产量及生产三阶段边界。",
    concepts: ["总产量", "平均产量", "边际产量", "生产三阶段"],
    flagship: true
  },
  {
    id: "isoquant",
    chapterNumber: 4,
    title: "要素最优组合",
    shortTitle: "要素最优组合",
    kicker: "等产量线与等成本线",
    summary: "调整要素价格与产量目标，观察等产量线与等成本线的切点。",
    concepts: ["等产量线", "等成本线", "边际技术替代率", "要素最优组合"]
  },
  {
    id: "returns-to-scale",
    chapterNumber: 4,
    title: "规模报酬",
    shortTitle: "规模报酬",
    kicker: "全部要素同比例变动",
    summary: "同时改变劳动与资本投入，比较产出增长比例与要素增长比例。",
    concepts: ["规模报酬递增", "规模报酬不变", "规模报酬递减"]
  },
  {
    id: "short-run-costs",
    chapterNumber: 5,
    title: "短期成本曲线",
    shortTitle: "短期成本",
    kicker: "MC、AC 与 AVC 的关系",
    summary: "调整固定成本与可变成本参数，观察边际成本穿过平均成本最低点的关系。",
    concepts: ["固定成本", "可变成本", "平均成本", "边际成本"],
    flagship: true
  },
  {
    id: "long-run-costs",
    chapterNumber: 5,
    title: "长期平均成本",
    shortTitle: "长期平均成本",
    kicker: "短期成本曲线的包络线",
    summary: "切换不同生产规模，观察短期平均成本曲线与长期平均成本包络线。",
    concepts: ["长期平均成本", "包络线", "规模经济", "最低有效规模"]
  },
  {
    id: "perfect-competition",
    chapterNumber: 6,
    title: "完全竞争厂商",
    shortTitle: "完全竞争",
    kicker: "价格接受者的五种短期情形",
    summary: "移动市场价格线，观察超额利润、正常利润、亏损、停业点与关门。",
    concepts: ["价格接受者", "短期均衡", "停业点", "经济利润"]
  },
  {
    id: "short-run-supply",
    chapterNumber: 6,
    title: "短期供给曲线",
    shortTitle: "短期供给",
    kicker: "边际成本曲线的有效部分",
    summary: "观察边际成本曲线如何形成完全竞争厂商的短期供给曲线。",
    concepts: ["短期供给曲线", "边际成本", "平均可变成本"]
  },
  {
    id: "long-run-entry-exit",
    chapterNumber: 6,
    title: "长期进入与退出",
    shortTitle: "长期进入退出",
    kicker: "经济利润归零",
    summary: "调整行业利润状态，观察厂商进入或退出对市场价格与长期均衡的影响。",
    concepts: ["长期均衡", "进入退出", "零经济利润"]
  },
  {
    id: "monopoly",
    chapterNumber: 7,
    title: "垄断与无谓损失",
    shortTitle: "垄断与无谓损失",
    kicker: "垄断定价与效率损失",
    summary: "调整需求与边际成本，比较垄断和完全竞争下的价格、产量、利润与无谓损失。",
    concepts: ["MR=MC", "垄断定价", "经济利润", "勒纳指数"],
    renderer: "flagship",
    flagship: true
  },
  {
    id: "price-discrimination",
    chapterNumber: 7,
    title: "价格歧视",
    shortTitle: "价格歧视",
    kicker: "市场分割与差别定价",
    summary: "比较单一价格与三级价格歧视，观察两个市场的价格、销量和利润。",
    concepts: ["一级价格歧视", "三级价格歧视", "市场分割", "弹性定价"]
  },
  {
    id: "monopolistic-competition",
    chapterNumber: 7,
    title: "垄断竞争",
    shortTitle: "垄断竞争",
    kicker: "相切均衡与多余生产能力",
    summary: "观察长期进入使需求曲线移动，并与长期平均成本曲线相切。",
    concepts: ["产品差别", "长期均衡", "多余生产能力"]
  },
  {
    id: "cournot",
    chapterNumber: 7,
    title: "古诺双寡头",
    shortTitle: "古诺模型",
    kicker: "反应函数与逐步调整",
    summary: "改变厂商数量与成本，观察对称古诺均衡和反应函数交点。",
    concepts: ["古诺模型", "反应函数", "纳什均衡", "寡头"]
  },
  {
    id: "factor-market",
    chapterNumber: 8,
    title: "要素市场均衡",
    shortTitle: "要素市场",
    kicker: "边际产品价值与工资",
    summary: "调整产品价格、边际产量和劳动供给，观察工资与雇佣量。",
    concepts: ["边际产品价值", "边际收益产品", "劳动需求", "工资"]
  },
  {
    id: "lorenz-gini",
    chapterNumber: 8,
    title: "洛伦兹曲线与基尼系数",
    shortTitle: "洛伦兹曲线",
    kicker: "收入分配与不平等",
    summary: "调整收入分配曲线，观察洛伦兹曲线弯曲程度与基尼系数。",
    concepts: ["洛伦兹曲线", "基尼系数", "收入分配"]
  },
  {
    id: "edgeworth-box",
    chapterNumber: 9,
    title: "埃奇沃思盒",
    shortTitle: "埃奇沃思盒",
    kicker: "交换、契约曲线与帕累托最优",
    summary: "移动初始禀赋，观察帕累托改进区域与交换契约曲线。",
    concepts: ["埃奇沃思盒", "契约曲线", "帕累托改进", "交换效率"]
  },
  {
    id: "payoff-matrix",
    chapterNumber: 10,
    title: "支付矩阵",
    shortTitle: "支付矩阵",
    kicker: "占优策略与纳什均衡",
    summary: "选择支付矩阵，观察单方偏离动机并定位纯策略纳什均衡。",
    concepts: ["支付矩阵", "占优策略", "纳什均衡", "囚徒困境"]
  },
  {
    id: "mixed-strategy",
    chapterNumber: 10,
    title: "混合策略",
    shortTitle: "混合策略",
    kicker: "随机化与期望支付",
    summary: "调整对手策略概率，观察期望支付与无差异临界概率。",
    concepts: ["混合策略", "期望支付", "无差异概率"]
  },
  {
    id: "externality",
    chapterNumber: 11,
    title: "外部性与庇古税",
    shortTitle: "外部性与庇古税",
    kicker: "私人成本与社会成本",
    summary: "调整边际外部成本，比较市场产量、社会最优产量和庇古税。",
    concepts: ["负外部性", "社会成本", "庇古税", "无谓损失"]
  },
  {
    id: "public-goods",
    chapterNumber: 11,
    title: "公共物品",
    shortTitle: "公共物品",
    kicker: "需求垂直加总",
    summary: "调整个人支付意愿，观察公共物品需求垂直加总与最优供给。",
    concepts: ["公共物品", "非竞争性", "非排他性", "搭便车"]
  },
  {
    id: "positive-externality",
    chapterNumber: 11,
    title: "正外部性与补贴",
    shortTitle: "正外部性",
    kicker: "私人收益与社会收益",
    summary: "调整边际外部收益，观察市场供给不足与最优补贴。",
    concepts: ["正外部性", "边际外部收益", "补贴", "社会最优"]
  }
];

export const scenes: SceneMeta[] = seeds.map((seed, index) => {
  const chapter = chapterMeta[seed.chapterNumber];
  return {
    ...seed,
    number: String(index + 1).padStart(2, "0"),
    path: `/lab/${seed.id}`,
    chapterId: `ch${String(seed.chapterNumber).padStart(2, "0")}`,
    chapterNumber: seed.chapterNumber,
    chapter: chapter.chapter,
    accent: chapter.accent,
    accentSoft: chapter.soft,
    renderer: seed.renderer ?? "generic",
    flagship: seed.flagship ?? false
  };
});

export const scenesByChapter = scenes.reduce<Record<number, SceneMeta[]>>(
  (groups, scene) => {
    (groups[scene.chapterNumber] ??= []).push(scene);
    return groups;
  },
  {}
);

export function getScene(id: string): SceneMeta {
  const scene = scenes.find((candidate) => candidate.id === id);
  if (!scene) {
    throw new Error(`Unknown scene: ${id}`);
  }
  return scene;
}
