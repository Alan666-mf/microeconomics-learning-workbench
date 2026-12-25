export interface LibraryFormula {
  id: string;
  chapterId: string;
  title: string;
  tex: string;
  note: string;
}

export const libraryFormulas: LibraryFormula[] = [
  {
    id: "1-1",
    chapterId: "ch01",
    title: "边际量",
    tex: "M=\\frac{\\Delta Y}{\\Delta X}",
    note: "自变量变动一单位引起的因变量变动。"
  },
  {
    id: "1-2",
    chapterId: "ch01",
    title: "机会成本",
    tex: "\\text{机会成本}=\\max(\\text{放弃用途的收益})",
    note: "同时包含显性成本与隐性成本。"
  },
  {
    id: "2-1",
    chapterId: "ch02",
    title: "需求函数",
    tex: "Q_d=\\alpha-\\beta P,\\quad \\beta>0",
    note: "线性需求的一般形式。"
  },
  {
    id: "2-2",
    chapterId: "ch02",
    title: "供给函数",
    tex: "Q_s=-\\delta+\\gamma P,\\quad \\gamma>0",
    note: "线性供给的一般形式。"
  },
  {
    id: "2-3",
    chapterId: "ch02",
    title: "均衡条件",
    tex: "Q_d=Q_s",
    note: "均衡价格与均衡数量同时满足需求量和供给量相等。"
  },
  {
    id: "2-4",
    chapterId: "ch02",
    title: "点价格弹性",
    tex: "E_d=-\\frac{dQ}{dP}\\cdot\\frac{P}{Q}",
    note: "线性需求下也可写为 $E_d=\\beta P/Q$。"
  },
  {
    id: "2-5",
    chapterId: "ch02",
    title: "弧弹性",
    tex:
      "E_d=-\\frac{\\Delta Q}{\\Delta P}\\cdot\\frac{P_1+P_2}{Q_1+Q_2}",
    note: "中点法可以避免起点不同导致结果不同。"
  },
  {
    id: "2-6",
    chapterId: "ch02",
    title: "需求收入弹性",
    tex: "E_m=\\frac{\\Delta Q/Q}{\\Delta M/M}",
    note: "E_m>1 为奢侈品，0<E_m<1 为必需品，E_m<0 为低档品。"
  },
  {
    id: "2-7",
    chapterId: "ch02",
    title: "需求交叉弹性",
    tex: "E_{xy}=\\frac{\\Delta Q_x/Q_x}{\\Delta P_y/P_y}",
    note: "正值表示替代品，负值表示互补品。"
  },
  {
    id: "2-8",
    chapterId: "ch02",
    title: "供给价格弹性",
    tex: "E_s=\\frac{\\Delta Q/Q}{\\Delta P/P}",
    note: "通常短期较小，长期较大。"
  },
  {
    id: "2-9",
    chapterId: "ch02",
    title: "销售收入",
    tex: "TR=P\\cdot Q",
    note: "E_d>1 时降价增收，E_d<1 时降价减收。"
  },
  {
    id: "2-10",
    chapterId: "ch02",
    title: "税负分担",
    tex: "\\text{消费者份额}=\\frac{E_s}{E_s+E_d}",
    note: "相对缺乏弹性的一方承担更多税负。"
  },
  {
    id: "3-1",
    chapterId: "ch03",
    title: "总效用与边际效用",
    tex: "TU=f(Q),\\qquad MU=\\frac{dTU}{dQ}",
    note: "MU 是 TU 曲线的斜率。"
  },
  {
    id: "3-2",
    chapterId: "ch03",
    title: "基数效用均衡",
    tex: "\\frac{MU_1}{P_1}=\\frac{MU_2}{P_2}=\\cdots=\\lambda",
    note: "每一元钱带来的边际效用相等。"
  },
  {
    id: "3-3",
    chapterId: "ch03",
    title: "消费者剩余",
    tex: "CS=\\int_0^Q P(Q)\\,dQ-PQ",
    note: "需求曲线以下、价格线以上的面积。"
  },
  {
    id: "3-4",
    chapterId: "ch03",
    title: "边际替代率",
    tex: "MRS_{12}=-\\frac{\\Delta X_2}{\\Delta X_1}=\\frac{MU_1}{MU_2}",
    note: "无差异曲线斜率的绝对值。"
  },
  {
    id: "3-5",
    chapterId: "ch03",
    title: "预算约束",
    tex: "P_1X_1+P_2X_2=I",
    note: "预算线斜率为 $-P_1/P_2$。"
  },
  {
    id: "3-6",
    chapterId: "ch03",
    title: "序数效用均衡",
    tex: "MRS_{12}=\\frac{P_1}{P_2}",
    note: "预算线与无差异曲线相切。"
  },
  {
    id: "3-7",
    chapterId: "ch03",
    title: "斯勒茨基方程",
    tex: "\\text{总效应}=\\text{替代效应}+\\text{收入效应}",
    note: "用于分解价格变化对需求量的影响。"
  },
  {
    id: "3-8",
    chapterId: "ch03",
    title: "价格消费曲线",
    tex: "PCC\\rightarrow D",
    note: "保持收入不变，价格变化引起均衡点移动的轨迹。"
  },
  {
    id: "4-1",
    chapterId: "ch04",
    title: "生产函数",
    tex: "Q=f(L,K)",
    note: "短期 K 固定，长期 L 与 K 均可变。"
  },
  {
    id: "4-2",
    chapterId: "ch04",
    title: "平均产量",
    tex: "AP_L=\\frac{TP}{L}",
    note: "总产量曲线上点与原点连线的斜率。"
  },
  {
    id: "4-3",
    chapterId: "ch04",
    title: "边际产量",
    tex: "MP_L=\\frac{\\Delta TP}{\\Delta L}",
    note: "总产量曲线的切线斜率。"
  },
  {
    id: "4-4",
    chapterId: "ch04",
    title: "边际技术替代率",
    tex: "MRTS_{LK}=-\\frac{\\Delta K}{\\Delta L}=\\frac{MP_L}{MP_K}",
    note: "等产量线斜率的绝对值。"
  },
  {
    id: "4-5",
    chapterId: "ch04",
    title: "等成本线",
    tex: "C=wL+rK",
    note: "等成本线斜率为 -w/r。"
  },
  {
    id: "4-6",
    chapterId: "ch04",
    title: "要素最优组合",
    tex: "\\frac{MP_L}{w}=\\frac{MP_K}{r}",
    note: "等价于 $MRTS=w/r$。"
  },
  {
    id: "4-7",
    chapterId: "ch04",
    title: "柯布道格拉斯生产函数",
    tex: "Q=AL^{\\alpha}K^{\\beta}",
    note: "$\\alpha+\\beta>1$ 为规模报酬递增，等于 1 为不变，小于 1 为递减。"
  },
  {
    id: "5-1",
    chapterId: "ch05",
    title: "总成本",
    tex: "TC=TFC+TVC",
    note: "短期总成本分解为固定成本与可变成本。"
  },
  {
    id: "5-2",
    chapterId: "ch05",
    title: "平均成本",
    tex: "AC=\\frac{TC}{Q}=AFC+AVC",
    note: "平均固定成本随产量增加而下降。"
  },
  {
    id: "5-3",
    chapterId: "ch05",
    title: "边际成本",
    tex: "MC=\\frac{dTC}{dQ}=\\frac{dTVC}{dQ}",
    note: "边际成本只与可变成本有关。"
  },
  {
    id: "5-4",
    chapterId: "ch05",
    title: "利润最大化",
    tex: "MR=MC",
    note: "还需满足 MC 处于上升段。"
  },
  {
    id: "5-5",
    chapterId: "ch05",
    title: "平均成本最低点",
    tex: "MC=AC",
    note: "边际成本曲线穿过平均成本曲线的最低点。"
  },
  {
    id: "5-6",
    chapterId: "ch05",
    title: "长期平均成本",
    tex: "LAC=\\frac{LTC}{Q}",
    note: "LAC 是短期平均成本曲线的包络线。"
  },
  {
    id: "6-1",
    chapterId: "ch06",
    title: "完全竞争的收益关系",
    tex: "P=AR=MR",
    note: "价格接受者的核心特征。"
  },
  {
    id: "6-2",
    chapterId: "ch06",
    title: "短期均衡",
    tex: "P=MR=SMC,\\qquad P\\ge AVC",
    note: "价格低于平均可变成本时应停产。"
  },
  {
    id: "6-3",
    chapterId: "ch06",
    title: "经济利润",
    tex: "\\pi=(P-AC)Q",
    note: "利润可用价格线与平均成本线之间的矩形面积表示。"
  },
  {
    id: "6-4",
    chapterId: "ch06",
    title: "停业点",
    tex: "P=\\min AVC",
    note: "此时继续生产与停产的亏损都等于固定成本。"
  },
  {
    id: "6-5",
    chapterId: "ch06",
    title: "长期均衡",
    tex: "P=\\min LAC",
    note: "长期经济利润为零。"
  },
  {
    id: "6-6",
    chapterId: "ch06",
    title: "生产者剩余",
    tex: "PS=TR-TVC",
    note: "价格线以下、边际成本线以上的面积。"
  },
  {
    id: "7-1",
    chapterId: "ch07",
    title: "边际收益与弹性",
    tex: "MR=P\\left(1-\\frac{1}{|E_d|}\\right)",
    note: "垄断者不会在需求缺乏弹性的区间生产。"
  },
  {
    id: "7-2",
    chapterId: "ch07",
    title: "垄断均衡",
    tex: "MR=MC",
    note: "再由需求曲线读出垄断价格。"
  },
  {
    id: "7-3",
    chapterId: "ch07",
    title: "勒纳指数",
    tex: "L=\\frac{P-MC}{P}=\\frac{1}{|E_d|}",
    note: "衡量垄断势力大小。"
  },
  {
    id: "7-4",
    chapterId: "ch07",
    title: "三级价格歧视",
    tex: "MR_1=MR_2=MC",
    note: "弹性较小的市场定更高价格。"
  },
  {
    id: "7-5",
    chapterId: "ch07",
    title: "对称古诺均衡",
    tex: "q_i=\\frac{a-c}{b(n+1)}",
    note: "在对称线性模型中，每家厂商生产该产量。"
  },
  {
    id: "7-6",
    chapterId: "ch07",
    title: "垄断竞争长期均衡",
    tex: "P=AC,\\qquad MR=MC",
    note: "需求曲线与长期平均成本曲线相切。"
  },
  {
    id: "8-1",
    chapterId: "ch08",
    title: "边际产品价值",
    tex: "VMP=P\\cdot MP",
    note: "适用于完全竞争产品市场。"
  },
  {
    id: "8-2",
    chapterId: "ch08",
    title: "边际收益产品",
    tex: "MRP=MR\\cdot MP",
    note: "适用于不完全竞争产品市场。"
  },
  {
    id: "8-3",
    chapterId: "ch08",
    title: "要素市场均衡",
    tex: "w=VMP\\quad\\text{或}\\quad w=MRP",
    note: "完全竞争厂商的雇佣原则。"
  },
  {
    id: "8-4",
    chapterId: "ch08",
    title: "基尼系数",
    tex: "G=\\frac{A}{A+B}",
    note: "A 为绝对平等线与洛伦兹曲线之间的面积。"
  },
  {
    id: "8-5",
    chapterId: "ch08",
    title: "欧拉定理",
    tex: "Q=L\\frac{\\partial Q}{\\partial L}+K\\frac{\\partial Q}{\\partial K}",
    note: "规模报酬不变时成立。"
  },
  {
    id: "9-1",
    chapterId: "ch09",
    title: "交换的帕累托最优",
    tex: "MRS^A_{12}=MRS^B_{12}",
    note: "两人的无差异曲线相切。"
  },
  {
    id: "9-2",
    chapterId: "ch09",
    title: "生产的帕累托最优",
    tex: "MRTS^X_{LK}=MRTS^Y_{LK}",
    note: "两种产品的等产量线相切。"
  },
  {
    id: "9-3",
    chapterId: "ch09",
    title: "生产与交换的最优",
    tex: "MRS=MRT",
    note: "边际替代率等于边际转换率。"
  },
  {
    id: "9-4",
    chapterId: "ch09",
    title: "边际转换率",
    tex: "MRT=\\frac{MC_X}{MC_Y}",
    note: "等于生产可能性边界的斜率绝对值。"
  },
  {
    id: "10-1",
    chapterId: "ch10",
    title: "期望支付",
    tex: "E(\\pi)=\\sum_i p_i\\pi_i",
    note: "混合策略下的期望收益。"
  },
  {
    id: "10-2",
    chapterId: "ch10",
    title: "纳什均衡条件",
    tex: "u_i(s_i^*,s_{-i}^*)\\ge u_i(s_i,s_{-i}^*)\\quad\\forall s_i",
    note: "任何一方单方面偏离都不能提高支付。"
  },
  {
    id: "11-1",
    chapterId: "ch11",
    title: "负外部性的社会最优",
    tex: "MSB=MSC,\\qquad MSC=MPC+MEC",
    note: "私人成本没有包含边际外部成本。"
  },
  {
    id: "11-2",
    chapterId: "ch11",
    title: "庇古税",
    tex: "t=MEC(Q^*)",
    note: "按社会最优产量处的边际外部成本征税。"
  },
  {
    id: "11-3",
    chapterId: "ch11",
    title: "公共物品最优供给",
    tex: "\\sum_i MB_i=MC",
    note: "公共物品需求采用垂直加总。"
  },
  {
    id: "11-4",
    chapterId: "ch11",
    title: "正外部性下的最优",
    tex: "MPB+MEB=MC",
    note: "补贴额等于边际外部收益。"
  }
];

export const libraryFormulaById = new Map(
  libraryFormulas.map((formula) => [formula.id, formula] as const)
);
