export interface SeriesFormula {
  label: string;
  tex: string;
  note: string;
}

const demandSupply = {
  demand: {
    label: "需求关系",
    tex: "Q_d=a-bP",
    note: "a 为价格为零时的需求截距，b 为需求对价格的反应强度。"
  },
  supply: {
    label: "供给关系",
    tex: "Q_s=c+sP",
    note: "c 为供给截距，s 为供给对价格的反应强度。"
  }
} satisfies Record<string, SeriesFormula>;

const SERIES_FORMULAS: Record<string, Record<string, SeriesFormula>> = {
  ppf: {
    "ppf-line": {
      label: "生产可能性边界",
      tex: "Y=B\\left(1-\\left(\\frac{X}{A}\\right)^\\gamma\\right)",
      note: "A、B 为两种产品的最大产量，gamma 决定机会成本如何随产量变化。"
    }
  },
  "market-equilibrium": demandSupply,
  "price-control": demandSupply,
  cobweb: {
    demand: demandSupply.demand,
    supply: demandSupply.supply,
    path: {
      label: "蛛网调整",
      tex: "Q_t^s=c+sP_{t-1},\\quad P_t=\\frac{a-Q_t^s}{b}",
      note: "本期供给依赖上一期价格，价格再决定本期需求调整方向。"
    }
  },
  "income-substitution": {
    "budget-before": {
      label: "原预算线",
      tex: "P_xX+P_yY=I",
      note: "收入 I 与价格共同决定可负担消费组合。"
    },
    "budget-after": {
      label: "价格变化后的预算线",
      tex: "P_x'X+P_yY=I",
      note: "只有目标商品价格变化，预算线绕另一截距转动。"
    },
    "budget-compensated": {
      label: "补偿预算线",
      tex: "P_x'X+P_yY=I_c",
      note: "补偿收入 I_c 使消费者仍能回到原有效用水平。"
    },
    "indifference-before": {
      label: "原无差异曲线",
      tex: "U(X,Y)=U_0",
      note: "曲线表示能够带来同一效用水平的消费组合。"
    },
    "indifference-after": {
      label: "新无差异曲线",
      tex: "U(X,Y)=U_1",
      note: "价格与收入变化后的均衡落在新的效用水平。"
    }
  },
  "price-consumption-curve": {
    pcc: {
      label: "价格消费曲线",
      tex: "X=X(P_x;\\;P_y,I)",
      note: "保持收入和另一商品价格不变，记录目标商品价格变化时的最优点。"
    },
    "derived-demand": {
      label: "派生需求曲线",
      tex: "X=D(P_x)",
      note: "由价格消费曲线把价格与最优需求量对应起来。"
    }
  },
  "marginal-utility": {
    tu: {
      label: "总效用",
      tex: "TU=TU(Q)",
      note: "总效用表示消费总量带来的效用水平。"
    },
    mu: {
      label: "边际效用",
      tex: "MU=\\frac{\\Delta TU}{\\Delta Q}",
      note: "边际效用是增加一单位消费带来的总效用增量。"
    }
  },
  "consumer-surplus": {
    demand: demandSupply.demand,
    "price-line": {
      label: "市场价格线",
      tex: "P=P_0",
      note: "消费者按统一市场价格支付，需求曲线以下、价格线以上构成剩余。"
    }
  },
  "giffen-good": {
    "normal-demand": {
      label: "正常品需求",
      tex: "Q_d=\\frac{a-P}{b}",
      note: "a、b 分别为需求截距和需求斜率，价格下降时正常品需求量增加。"
    },
    "giffen-demand": {
      label: "吉芬品需求示意",
      tex: "Q_g=\\frac{a-P}{b}-\\gamma(P_0-P)",
      note: "gamma 表示负收入效应强度，它足以抵消替代效应时，需求曲线转为向上倾斜。"
    }
  },
  "production-stages": {
    tp: {
      label: "总产量",
      tex: "TP=TP(L),\\quad K=\\bar K",
      note: "资本固定时，总产量随可变劳动投入变化。"
    },
    ap: {
      label: "平均产量",
      tex: "AP_L=\\frac{TP}{L}",
      note: "平均产量等于总产量除以劳动投入。"
    },
    mp: {
      label: "边际产量",
      tex: "MP_L=\\frac{\\Delta TP}{\\Delta L}",
      note: "边际产量是增加一单位劳动带来的产量增量。"
    }
  },
  isoquant: {
    isoquant: {
      label: "等产量线",
      tex: "F(L,K)=\\bar Q",
      note: "同一产量下不同要素组合的轨迹。"
    },
    isocost: {
      label: "等成本线",
      tex: "wL+rK=C",
      note: "w、r 分别为劳动和资本价格，C 为总成本。"
    }
  },
  "returns-to-scale": {
    production: {
      label: "规模扩张产量",
      tex: "Q_s=F(\\lambda L_0,\\lambda K_0)",
      note: "lambda 为全部要素按同一比例扩张的倍数，曲线记录产量如何随规模变化。"
    },
    proportional: {
      label: "同比例投入基准",
      tex: "Q_p=\\lambda Q_0",
      note: "若产量与全部要素同比例变化，则产量落在这一基准射线上。"
    }
  },
  "short-run-costs": {
    mc: {
      label: "边际成本",
      tex: "MC=\\frac{\\Delta TC}{\\Delta Q}",
      note: "增加一单位产量带来的总成本增量。"
    },
    avc: {
      label: "平均可变成本",
      tex: "AVC=\\frac{TVC}{Q}",
      note: "平均每单位产量承担的可变成本。"
    },
    ac: {
      label: "平均成本",
      tex: "AC=\\frac{TC}{Q}",
      note: "平均每单位产量承担的总成本。"
    },
    afc: {
      label: "平均固定成本",
      tex: "AFC=\\frac{TFC}{Q}",
      note: "固定成本被产量摊薄后的平均水平。"
    }
  },
  "long-run-costs": {
    lac: {
      label: "长期平均成本",
      tex: "LAC(Q)=\\frac{LTC(Q)}{Q}",
      note: "长期中可以调整全部要素规模时的平均成本。"
    }
  },
  "perfect-competition": {
    price: {
      label: "价格接受者",
      tex: "P=MR=AR",
      note: "完全竞争厂商面对既定市场价格。"
    },
    mc: {
      label: "短期边际成本",
      tex: "SMC(Q)=\\frac{dSTC}{dQ}",
      note: "短期边际成本是总成本对产量的导数，利润最大化时令 P=SMC。"
    },
    avc: {
      label: "平均可变成本",
      tex: "AVC=\\frac{TVC}{Q}",
      note: "用于判断价格是否足以覆盖可变成本。"
    },
    ac: {
      label: "平均成本",
      tex: "AC=\\frac{TC}{Q}",
      note: "用于识别经济利润和长期进入退出信号。"
    }
  },
  "short-run-supply": {
    mc: {
      label: "短期边际成本",
      tex: "SMC=\\frac{dSTC}{dQ}",
      note: "短期供给关系由边际成本决定。"
    },
    avc: {
      label: "平均可变成本",
      tex: "AVC(Q)=\\frac{TVC(Q)}{Q}",
      note: "AVC 最低点给出停业价格，价格低于该点时厂商停止营业。"
    },
    supply: {
      label: "短期供给曲线",
      tex: "P=SMC(Q),\\quad P\\ge AVC",
      note: "只保留价格不低于平均可变成本的部分。"
    }
  },
  "long-run-entry-exit": {
    demand: demandSupply.demand,
    supply: {
      label: "行业短期供给",
      tex: "S(P)=\\sum_i S_i(P)",
      note: "行业供给由所有厂商供给曲线水平加总。"
    },
    "lac-supply": {
      label: "长期供给",
      tex: "P=P^*=\\min LAC(Q)",
      note: "自由进入和退出使长期供给在最低长期平均成本处保持水平。"
    }
  },
  "price-discrimination": {
    demand: {
      label: "市场一需求",
      tex: "P_1=P_1(Q_1)",
      note: "分段市场具有各自的支付意愿。"
    },
    mr: {
      label: "边际收益相等",
      tex: "MR_1=MR_2=MC",
      note: "利润最大化的差别定价要求各市场边际收益相等。"
    }
  },
  "monopolistic-competition": {
    demand: {
      label: "厂商需求曲线",
      tex: "P=P(Q)",
      note: "产品差别使厂商面对向下倾斜的需求。"
    },
    mr: {
      label: "边际收益曲线",
      tex: "MR=\\frac{d(PQ)}{dQ}",
      note: "边际收益随产量增加而下降，并位于需求曲线下方。"
    },
    lac: {
      label: "长期平均成本",
      tex: "LAC(Q)=\\frac{LTC(Q)}{Q}",
      note: "长期均衡时需求曲线与 LAC 相切，同时满足 MR=LMC。"
    },
    mc: {
      label: "长期边际成本",
      tex: "LMC(Q)=a_1+2a_2Q",
      note: "长期均衡产量处同时满足 MR=LMC 与 P=LAC。"
    }
  },
  cournot: {
    "reaction-1": {
      label: "厂商一反应函数",
      tex: "q_1=R_1(q_2)",
      note: "给定对手产量时，厂商一选择最优产量。"
    },
    "reaction-2": {
      label: "厂商二反应函数",
      tex: "q_2=R_2(q_1)",
      note: "给定厂商一产量时，厂商二选择最优产量。"
    }
  },
  "factor-market": {
    vmp: {
      label: "边际产品价值",
      tex: "VMP_L=P\\cdot MP_L",
      note: "要素边际产品乘以产品价格。"
    },
    supply: {
      label: "劳动供给",
      tex: "w=w_0+kL",
      note: "w_0 为供给截距，k 为工资随劳动供给增加的幅度；均衡工资同时满足闲暇与消费的边际替代条件。"
    }
  },
  "lorenz-gini": {
    equality: {
      label: "绝对平等线",
      tex: "L(p)=p",
      note: "收入最低的 p 比例人口获得相同比例的收入。"
    },
    lorenz: {
      label: "洛伦兹曲线",
      tex: "L=L(p)",
      note: "累计人口比例对应累计收入比例。"
    }
  },
  "edgeworth-box": {
    "contract-curve": {
      label: "交换契约曲线",
      tex: "MRS_{XY}^A=MRS_{XY}^B",
      note: "双方的边际替代率相等时达到交换的帕累托最优。"
    },
    "a-indifference": {
      label: "消费者 A 的无差异曲线",
      tex: "U_A(X,Y)=\\bar U_A",
      note: "保持 A 的效用水平不变。"
    },
    "b-indifference": {
      label: "消费者 B 的无差异曲线",
      tex: "U_B(X,Y)=\\bar U_B",
      note: "保持 B 的效用水平不变。"
    }
  },
  "mixed-strategy": {
    "payoff-p": {
      label: "期望支付",
      tex: "E[u_A]=p\\,u_A(H,q)+(1-p)u_A(T,q)",
      note: "p 为 A 选择正面的概率，H 与 T 分别表示正面和反面。"
    },
    "payoff-q": {
      label: "对手混合后的期望支付",
      tex: "E[u_A(q)]=p(1-2q)+(1-p)(2q-1)",
      note: "给定 A 的混合概率 p，曲线记录 A 的期望支付如何随对手选择正面的概率 q 变化。"
    }
  },
  externality: {
    demand: {
      label: "边际社会收益",
      tex: "MSB(Q)",
      note: "增加一单位产量带来的社会边际收益。"
    },
    mpc: {
      label: "私人边际成本",
      tex: "MPC(Q)",
      note: "厂商实际承担的边际成本。"
    },
    msc: {
      label: "社会边际成本",
      tex: "MSC(Q)=MPC(Q)+MEC(Q)",
      note: "私人边际成本加边际外部成本。"
    }
  },
  "public-goods": {
    "mb-a": {
      label: "消费者 A 的边际收益",
      tex: "MB_A(Q_A)",
      note: "A 对公共物品增量的支付意愿。"
    },
    "mb-b": {
      label: "消费者 B 的边际收益",
      tex: "MB_B(Q_B)",
      note: "B 对公共物品增量的支付意愿。"
    },
    "mb-total": {
      label: "社会边际收益",
      tex: "MSB(Q)=MB_A(Q)+MB_B(Q)",
      note: "公共物品的边际收益纵向加总。"
    },
    mc: {
      label: "边际成本",
      tex: "MC(Q)=\\bar c",
      note: "图中假设公共物品的边际供给成本为既定常数，最优供给满足 MSB=MC。"
    }
  },
  "positive-externality": {
    mpb: {
      label: "私人边际收益",
      tex: "MPB(Q)",
      note: "消费者或厂商直接获得的边际收益。"
    },
    msb: {
      label: "社会边际收益",
      tex: "MSB(Q)=MPB(Q)+MEB(Q)",
      note: "私人收益加边际外部收益。"
    },
    mc: {
      label: "边际成本",
      tex: "MC(Q)",
      note: "提供产品的边际成本。"
    }
  }
};

export function seriesFormulaFor(
  sceneId: string,
  seriesId: string
): SeriesFormula | undefined {
  const exact = SERIES_FORMULAS[sceneId]?.[seriesId];
  if (exact) {
    return exact;
  }
  if (
    sceneId === "price-consumption-curve" &&
    seriesId.startsWith("budget-")
  ) {
    return {
      label: "价格变化下的预算线",
      tex: "P_xX+P_yY=I",
      note: "每条预算线对应不同 X 价格，价格下降使横截距向外扩大。"
    };
  }
  if (sceneId === "long-run-costs" && seriesId.startsWith("sac-")) {
    return {
      label: "短期平均成本",
      tex: "SAC(Q)=\\frac{STC(Q)}{Q}",
      note: "每个短期平均成本曲线对应一个既定生产规模，长期平均成本是它们的包络线。"
    };
  }
  if (sceneId === "price-discrimination") {
    if (seriesId.endsWith("-demand")) {
      return {
        label: "分段市场需求",
        tex: "P_i=A_i-b_iQ_i",
        note: "每个市场有各自的支付意愿和需求斜率。"
      };
    }
    if (seriesId.endsWith("-mr")) {
      return {
        label: "分段边际收益",
        tex: "MR_i=A_i-2b_iQ_i",
        note: "在线性需求下，边际收益斜率是需求斜率的两倍。"
      };
    }
    if (seriesId.endsWith("-mc")) {
      return {
        label: "边际成本",
        tex: "MC=\\bar c",
        note: "假设不同市场面对相同边际成本。"
      };
    }
  }
  return undefined;
}
