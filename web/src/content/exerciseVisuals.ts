import type {
  ChartArea,
  ChartObjectDetail,
  ChartPanel,
  ChartPoint,
  ChartSeries,
  PayoffMatrix
} from "@/types/scene";

export interface ExerciseBarDatum {
  id: string;
  label: string;
  value: number;
  display: string;
  description: string;
  formulaTex?: string;
  tone?: "demand" | "supply" | "profit" | "loss" | "tax" | "dwl" | "neutral";
}

export interface ExerciseFigure {
  title: string;
  caption: string;
  panels?: ChartPanel[];
  matrix?: PayoffMatrix;
  bars?: ExerciseBarDatum[];
  focus: string[];
}

type XYPoint = { x: number; y: number };

const COLORS = {
  demand: "var(--demand)",
  supply: "var(--supply)",
  profit: "var(--profit)",
  loss: "var(--loss)",
  tax: "var(--tax)",
  dwl: "var(--dwl)",
  forest: "var(--forest)",
  neutral: "var(--muted)"
} as const;

function detail(
  formulaTex: string,
  valueText: string,
  summary: string,
  tone: ChartObjectDetail["tone"] = "neutral"
): ChartObjectDetail {
  return {
    tone,
    metricLabel: "当前数值",
    valueText,
    summary,
    formulaTex,
    formulaLabel: "对应公式"
  };
}

function line(
  id: string,
  label: string,
  points: XYPoint[],
  color: string,
  objectDetail?: ChartObjectDetail,
  dashed = false
): ChartSeries {
  return {
    id,
    label,
    points,
    color,
    width: dashed ? 1.8 : 2.4,
    dashed,
    detail: objectDetail
  };
}

function point(
  id: string,
  x: number,
  y: number,
  label: string,
  color: string,
  objectDetail?: ChartObjectDetail
): ChartPoint {
  return {
    id,
    x,
    y,
    label,
    color,
    detail: objectDetail
  };
}

function area(
  id: string,
  label: string,
  points: XYPoint[],
  fill: string,
  valueText: string,
  description: string,
  formulaTex: string,
  objectDetail?: ChartObjectDetail,
  presentation?: "fill" | "interval"
): ChartArea {
  return {
    id,
    label,
    points,
    fill,
    valueText,
    description,
    formulaTex,
    detail: objectDetail,
    ...(presentation ? { presentation } : {})
  };
}

function sample(
  minimum: number,
  maximum: number,
  count: number,
  fn: (value: number) => number
): XYPoint[] {
  return Array.from({ length: count }, (_, index) => {
    const value =
      minimum + ((maximum - minimum) * index) / Math.max(1, count - 1);
    return { x: value, y: fn(value) };
  });
}

function panel(
  id: string,
  title: string,
  xLabel: string,
  yLabel: string,
  xDomain: [number, number],
  yDomain: [number, number],
  series: ChartSeries[],
  options: Partial<
    Pick<ChartPanel, "areas" | "points" | "guides" | "annotations">
  > = {}
): ChartPanel {
  return {
    id,
    title,
    xLabel,
    yLabel,
    xDomain,
    yDomain,
    series,
    ...options
  };
}

function linearPanel(
  id: string,
  title: string,
  xLabel: string,
  yLabel: string,
  xDomain: [number, number],
  yDomain: [number, number],
  series: ChartSeries[],
  options: Partial<
    Pick<ChartPanel, "areas" | "points" | "guides" | "annotations">
  > = {}
): ChartPanel {
  return panel(id, title, xLabel, yLabel, xDomain, yDomain, series, options);
}

function comparativeFigure(
  title: string,
  caption: string,
  first: { label: string; xMax: number; yMax: number; color: string },
  second: { label: string; xMax: number; yMax: number; color: string },
  focus: string[]
): ExerciseFigure {
  const firstPanel = linearPanel(
    "a",
    first.label,
    "产品 X",
    "产品 Y",
    [0, Math.max(first.xMax, second.xMax)],
    [0, Math.max(first.yMax, second.yMax)],
    [
      line(
        "ppf",
        first.label,
        [
          { x: 0, y: first.yMax },
          { x: first.xMax, y: 0 }
        ],
        first.color,
        detail(
          "Y=" + first.yMax + "-\\frac{" + first.yMax + "}{" + first.xMax + "}X",
          `${first.xMax} X 或 ${first.yMax} Y`,
          `${first.label}在一天内可达到的两个截距组合。`
        )
      )
    ],
    {
      points: [
        point(
          "x-intercept",
          first.xMax,
          0,
          "全部生产 X",
          first.color,
          detail("Y=0", `${first.xMax} X`, "全部资源用于 X。")
        ),
        point(
          "y-intercept",
          0,
          first.yMax,
          "全部生产 Y",
          first.color,
          detail("X=0", `${first.yMax} Y`, "全部资源用于 Y。")
        )
      ]
    }
  );
  const secondPanel = linearPanel(
    "b",
    second.label,
    "产品 X",
    "产品 Y",
    [0, Math.max(first.xMax, second.xMax)],
    [0, Math.max(first.yMax, second.yMax)],
    [
      line(
        "ppf",
        second.label,
        [
          { x: 0, y: second.yMax },
          { x: second.xMax, y: 0 }
        ],
        second.color,
        detail(
          "Y=" + second.yMax + "-\\frac{" + second.yMax + "}{" + second.xMax + "}X",
          `${second.xMax} X 或 ${second.yMax} Y`,
          `${second.label}在一天内可达到的两个截距组合。`
        )
      )
    ],
    {
      points: [
        point(
          "x-intercept",
          second.xMax,
          0,
          "全部生产 X",
          second.color,
          detail("Y=0", `${second.xMax} X`, "全部资源用于 X。")
        ),
        point(
          "y-intercept",
          0,
          second.yMax,
          "全部生产 Y",
          second.color,
          detail("X=0", `${second.yMax} Y`, "全部资源用于 Y。")
        )
      ]
    }
  );
  return { title, caption, panels: [firstPanel, secondPanel], focus };
}

function marketFigure(
  id: string
): ExerciseFigure {
  if (id === "ch02-c-07") {
    return {
      title: "需求、供给与均衡调整",
      caption: "移动价格线可以比较需求量与供给量，并看到需求增加后的新均衡。",
      focus: [
        "market::point::equilibrium",
        "market::point::p15-demand",
        "market::point::new-equilibrium"
      ],
      panels: [
        linearPanel(
          "market",
          "市场均衡",
          "数量 Q",
          "价格 P",
          [0, 100],
          [0, 55],
          [
            line(
              "demand",
              "原需求",
              [
                { x: 0, y: 50 },
                { x: 100, y: 0 }
              ],
              COLORS.demand,
              detail("Q_d=100-2P", "P=50 时 Q=0", "原需求曲线。", "demand")
            ),
            line(
              "supply",
              "供给",
              [
                { x: 20, y: 0 },
                { x: 100, y: 40 }
              ],
              COLORS.supply,
              detail("Q_s=20+2P", "P=20 时 Q=60", "供给曲线。", "supply")
            ),
            line(
              "new-demand",
              "新需求",
              [
                { x: 20, y: 50 },
                { x: 100, y: 10 }
              ],
              COLORS.demand,
              detail(
                "Q_d'=120-2P",
                "P=25 时 Q=70",
                "需求增加后，原价格下出现超额需求。",
                "demand"
              ),
              true
            )
          ],
          {
            points: [
              point(
                "equilibrium",
                60,
                20,
                "原均衡 (60, 20)",
                COLORS.forest,
                detail(
                  "100-2P=20+2P",
                  "P=20，Q=60",
                  "需求量与供给量相等。",
                  "profit"
                )
              ),
              point(
                "new-equilibrium",
                70,
                25,
                "新均衡 (70, 25)",
                COLORS.forest,
                detail(
                  "120-2P=20+2P",
                  "P=25，Q=70",
                  "需求右移后的新均衡。",
                  "profit"
                )
              ),
              point("p15-demand", 70, 15, "P=15 时的需求量", COLORS.demand),
              point("p15-supply", 50, 15, "P=15 时的供给量", COLORS.supply)
            ],
            guides: [
              {
                id: "p15",
                kind: "y",
                value: 15,
                label: "P=15",
                dashed: true
              }
            ]
          }
        )
      ]
    };
  }

  if (id === "ch02-c-09") {
    return {
      title: "从量税与税负分担",
      caption: "税楔把买者价格与卖者价格分开，税后成交量由两条价格差为 20 元的曲线决定。",
      focus: [
        "tax::point::tax-buyer",
        "tax::area::tax-revenue",
        "tax::point::before-equilibrium"
      ],
      panels: [
        linearPanel(
          "tax",
          "税后均衡",
          "数量 Q",
          "价格 P",
          [0, 70],
          [0, 100],
          [
            line(
              "demand",
              "需求",
              [
                { x: 0, y: 100 },
                { x: 70, y: 30 }
              ],
              COLORS.demand,
              detail("P=100-Q", "Q=30 时买者支付 70 元", "税后买者价格。", "demand")
            ),
            line(
              "supply",
              "供给",
              [
                { x: 0, y: 20 },
                { x: 70, y: 90 }
              ],
              COLORS.supply,
              detail("P=20+Q", "Q=30 时卖者得到 50 元", "税后卖者价格。", "supply")
            )
          ],
          {
            points: [
              point(
                "before-equilibrium",
                40,
                60,
                "税前均衡 (40, 60)",
                COLORS.forest,
                detail(
                  "100-Q=20+Q",
                  "P=60，Q=40",
                  "征税前的市场均衡。",
                  "profit"
                )
              ),
              point(
                "tax-buyer",
                30,
                70,
                "买者价格 70 元",
                COLORS.demand,
                detail("P_b=100-30", "P_b=70", "消费者承担的含税价格。", "demand")
              ),
              point(
                "tax-seller",
                30,
                50,
                "卖者价格 50 元",
                COLORS.supply,
                detail("P_s=20+30", "P_s=50", "生产者扣除税后得到的价格。", "supply")
              )
            ],
            areas: [
              area(
                "tax-revenue",
                "税收收入",
                [
                  { x: 0, y: 50 },
                  { x: 0, y: 70 },
                  { x: 30, y: 70 },
                  { x: 30, y: 50 }
                ],
                "var(--tax-soft)",
                "600 元",
                "单位税 20 元乘以税后成交量 30 单位。",
                "R=tQ_t",
                detail("R=20\\times30", "600 元", "政府取得的税收收入。", "tax")
              ),
              area(
                "dwl",
                "无谓损失",
                [
                  { x: 30, y: 70 },
                  { x: 30, y: 50 },
                  { x: 40, y: 60 }
                ],
                "var(--dwl-soft)",
                "100 元",
                "税后成交量低于税前成交量造成的剩余损失。",
                "DWL=\\frac12t(Q_0-Q_t)",
                detail(
                  "DWL=\\frac12\\times20\\times10",
                  "100 元",
                  "税收造成的无谓损失。",
                  "dwl"
                )
              )
            ],
            guides: [
              {
                id: "quantity",
                kind: "x",
                value: 30,
                label: "Q_t=30",
                dashed: true
              }
            ]
          }
        )
      ]
    };
  }

  return {
    title: "消费者剩余与生产者剩余",
    caption: "价格线以上和以下的两块面积分别衡量买卖双方从交易中得到的净收益。",
    focus: ["surplus::area::cs", "surplus::area::ps", "surplus::point::equilibrium"],
    panels: [
      linearPanel(
        "surplus",
        "市场总剩余",
        "数量 Q",
        "价格 P",
        [0, 50],
        [0, 60],
        [
          line(
            "demand",
            "需求",
            [
              { x: 0, y: 50 },
              { x: 50, y: 0 }
            ],
            COLORS.demand,
            detail("P=50-Q", "均衡时 P=30", "需求曲线。", "demand")
          ),
          line(
            "supply",
            "供给",
            [
              { x: 0, y: 10 },
              { x: 50, y: 60 }
            ],
            COLORS.supply,
            detail("P=10+Q", "均衡时 P=30", "供给曲线。", "supply")
          )
        ],
        {
          points: [
            point(
              "equilibrium",
              20,
              30,
              "均衡 (20, 30)",
              COLORS.forest,
              detail("50-Q=10+Q", "Q=20，P=30", "市场出清。", "profit")
            )
          ],
          areas: [
            area(
              "cs",
              "消费者剩余",
              [
                { x: 0, y: 30 },
                { x: 0, y: 50 },
                { x: 20, y: 30 }
              ],
              "var(--demand-soft)",
              "200 元",
              "消费者愿意支付总额与实际支付总额的差额。",
              "CS=\\frac12(50-30)\\times20",
              detail(
                "CS=\\frac12(50-30)\\times20",
                "200 元",
                "需求曲线以下、价格线以上。",
                "cs"
              )
            ),
            area(
              "ps",
              "生产者剩余",
              [
                { x: 0, y: 30 },
                { x: 0, y: 10 },
                { x: 20, y: 30 }
              ],
              "var(--supply-soft)",
              "200 元",
              "生产者实际得到总额与最低可接受收入之差。",
              "PS=\\frac12(30-10)\\times20",
              detail(
                "PS=\\frac12(30-10)\\times20",
                "200 元",
                "价格线以下、供给曲线以上。",
                "ps"
              )
            )
          ]
        }
      )
    ]
  };
}

function consumerFigure(
  id: string
): ExerciseFigure {
  if (id === "ch03-c-07") {
    return {
      title: "预算约束与效用最大化",
      caption: "预算线与最高可达无差异曲线相切于 $X=5$、$Y=10$。",
      focus: ["consumer::point::tangency", "consumer::line::budget", "consumer::line::indifference"],
      panels: [
        linearPanel(
          "consumer",
          "消费者均衡",
          "商品 X",
          "商品 Y",
          [0, 12],
          [0, 22],
          [
            line(
              "budget",
              "预算线",
              [
                { x: 0, y: 20 },
                { x: 10, y: 0 }
              ],
              COLORS.neutral,
              detail("10X+5Y=100", "截距 10X，20Y", "预算线斜率为 2。")
            ),
            line(
              "indifference",
              "无差异曲线 U=50",
              sample(2, 12, 40, (value) => 50 / value),
              COLORS.profit,
              detail("XY=50", "在切点 U=50", "与预算线相切的无差异曲线。", "profit")
            )
          ],
          {
            points: [
              point(
                "tangency",
                5,
                10,
                "最优组合 (5, 10)",
                COLORS.forest,
                detail(
                  "\\frac{Y}{10}=\\frac{X}{5}",
                  "X=5，Y=10，U=50",
                  "边际效用之比等于价格比。",
                  "profit"
                )
              )
            ]
          }
        )
      ]
    };
  }

  if (id === "ch03-c-08") {
    return {
      title: "柯布道格拉斯需求",
      caption: "效用函数为 $U=X^{0.5}Y^{0.5}$ 时，最优组合为 $X=20$、$Y=10$。",
      focus: ["consumer::point::tangency", "consumer::line::budget", "consumer::line::indifference"],
      panels: [
        linearPanel(
          "consumer",
          "等份额最优组合",
          "商品 X",
          "商品 Y",
          [0, 42],
          [0, 22],
          [
            line(
              "budget",
              "预算线",
              [
                { x: 0, y: 20 },
                { x: 40, y: 0 }
              ],
              COLORS.neutral,
              detail("5X+10Y=200", "截距 40X，20Y", "预算线斜率为 0.5。")
            ),
            line(
              "indifference",
              "无差异曲线 U≈14.14",
              sample(8, 42, 40, (value) => 200 / value),
              COLORS.profit,
              detail("XY=200", "U=\\sqrt{200}", "与预算线相切。", "profit")
            )
          ],
          {
            points: [
              point(
                "tangency",
                20,
                10,
                "最优组合 (20, 10)",
                COLORS.forest,
                detail(
                  "X=\\frac{200}{2\\times5},\\quad Y=\\frac{200}{2\\times10}",
                  "X=20，Y=10",
                  "两种商品的支出各占收入一半。",
                  "profit"
                )
              )
            ]
          }
        )
      ]
    };
  }

  if (id === "ch03-c-09") {
    return {
      title: "非等份额效用函数",
      caption: "在 $U=X^2Y$ 与预算约束 $2X+3Y=90$ 下，切点为 $X=30$、$Y=10$。",
      focus: ["consumer::point::tangency", "consumer::line::budget", "consumer::line::indifference"],
      panels: [
        linearPanel(
          "consumer",
          "消费者均衡",
          "商品 X",
          "商品 Y",
          [0, 50],
          [0, 32],
          [
            line(
              "budget",
              "预算线",
              [
                { x: 0, y: 30 },
                { x: 45, y: 0 }
              ],
              COLORS.neutral,
              detail("2X+3Y=90", "截距 45X，30Y", "预算线斜率为 2/3。")
            ),
            line(
              "indifference",
              "无差异曲线 U=9000",
              sample(15, 50, 40, (value) => 9000 / (value * value)),
              COLORS.profit,
              detail("X^2Y=9000", "切点处 U=9000", "曲线与预算线相切。", "profit")
            )
          ],
          {
            points: [
              point(
                "tangency",
                30,
                10,
                "最优组合 (30, 10)",
                COLORS.forest,
                detail(
                  "2X+3\\left(\\frac{X}{3}\\right)=90",
                  "X=30，Y=10",
                  "代入预算线后求得最优组合。",
                  "profit"
                )
              )
            ]
          }
        )
      ]
    };
  }

  return {
    title: "价格下降的替代效应与收入效应",
    caption: "两条实际预算线与一条补偿预算线把总效应 30 拆成替代效应 15 和收入效应 15。",
    focus: [
      "consumer::point::initial",
      "consumer::point::compensated",
      "consumer::point::final"
    ],
    panels: [
      linearPanel(
        "consumer",
        "斯勒茨基分解",
        "商品 X",
        "商品 Y",
        [0, 65],
        [0, 65],
        [
          line(
            "old-budget",
            "原预算线",
            [
              { x: 0, y: 60 },
              { x: 60, y: 0 }
            ],
            COLORS.neutral,
            detail("2X+2Y=120", "初始 X=30，Y=30", "原价格 P_x=2。")
          ),
          line(
            "new-budget",
            "新预算线",
            [
              { x: 0, y: 60 },
              { x: 120, y: 0 }
            ],
            COLORS.demand,
            detail("X+2Y=120", "价格下降后 X=60", "新价格 P_x=1。", "demand")
          ),
          line(
            "compensated-budget",
            "补偿预算线",
            [
              { x: 0, y: 45 },
              { x: 90, y: 0 }
            ],
            COLORS.supply,
            detail("X+2Y=90", "补偿点 X=45", "保持原组合可负担。", "supply"),
            true
          )
        ],
        {
          points: [
            point(
              "initial",
              30,
              30,
              "原均衡 (30, 30)",
              COLORS.neutral,
              detail("Y=X", "X=30，Y=30", "初始效用 U=900。")
            ),
            point(
              "compensated",
              45,
              22.5,
              "补偿点 (45, 22.5)",
              COLORS.supply,
              detail(
                "X+2Y=90,\\quad Y=\\frac{X}{2}",
                "X=45",
                "替代效应为 45-30=15。",
                "supply"
              )
            ),
            point(
              "final",
              60,
              30,
              "新均衡 (60, 30)",
              COLORS.demand,
              detail(
                "X+2Y=120,\\quad Y=\\frac{X}{2}",
                "X=60",
                "收入效应为 60-45=15。",
                "demand"
              )
            )
          ],
          guides: [
            {
              id: "initial-x",
              kind: "x",
              value: 30,
              label: "X_0=30",
              dashed: true
            },
            {
              id: "final-x",
              kind: "x",
              value: 60,
              label: "X_1=60",
              dashed: true
            }
          ]
        }
      )
    ]
  };
}

function productionFigure(
  id: string
): ExerciseFigure {
  if (id === "ch04-c-06") {
    const tp = (value: number) => 10 * value + 6 * value ** 2 - value ** 3;
    const ap = (value: number) => (value === 0 ? 0 : 10 + 6 * value - value ** 2);
    const mp = (value: number) => 10 + 12 * value - 3 * value ** 2;
    return {
      title: "总产量、平均产量与边际产量",
      caption: "MP 穿过 AP 的最高点；$L=3$ 时 $MP=AP=19$，AP 达到最大。",
      focus: ["prod::point::l2", "prod::point::l3", "prod::line::mp"],
      panels: [
        linearPanel(
          "prod",
          "短期生产函数",
          "劳动 L",
          "产量",
          [0, 5],
          [0, 60],
          [
            line(
              "tp",
              "总产量 TP",
              sample(0, 5, 60, tp),
              COLORS.forest,
              detail("TP=10L+6L^2-L^3", "L=3 时 TP=57", "短期总产量。", "profit")
            ),
            line(
              "ap",
              "平均产量 AP",
              sample(0.2, 5, 60, ap),
              COLORS.demand,
              detail("AP=10+6L-L^2", "L=3 时 AP=19", "每单位劳动产出。", "demand")
            ),
            line(
              "mp",
              "边际产量 MP",
              sample(0, 5, 60, mp),
              COLORS.supply,
              detail("MP=10+12L-3L^2", "L=3 时 MP=19", "新增一单位劳动的产出。", "supply")
            )
          ],
          {
            points: [
              point(
                "l2",
                2,
                tp(2),
                "L=2，TP=36",
                COLORS.forest,
                detail("TP(2)=36,\\quad AP=18,\\quad MP=22", "TP=36", "第二阶段前的投入点。", "profit")
              ),
              point(
                "l3",
                3,
                19,
                "L=3，AP=MP=19",
                COLORS.profit,
                detail("MP(3)=AP(3)=19", "AP 最大", "MP 曲线穿过 AP 最高点。", "profit")
              )
            ],
            guides: [
              {
                id: "l3",
                kind: "x",
                value: 3,
                label: "L=3",
                dashed: true
              }
            ]
          }
        )
      ]
    };
  }

  if (id === "ch04-c-07") {
    return {
      title: "等产量线与规模报酬",
      caption: "K 与 L 同时翻倍后，$Q=6$ 变为 $Q=12$，产量与投入同比例增加。",
      focus: ["isoquant::point::current", "isoquant::point::scaled", "isoquant::line::current"],
      panels: [
        linearPanel(
          "isoquant",
          "Q=K^{0.5}L^{0.5}",
          "劳动 L",
          "资本 K",
          [0, 20],
          [0, 20],
          [
            line(
              "current",
              "等产量线 Q=6",
              sample(2.4, 18, 50, (value) => 36 / value),
              COLORS.forest,
              detail("KL=36", "Q=6", "当前产量对应的等产量线。", "profit")
            ),
            line(
              "scaled",
              "等产量线 Q=12",
              sample(4.8, 18, 50, (value) => 144 / value),
              COLORS.demand,
              detail("KL=144", "Q=12", "投入翻倍后的等产量线。", "demand"),
              true
            )
          ],
          {
            points: [
              point(
                "current",
                9,
                4,
                "K=4，L=9",
                COLORS.forest,
                detail("Q=\\sqrt{4}\\sqrt{9}=6", "Q=6", "当前投入组合。", "profit")
              ),
              point(
                "scaled",
                18,
                8,
                "K=8，L=18",
                COLORS.demand,
                detail("Q=\\sqrt{8}\\sqrt{18}=12", "Q=12", "投入翻倍后产量也翻倍。", "demand")
              )
            ]
          }
        )
      ]
    };
  }

  const tp = (value: number) => 12 * value - 0.5 * value ** 2;
  return {
    title: "边际产品价值与劳动需求",
    caption: "$VMP_L=24-2L$。工资为 8 元时，利润最大化劳动投入为 8 单位。",
    focus: ["vmp::point::optimal", "vmp::line::vmp", "vmp::line::wage"],
    panels: [
      linearPanel(
        "vmp",
        "劳动边际产品价值",
        "劳动 L",
        "货币值",
        [0, 12],
        [0, 30],
        [
          line(
            "vmp",
            "VMP_L",
            [
              { x: 0, y: 24 },
              { x: 12, y: 0 }
            ],
            COLORS.demand,
            detail("VMP_L=2(12-L)", "L=8 时 VMP=8", "边际产品价值曲线。", "demand")
          ),
          line(
            "wage",
            "工资 W=8",
            [
              { x: 0, y: 8 },
              { x: 12, y: 8 }
            ],
            COLORS.supply,
            detail("W=8", "单位劳动成本 8 元", "完全竞争厂商面对的工资。", "supply")
          )
        ],
        {
          points: [
            point(
              "optimal",
              8,
              8,
              "VMP=W",
              COLORS.forest,
              detail("2(12-L)=8", "L=8，Q=64", "利润最大化劳动投入。", "profit")
            )
          ]
        }
      ),
      linearPanel(
        "output",
        "产量与收益",
        "劳动 L",
        "产量或收益",
        [0, 12],
        [0, 70],
        [
          line(
            "tp",
            "总产量",
            sample(0, 12, 50, tp),
            COLORS.profit,
            detail("TP=12L-0.5L^2", "L=8 时 TP=64", "短期生产函数。", "profit")
          )
        ],
        {
          points: [
            point("output", 8, 64, "TR=128", COLORS.forest, detail("TR=2\\times64", "TR=128", "产品价格 P=2。", "profit"))
          ]
        }
      )
    ]
  };
}

function isoquantCostFigure(
  id: string
): ExerciseFigure {
  if (id === "ch04-c-09") {
    return {
      title: "边际技术替代率与等成本线",
      caption: "当前 $MRTS=4/9$，低于要素价格比 $1/2$，应减少劳动并增加资本。",
      focus: ["iso::point::current", "iso::line::isocost", "iso::point::optimal"],
      panels: [
        linearPanel(
          "iso",
          "既定产量 Q=6",
          "劳动 L",
          "资本 K",
          [0, 18],
          [0, 14],
          [
            line(
              "isoquant",
              "等产量线",
              sample(4, 18, 60, (value) => 36 / value),
              COLORS.profit,
              detail("KL=36", "Q=6", "生产 6 单位产品的投入组合。", "profit")
            ),
            line(
              "isocost",
              "等成本线 C=17",
              [
                { x: 0, y: 8.5 },
                { x: 17, y: 0 }
              ],
              COLORS.neutral,
              detail("L+2K=17", "w=1，r=2", "当前要素价格下的等成本线。")
            )
          ],
          {
            points: [
              point(
                "current",
                9,
                4,
                "当前 (9, 4)",
                COLORS.supply,
                detail(
                  "MRTS=\\frac{MP_L}{MP_K}=\\frac{4}{9}",
                  "MRTS≈0.44",
                  "当前 MRTS 小于 w/r=0.5。",
                  "supply"
                )
              ),
              point(
                "optimal",
                8.49,
                4.24,
                "调整后",
                COLORS.forest,
                detail(
                  "K/L=\\frac{w}{r}",
                  "L≈8.49，K≈4.24",
                  "成本最小组合更偏向资本。",
                  "profit"
                )
              )
            ]
          }
        )
      ]
    };
  }

  return {
    title: "成本最小化",
    caption: "等产量线与等成本线相切于 $L=10$、$K=40$，最小成本为 80。",
    focus: ["iso::point::optimal", "iso::line::isocost", "iso::point::optimal"],
    panels: [
      linearPanel(
        "iso",
        "生产 20 单位产品",
        "劳动 L",
        "资本 K",
        [0, 80],
        [0, 80],
        [
          line(
            "isoquant",
            "等产量线 Q=20",
            sample(5, 75, 70, (value) => 400 / value),
            COLORS.profit,
            detail("KL=400", "L=10，K=40", "既定产量约束。", "profit")
          ),
          line(
            "isocost",
            "等成本线 C=80",
            [
              { x: 0, y: 80 },
              { x: 20, y: 0 }
            ],
            COLORS.neutral,
            detail("4L+K=80", "w=4，r=1", "最低成本等成本线。")
          )
        ],
        {
          points: [
            point(
              "optimal",
              10,
              40,
              "最优组合 (10, 40)",
              COLORS.forest,
              detail("K=4L,\\quad 2L=20", "L=10，K=40", "成本最小组合。", "profit")
            )
          ]
        }
      )
    ]
  };
}

function costCurvesFigure(id: string): ExerciseFigure {
  if (id === "ch05-c-08") {
    const stc = (value: number) =>
      0.04 * value ** 3 - 0.8 * value ** 2 + 10 * value + 20;
    const atc = (value: number) => stc(value) / value;
    const avc = (value: number) => 0.04 * value ** 2 - 0.8 * value + 10;
    const afc = (value: number) => 20 / value;
    const mc = (value: number) => 0.12 * value ** 2 - 1.6 * value + 10;
    return {
      title: "短期成本曲线",
      caption: "$Q=10$ 时 $AVC=MC=6$，边际成本曲线穿过平均可变成本最低点。",
      focus: ["cost::point::minimum", "cost::line::mc", "cost::line::atc"],
      panels: [
        linearPanel(
          "cost",
          "单位成本",
          "产量 Q",
          "成本",
          [1, 20],
          [0, 24],
          [
            line("atc", "ATC", sample(1, 20, 70, atc), COLORS.forest, detail("ATC=0.04Q^2-0.8Q+10+\\frac{20}{Q}", "Q=10 时 ATC=8", "平均总成本。", "profit")),
            line("avc", "AVC", sample(1, 20, 70, avc), COLORS.supply, detail("AVC=0.04Q^2-0.8Q+10", "最低点 Q=10，AVC=6", "平均可变成本。", "supply")),
            line("afc", "AFC", sample(1, 20, 70, afc), COLORS.neutral, detail("AFC=20/Q", "随产量递减", "平均固定成本。")),
            line("mc", "MC", sample(0.5, 20, 70, mc), COLORS.demand, detail("MC=0.12Q^2-1.6Q+10", "Q=10 时 MC=6", "边际成本。", "demand"))
          ],
          {
            points: [
              point(
                "minimum",
                10,
                6,
                "AVC 最低点",
                COLORS.forest,
                detail("MC(10)=AVC(10)=6", "6 元", "MC 与 AVC 相交。", "profit")
              )
            ]
          }
        )
      ]
    };
  }

  const lac = (value: number) => value ** 2 - 20 * value + 200;
  const lmc = (value: number) => 3 * value ** 2 - 40 * value + 200;
  return {
    title: "长期平均成本与边际成本",
    caption: "LAC 在 $Q=10$ 时达到最低值 100，LMC 与 LAC 在该点相交。",
    focus: ["cost::point::minimum", "cost::line::lac", "cost::line::lmc"],
    panels: [
      linearPanel(
        "cost",
        "长期成本",
        "产量 Q",
        "成本",
        [0, 20],
        [0, 260],
        [
          line("lac", "LAC", sample(0, 20, 70, lac), COLORS.forest, detail("LAC=Q^2-20Q+200", "最低 LAC=100", "平均成本最低点 Q=10。", "profit")),
          line("lmc", "LMC", sample(3, 20, 70, lmc), COLORS.demand, detail("LMC=3Q^2-40Q+200", "LMC(10)=100", "边际成本曲线。", "demand"))
        ],
        {
          points: [
            point(
              "minimum",
              10,
              100,
              "LAC=LMC=100",
              COLORS.forest,
              detail("LAC(10)=LMC(10)=100", "Q=10", "平均成本最低，规模效率实现。", "profit")
            )
          ]
        }
      )
    ]
  };
}

function competitionFigure(
  id: string
): ExerciseFigure {
  if (id === "ch06-c-06") {
    return {
      title: "完全竞争厂商的短期利润",
      caption: "价格线与 MC 曲线交于 $Q=20$；$AC=20$，单位利润为 5 元。",
      focus: ["competition::area::profit", "competition::point::equilibrium", "competition::line::price"],
      panels: [
        linearPanel(
          "competition",
          "厂商短期均衡",
          "产量 Q",
          "价格与成本",
          [0, 26],
          [0, 55],
          [
            line("price", "价格 P=25", [{ x: 0, y: 25 }, { x: 26, y: 25 }], COLORS.forest, detail("P=25", "厂商接受市场价格", "价格线与边际收益重合。", "profit")),
            line("mc", "MC", [{ x: 0, y: 5 }, { x: 26, y: 31 }], COLORS.demand, detail("MC=Q+5", "Q=20 时 MC=25", "边际成本曲线。", "demand")),
            line("avc", "AVC", [{ x: 0, y: 5 }, { x: 26, y: 18 }], COLORS.supply, detail("AVC=0.5Q+5", "Q=20 时 AVC=15", "停产判断基准。", "supply")),
            line("ac", "AC", sample(1, 26, 60, (value) => 0.5 * value + 5 + 100 / value), COLORS.neutral, detail("AC=0.5Q+5+\\frac{100}{Q}", "Q=20 时 AC=20", "平均总成本。"))
          ],
          {
            points: [
              point("equilibrium", 20, 25, "P=MC", COLORS.forest, detail("Q+5=25", "Q=20", "利润最大化产量。", "profit"))
            ],
            areas: [
              area(
                "profit",
                "经济利润",
                [
                  { x: 0, y: 20 },
                  { x: 0, y: 25 },
                  { x: 20, y: 25 },
                  { x: 20, y: 20 }
                ],
                "var(--profit-soft)",
                "100 元",
                "单位利润 5 元乘以产量 20。",
                "\\pi=(P-AC)Q",
                detail("\\pi=(25-20)\\times20", "100 元", "正经济利润。", "profit")
              )
            ]
          }
        )
      ]
    };
  }

  if (id === "ch06-c-07") {
    return {
      title: "继续营业与停业比较",
      caption: "价格为 10 元时厂商亏损 27 元，但停业会损失固定成本 36 元。",
      focus: ["competition::area::loss", "competition::point::equilibrium", "competition::line::price"],
      panels: [
        linearPanel(
          "competition",
          "短期亏损",
          "产量 Q",
          "价格与成本",
          [0, 14],
          [0, 45],
          [
            line("price", "价格 P=10", [{ x: 0, y: 10 }, { x: 14, y: 10 }], COLORS.forest, detail("P=10", "市场价格", "边际收益线。", "profit")),
            line("mc", "MC", [{ x: 0, y: 4 }, { x: 14, y: 32 }], COLORS.demand, detail("MC=2Q+4", "Q=3 时 MC=10", "边际成本。", "demand")),
            line("avc", "AVC", [{ x: 0, y: 4 }, { x: 14, y: 18 }], COLORS.supply, detail("AVC=Q+4", "Q=3 时 AVC=7", "价格仍高于 AVC。", "supply")),
            line("ac", "AC", sample(1, 14, 60, (value) => value + 4 + 36 / value), COLORS.neutral, detail("AC=Q+4+\\frac{36}{Q}", "Q=3 时 AC=19", "价格低于 AC。"))
          ],
          {
            points: [
              point("equilibrium", 3, 10, "P=MC", COLORS.forest, detail("2Q+4=10", "Q=3", "亏损最小化产量。", "profit"))
            ],
            areas: [
              area(
                "loss",
                "营业亏损",
                [
                  { x: 0, y: 10 },
                  { x: 0, y: 19 },
                  { x: 3, y: 19 },
                  { x: 3, y: 10 }
                ],
                "var(--supply-soft)",
                "27 元",
                "单位亏损 9 元乘以产量 3。",
                "\\pi=(10-19)\\times3",
                detail("\\pi=(10-19)\\times3", "-27 元", "继续营业损失小于停业损失 36 元。", "neutral")
              )
            ]
          }
        )
      ]
    };
  }

  return {
    title: "长期均衡与市场供给",
    caption: "单个厂商在 LAC 最低点生产 10 单位，价格为 20 元；市场均衡量为 800，容纳 80 家厂商。",
    focus: ["firm::point::minimum", "market::point::equilibrium", "firm::line::lac"],
    panels: [
      linearPanel(
        "firm",
        "典型厂商",
        "厂商产量 Q",
        "价格与成本",
        [0, 20],
        [0, 120],
        [
          line("lac", "LAC", sample(0, 20, 60, (value) => value ** 2 - 20 * value + 120), COLORS.forest, detail("LAC=Q^2-20Q+120", "最低 LAC=20", "低于 20 元会退出。", "profit")),
          line("price", "P=20", [{ x: 0, y: 20 }, { x: 20, y: 20 }], COLORS.neutral, detail("P=20", "长期均衡价格", "价格等于 LAC 最小值。"))
        ],
        {
          points: [
            point("minimum", 10, 20, "LAC 最低点", COLORS.forest, detail("P=\\min LAC", "Q=10，P=20", "厂商长期均衡产量。", "profit"))
          ]
        }
      ),
      linearPanel(
        "market",
        "市场",
        "市场数量 Q",
        "价格 P",
        [0, 1000],
        [0, 100],
        [
          line("demand", "市场需求", [{ x: 0, y: 100 }, { x: 1000, y: 0 }], COLORS.demand, detail("Q_d=1000-10P", "P=20 时 Q=800", "市场需求。", "demand")),
          line("supply", "长期供给", [{ x: 0, y: 20 }, { x: 1000, y: 20 }], COLORS.supply, detail("P=20", "长期供给", "成本不变行业。", "supply"))
        ],
        {
          points: [
            point("equilibrium", 800, 20, "市场均衡 800", COLORS.forest, detail("Q_d=1000-10\\times20", "Q=800", "市场交易量。", "profit"))
          ]
        }
      )
    ]
  };
}

function monopolyFigure(id: string): ExerciseFigure {
  if (id === "ch07-c-07") {
    return {
      title: "垄断定价与无谓损失",
      caption: "$MR=MC$ 决定 $Q=40$、$P=60$；按 $P=MC$ 定价时产量为 80。",
      focus: ["monopoly::area::profit", "monopoly::area::dwl", "monopoly::point::competitive"],
      panels: [
        linearPanel(
          "monopoly",
          "垄断厂商",
          "产量 Q",
          "价格与成本",
          [0, 100],
          [0, 100],
          [
            line("demand", "需求", [{ x: 0, y: 100 }, { x: 100, y: 0 }], COLORS.demand, detail("P=100-Q", "Q=40 时 P=60", "市场需求。", "demand")),
            line("mr", "边际收益", [{ x: 0, y: 100 }, { x: 50, y: 0 }], COLORS.tax, detail("MR=100-2Q", "Q=40 时 MR=20", "MR 位于需求曲线下方。", "tax")),
            line("mc", "边际成本", [{ x: 0, y: 20 }, { x: 100, y: 20 }], COLORS.supply, detail("MC=20", "单位成本恒为 20", "边际成本。", "supply"))
          ],
          {
            points: [
              point("monopoly", 40, 60, "垄断 (40, 60)", COLORS.forest, detail("MR=MC", "Q=40，P=60", "垄断利润最大化。", "profit")),
              point("competitive", 80, 20, "竞争定价 (80, 20)", COLORS.demand, detail("P=MC", "Q=80，P=20", "边际成本定价。", "demand"))
            ],
            areas: [
              area(
                "profit",
                "经济利润",
                [
                  { x: 0, y: 20 },
                  { x: 0, y: 60 },
                  { x: 40, y: 60 },
                  { x: 40, y: 20 }
                ],
                "var(--profit-soft)",
                "1,500 元",
                "单位加成 40 元乘以产量 40。",
                "\\pi=(P-MC)Q-F",
                detail("\\pi=(60-20)\\times40-100", "1,500 元", "扣除固定成本后的利润。", "profit")
              ),
              area(
                "dwl",
                "无谓损失",
                [
                  { x: 40, y: 60 },
                  { x: 40, y: 20 },
                  { x: 80, y: 20 }
                ],
                "var(--dwl-soft)",
                "800 元",
                "垄断产量不足造成的净福利损失。",
                "DWL=\\frac12(60-20)(80-40)",
                detail("DWL=800", "800 元", "未发生的互利交易。", "dwl")
              )
            ]
          }
        )
      ]
    };
  }

  if (id === "ch07-c-09") {
    return {
      title: "古诺反应函数与均衡",
      caption: "两条反应函数交于 $q_1=q_2=30$；市场总产量 60，价格为 40。",
      focus: ["cournot::point::equilibrium", "cournot::line::reaction1", "cournot::line::reaction2"],
      panels: [
        linearPanel(
          "cournot",
          "双寡头产量选择",
          "厂商 1 产量 q_1",
          "厂商 2 产量 q_2",
          [0, 90],
          [0, 90],
          [
            line("reaction1", "厂商 1 反应函数", [{ x: 0, y: 90 }, { x: 45, y: 0 }], COLORS.demand, detail("q_1=\\frac{90-q_2}{2}", "q_2=0 时 q_1=45", "厂商 1 的最佳反应。", "demand")),
            line("reaction2", "厂商 2 反应函数", [{ x: 0, y: 45 }, { x: 90, y: 0 }], COLORS.supply, detail("q_2=\\frac{90-q_1}{2}", "q_1=0 时 q_2=45", "厂商 2 的最佳反应。", "supply"))
          ],
          {
            points: [
              point("equilibrium", 30, 30, "古诺均衡 (30, 30)", COLORS.forest, detail("q_1=q_2=30", "Q=60，P=40", "双方均无偏离动机。", "profit")),
              point("monopoly", 45, 0, "垄断产量 45", COLORS.tax, detail("Q_m=45", "P=55", "市场总产量更低。", "tax")),
              point("competitive", 90, 0, "竞争产量 90", COLORS.demand, detail("P=MC=10", "Q=90", "完全竞争产量最高。", "demand"))
            ]
          }
        )
      ]
    };
  }

  return {
    title: "勒纳指数与价格加成",
    caption: "需求弹性绝对值为 3，勒纳指数为 1/3，利润最大化价格为 30 元。",
    focus: ["markup::bar::markup", "markup::bar::price", "markup::bar::mc"],
    bars: [
      {
        id: "mc",
        label: "边际成本",
        value: 20,
        display: "20 元",
        description: "新增一单位产品的成本。",
        formulaTex: "MC=20",
        tone: "supply"
      },
      {
        id: "markup",
        label: "价格加成",
        value: 10,
        display: "10 元",
        description: "价格超出边际成本的部分。",
        formulaTex: "P-MC=10",
        tone: "profit"
      },
      {
        id: "price",
        label: "垄断价格",
        value: 30,
        display: "30 元",
        description: "由勒纳条件求出的利润最大化价格。",
        formulaTex: "P=30",
        tone: "demand"
      },
      {
        id: "rate",
        label: "加成率",
        value: 50,
        display: "50%",
        description: "价格加成相对于边际成本的比例。",
        formulaTex: "\\frac{P-MC}{MC}=50\\%",
        tone: "tax"
      }
    ]
  };
}

function discriminationFigure(): ExerciseFigure {
  return {
    title: "分割市场中的三级价格歧视",
    caption: "两个市场分别按 $MR=MC$ 定价，产量为 45 和 35，价格为 55 和 45。",
    focus: ["market1::point::equilibrium", "market2::point::equilibrium", "market1::line::mr"],
    panels: [
      linearPanel(
        "market1",
        "市场 1",
        "产量 Q_1",
        "价格 P_1",
        [0, 100],
        [0, 100],
        [
          line("demand", "需求", [{ x: 0, y: 100 }, { x: 100, y: 0 }], COLORS.demand, detail("P_1=100-Q_1", "Q_1=45 时 P_1=55", "市场 1 需求。", "demand")),
          line("mr", "边际收益", [{ x: 0, y: 100 }, { x: 50, y: 0 }], COLORS.tax, detail("MR_1=100-2Q_1", "Q_1=45 时 MR=10", "市场 1 边际收益。", "tax")),
          line("mc", "边际成本", [{ x: 0, y: 10 }, { x: 100, y: 10 }], COLORS.supply, detail("MC=10", "两市场共同边际成本", "边际成本。", "supply"))
        ],
        {
          points: [
            point("equilibrium", 45, 55, "Q_1=45，P_1=55", COLORS.forest, detail("100-2Q_1=10", "Q_1=45，P_1=55", "市场 1 最优产量。", "profit"))
          ]
        }
      ),
      linearPanel(
        "market2",
        "市场 2",
        "产量 Q_2",
        "价格 P_2",
        [0, 80],
        [0, 80],
        [
          line("demand", "需求", [{ x: 0, y: 80 }, { x: 80, y: 0 }], COLORS.demand, detail("P_2=80-Q_2", "Q_2=35 时 P_2=45", "市场 2 需求。", "demand")),
          line("mr", "边际收益", [{ x: 0, y: 80 }, { x: 40, y: 0 }], COLORS.tax, detail("MR_2=80-2Q_2", "Q_2=35 时 MR=10", "市场 2 边际收益。", "tax")),
          line("mc", "边际成本", [{ x: 0, y: 10 }, { x: 80, y: 10 }], COLORS.supply, detail("MC=10", "两市场共同边际成本", "边际成本。", "supply"))
        ],
        {
          points: [
            point("equilibrium", 35, 45, "Q_2=35，P_2=45", COLORS.forest, detail("80-2Q_2=10", "Q_2=35，P_2=45", "市场 2 最优产量。", "profit"))
          ]
        }
      )
    ]
  };
}

function factorFigure(id: string): ExerciseFigure {
  if (id === "ch08-c-06") {
    return {
      title: "边际产品价值与工资",
      caption: "$VMP_L=4(12-L)$。工资为 20 元时，利润最大化劳动投入为 7。",
      focus: ["factor::point::equilibrium", "factor::line::vmp", "factor::line::wage"],
      panels: [
        linearPanel(
          "factor",
          "厂商劳动需求",
          "劳动 L",
          "货币值",
          [0, 12],
          [0, 50],
          [
            line("vmp", "VMP_L", [{ x: 0, y: 48 }, { x: 12, y: 0 }], COLORS.demand, detail("VMP_L=4(12-L)", "L=7 时 VMP=20", "劳动的边际产品价值。", "demand")),
            line("wage", "工资 W=20", [{ x: 0, y: 20 }, { x: 12, y: 20 }], COLORS.supply, detail("W=20", "单位劳动成本 20 元", "工资线。", "supply"))
          ],
          {
            points: [
              point("equilibrium", 7, 20, "L=7", COLORS.forest, detail("4(12-L)=20", "L=7，Q=59.5", "劳动雇佣量。", "profit"))
            ]
          }
        )
      ]
    };
  }

  return {
    title: "最低工资与失业",
    caption: "均衡工资与就业为 10 元和 50 人；最低工资 12 元时就业 40 人，失业 18 人。",
    focus: ["labour::point::equilibrium", "labour::point::minimum-wage", "labour::area::unemployment"],
    panels: [
      linearPanel(
        "labour",
        "劳动市场",
        "就业量 L",
        "工资 W",
        [0, 70],
        [0, 16],
        [
          line("demand", "劳动需求", [{ x: 0, y: 20 }, { x: 60, y: 8 }], COLORS.demand, detail("L_d=100-5W", "W=10 时 L_d=50", "劳动需求。", "demand")),
          line("supply", "劳动供给", [{ x: 0, y: -2.5 }, { x: 58, y: 12 }], COLORS.supply, detail("L_s=10+4W", "W=10 时 L_s=50", "劳动供给。", "supply")),
          line("minimum", "最低工资 W=12", [{ x: 0, y: 12 }, { x: 70, y: 12 }], COLORS.tax, detail("W=12", "就业由需求决定为 40", "最低工资线。", "tax"), true)
        ],
        {
          points: [
            point("equilibrium", 50, 10, "均衡 50 人", COLORS.forest, detail("L_d=L_s", "W=10，L=50", "市场均衡。", "profit")),
            point("minimum-wage", 40, 12, "就业 40 人", COLORS.tax, detail("L_d(12)=40", "L=40", "最低工资下的实际就业。", "tax"))
          ],
          areas: [
            area(
              "unemployment",
              "失业",
              [
                { x: 40, y: 12 },
                { x: 58, y: 12 }
              ],
              "var(--tax-soft)",
              "18 人",
              "劳动供给量 58 与实际就业量 40 的差额。",
              "U=L_s-L_d",
              detail("U=58-40", "18 人", "超过需求的劳动供给。", "tax"),
              "interval"
            )
          ]
        }
      )
    ]
  };
}

function ppfFigure(id: string): ExerciseFigure {
  if (id === "ch01-c-07") {
    const consumption = (value: number) => 100 - value ** 2 / 4;
    return {
      title: "凹向原点的生产可能性边界",
      caption: "C 从 0 增至 10 时放弃 25 单位 K，再增至 20 时放弃 75 单位 K，机会成本递增。",
      focus: ["ppf::point::c0", "ppf::point::c10", "ppf::point::c20"],
      panels: [
        linearPanel(
          "ppf",
          "消费品与资本品组合",
          "消费品 C",
          "资本品 K",
          [0, 20],
          [0, 100],
          [
            line(
              "ppf",
              "生产可能性边界",
              sample(0, 20, 70, consumption),
              COLORS.forest,
              detail("K=100-\\frac{C^2}{4}", "C=20 时 K=0", "资源约束下的最大资本品产量。", "profit")
            )
          ],
          {
            points: [
              point("c0", 0, 100, "C=0，K=100", COLORS.forest, detail("K=100-0", "100", "全部资源生产资本品。", "profit")),
              point("c10", 10, 75, "C=10，K=75", COLORS.demand, detail("K=100-\\frac{100}{4}", "75", "机会成本为 25 单位 K。", "demand")),
              point("c20", 20, 0, "C=20，K=0", COLORS.supply, detail("K=100-\\frac{400}{4}", "0", "全部资源生产消费品。", "supply"))
            ],
            guides: [
              { id: "c10", kind: "x", value: 10, label: "C=10", dashed: true },
              { id: "c20", kind: "x", value: 20, label: "C=20", dashed: true }
            ]
          }
        )
      ]
    };
  }

  if (id === "ch01-c-08") {
    return {
      title: "线性生产可能性边界",
      caption: "边界为 $2X+Y=100$，截距为 $X=50$、$Y=100$；每增加 1 单位 X 放弃 2 单位 Y。",
      focus: ["ppf::point::x-intercept", "ppf::point::all-y", "ppf::point::x30"],
      panels: [
        linearPanel(
          "ppf",
          "线性生产边界",
          "产品 X",
          "产品 Y",
          [0, 55],
          [0, 105],
          [
            line("ppf", "生产可能性边界", [{ x: 0, y: 100 }, { x: 50, y: 0 }], COLORS.forest, detail("Y=100-2X", "斜率绝对值为 2", "线性边界。", "profit"))
          ],
          {
            points: [
              point("x-intercept", 50, 0, "X=50", COLORS.forest, detail("Y=0 \\Rightarrow X=50", "50 X", "全部生产 X。", "profit")),
              point("all-y", 0, 100, "Y=100", COLORS.demand, detail("X=0 \\Rightarrow Y=100", "100 Y", "全部生产 Y。", "demand")),
              point("x30", 30, 40, "X=30，Y=40", COLORS.supply, detail("Y=100-2\\times30", "40", "给定 X 时的最大 Y。", "supply"))
            ]
          }
        )
      ]
    };
  }

  return {
    title: "生产可能性边界与边际转换率",
    caption: "$X=16$ 时 $Y=6$，边界在该点的切线斜率绝对值为 $2/3$，与给定 MRS 相等。",
    focus: ["ppf::point::current", "ppf::line::ppf", "ppf::point::current"],
    panels: [
      linearPanel(
        "ppf",
        "椭圆型生产边界",
        "产品 X",
        "产品 Y",
        [0, 20],
        [0, 11],
        [
          line("ppf", "生产可能性边界", sample(0, 20, 80, (value) => 0.5 * Math.sqrt(400 - value ** 2)), COLORS.forest, detail("X^2+4Y^2=400", "X=16 时 Y=6", "椭圆型生产可能性边界。", "profit"))
        ],
        {
          points: [
            point("current", 16, 6, "X=16，Y=6", COLORS.forest, detail("MRT=\\frac{X}{4Y}=\\frac23", "MRT=2/3", "与 MRS=2/3 相等。", "profit"))
          ],
          guides: [
            { id: "mrt", kind: "x", value: 16, label: "X=16", dashed: true }
          ]
        }
      )
    ]
  };
}

function equilibriumFigure(id: string): ExerciseFigure {
  if (id === "ch09-c-07") {
    return {
      title: "埃奇沃思盒与契约曲线",
      caption: "在 $U=XY$ 的设定下，契约曲线为 $Y_A=X_A$；点 $(6,6)$ 满足交换的帕累托最优条件。",
      focus: ["edgeworth::point::contract", "edgeworth::line::contract", "edgeworth::point::other"],
      panels: [
        linearPanel(
          "edgeworth",
          "消费者 A 的配置",
          "A 的商品 X 数量",
          "A 的商品 Y 数量",
          [0, 10],
          [0, 10],
          [
            line("contract", "契约曲线", [{ x: 0, y: 0 }, { x: 10, y: 10 }], COLORS.forest, detail("Y_A=X_A", "MRS_A=MRS_B", "交换的帕累托最优轨迹。", "profit"))
          ],
          {
            points: [
              point("contract", 6, 6, "A(6, 6)", COLORS.forest, detail("U_A=36", "B 得到 (4, 4)", "位于契约曲线上。", "profit")),
              point("other", 4, 4, "B(4, 4)", COLORS.demand, detail("U_B=16", "A 得到 (6, 6)", "与 A 的配置互为镜像。", "demand"))
            ]
          }
        )
      ]
    };
  }

  return {
    title: "一般均衡与相对价格",
    caption: "PPF 为 $X+Y=100$，消费者效用为 $XY$；均衡产量为 $X=Y=50$，相对价格为 1。",
    focus: ["ge::point::equilibrium", "ge::line::ppf", "ge::line::indifference"],
    panels: [
      linearPanel(
        "ge",
        "生产与消费同时均衡",
        "产品 X",
        "产品 Y",
        [0, 100],
        [0, 100],
        [
          line("ppf", "生产可能性边界", [{ x: 0, y: 100 }, { x: 100, y: 0 }], COLORS.forest, detail("X+Y=100", "MRT=1", "线性生产边界。", "profit")),
          line("indifference", "无差异曲线 U=2500", sample(25, 100, 60, (value) => 2500 / value), COLORS.demand, detail("XY=2500", "切点 X=Y=50", "代表性消费者偏好。", "demand"))
        ],
        {
          points: [
            point("equilibrium", 50, 50, "均衡 (50, 50)", COLORS.forest, detail("MRS=MRT=1", "X=Y=50", "生产与消费相切。", "profit"))
          ]
        }
      )
    ]
  };
}

function matrixFigure(id: string): ExerciseFigure {
  if (id === "ch10-c-06") {
    return {
      title: "囚徒困境",
      caption: "坦白是双方的占优策略，唯一纳什均衡为（坦白，坦白），各判 5 年。",
      focus: ["matrix::1-0", "matrix::0-1", "matrix::0-0"],
      matrix: {
        rowPlayer: "甲",
        columnPlayer: "乙",
        rowStrategies: ["坦白", "抵赖"],
        columnStrategies: ["坦白", "抵赖"],
        cells: [
          { row: 0, column: 0, rowPayoff: 5, columnPayoff: 5, nash: true },
          { row: 0, column: 1, rowPayoff: 1, columnPayoff: 10 },
          { row: 1, column: 0, rowPayoff: 10, columnPayoff: 1 },
          { row: 1, column: 1, rowPayoff: 2, columnPayoff: 2 }
        ]
      }
    };
  }

  if (id === "ch10-c-07") {
    return {
      title: "占优策略与纳什均衡",
      caption: "“下”是甲的占优策略，“右”是乙的占优策略，均衡支付为 (1, 1)。",
      focus: ["matrix::1-0", "matrix::0-1", "matrix::1-1"],
      matrix: {
        rowPlayer: "甲",
        columnPlayer: "乙",
        rowStrategies: ["上", "下"],
        columnStrategies: ["左", "右"],
        cells: [
          { row: 0, column: 0, rowPayoff: 3, columnPayoff: 3 },
          { row: 0, column: 1, rowPayoff: 0, columnPayoff: 4 },
          { row: 1, column: 0, rowPayoff: 4, columnPayoff: 0 },
          { row: 1, column: 1, rowPayoff: 1, columnPayoff: 1, nash: true }
        ]
      }
    };
  }

  return {
    title: "猜硬币的混合策略",
    caption: "双方各以 1/2 概率选择正面和反面，任何纯策略都会被对手利用。",
    focus: [
      "mixed::point::equilibrium",
      "mixed::line::q",
      "mixed::line::r"
    ],
    panels: [
      linearPanel(
        "mixed",
        "甲选择正面的概率 p",
        "概率 p",
        "乙的期望收益",
        [0, 1],
        [-1, 1],
        [
          line("q", "乙选正面", [{ x: 0, y: 1 }, { x: 1, y: -1 }], COLORS.demand, detail("1-2p", "p=1/2 时为 0", "乙选择正面的期望收益。", "demand")),
          line("r", "乙选反面", [{ x: 0, y: -1 }, { x: 1, y: 1 }], COLORS.supply, detail("2p-1", "p=1/2 时为 0", "乙选择反面的期望收益。", "supply"))
        ],
        {
          points: [
            point("equilibrium", 0.5, 0, "p=1/2", COLORS.forest, detail("1-2p=2p-1", "p=1/2", "乙对两种纯策略无差异。", "profit"))
          ]
        }
      )
    ]
  };
}

function welfareFigure(
  id: string
): ExerciseFigure {
  if (id === "ch11-c-07") {
    return {
      title: "负外部性与庇古税",
      caption: "私人均衡产量 45 高于社会最优产量 36，庇古税应等于 36 单位处的边际外部成本 18。",
      focus: ["externality::point::private", "externality::point::social", "externality::area::dwl"],
      panels: [
        linearPanel(
          "externality",
          "私人成本与社会成本",
          "产量 Q",
          "价格与成本",
          [0, 50],
          [0, 105],
          [
            line("msb", "边际社会收益", [{ x: 0, y: 100 }, { x: 50, y: 50 }], COLORS.demand, detail("MSB=100-Q", "Q=36 时为 64", "需求曲线。", "demand")),
            line("mpc", "边际私人成本", [{ x: 0, y: 10 }, { x: 50, y: 60 }], COLORS.supply, detail("MPC=10+Q", "Q=45 时为 55", "私人成本。", "supply")),
            line("msc", "边际社会成本", [{ x: 0, y: 10 }, { x: 50, y: 85 }], COLORS.tax, detail("MSC=10+1.5Q", "Q=36 时为 64", "社会成本。", "tax"))
          ],
          {
            points: [
              point("private", 45, 55, "私人均衡 45", COLORS.supply, detail("10+Q=100-Q", "Q=45", "市场自发产量。", "supply")),
              point("social", 36, 64, "社会最优 36", COLORS.forest, detail("10+1.5Q=100-Q", "Q=36", "社会最优产量。", "profit"))
            ],
            areas: [
              area(
                "dwl",
                "无谓损失",
                [
                  { x: 36, y: 64 },
                  { x: 45, y: 77.5 },
                  { x: 45, y: 55 }
                ],
                "var(--dwl-soft)",
                "101.25 元",
                "过度生产造成的福利损失（MSC 与 MSB 之间在 Q=36 到 Q=45 的三角形面积）。",
                "DWL=\\frac12(77.5-55)(45-36)",
                detail("DWL=101.25", "101.25 元", "边际社会成本高于边际收益的产量区间。", "dwl")
              )
            ]
          }
        )
      ]
    };
  }

  if (id === "ch11-c-08") {
    return {
      title: "公共物品的萨缪尔森条件",
      caption: "两条边际支付意愿垂直加总为 $30-2Q$，与边际成本 12 相交于 $Q=9$。",
      focus: ["public::point::efficient", "public::line::sum", "public::point::private"],
      panels: [
        linearPanel(
          "public",
          "公共物品有效供给",
          "数量 Q",
          "边际收益与成本",
          [0, 30],
          [0, 32],
          [
            line("a", "消费者 A 的 MRS", [{ x: 0, y: 10 }, { x: 10, y: 0 }], COLORS.demand, detail("MRS_A=10-Q", "Q=9 时为 1", "A 的边际支付意愿。", "demand")),
            line("b", "消费者 B 的 MRS", [{ x: 0, y: 20 }, { x: 20, y: 0 }], COLORS.supply, detail("MRS_B=20-Q", "Q=9 时为 11", "B 的边际支付意愿。", "supply")),
            line("sum", "边际收益之和", [{ x: 0, y: 30 }, { x: 10, y: 10 }, { x: 20, y: 0 }], COLORS.tax, detail("MRS_A+MRS_B=\\max(0,10-Q)+\\max(0,20-Q)", "Q=9 时为 12", "萨缪尔森条件左侧（Q=10 处折点）。", "tax")),
            line("mc", "边际成本", [{ x: 0, y: 12 }, { x: 30, y: 12 }], COLORS.neutral, detail("MC=12", "常数", "公共物品供给成本。"))
          ],
          {
            points: [
              point("efficient", 9, 12, "有效供给 Q=9", COLORS.forest, detail("30-2Q=12", "Q=9", "边际收益之和等于边际成本。", "profit")),
              point("private", 8, 12, "B 私人购买 Q=8", COLORS.supply, detail("20-Q=12", "Q_B=8", "A 免费搭车，供给不足。", "supply"))
            ]
          }
        )
      ]
    };
  }

  return {
    title: "正外部性与补贴",
    caption: "私人接种量 15 低于社会最优 25；单位补贴 10 元可使私人收益与社会收益一致。",
    focus: ["positive::point::private", "positive::point::social", "positive::line::subsidy"],
    panels: [
      linearPanel(
        "positive",
        "疫苗接种",
        "接种量 Q",
        "边际收益与成本",
        [0, 30],
        [0, 32],
        [
          line("mpb", "边际私人收益", [{ x: 0, y: 20 }, { x: 20, y: 0 }], COLORS.demand, detail("MPB=20-Q", "Q=15 时为 5", "私人收益。", "demand")),
          line("msb", "边际社会收益", [{ x: 0, y: 30 }, { x: 30, y: 0 }], COLORS.tax, detail("MPB+MEB=30-Q", "Q=25 时为 5", "外部收益加私人收益。", "tax")),
          line("mc", "边际成本", [{ x: 0, y: 5 }, { x: 30, y: 5 }], COLORS.supply, detail("MC=5", "常数", "接种成本。", "supply")),
          line("subsidy", "补贴 10 元", [{ x: 0, y: 10 }, { x: 30, y: 10 }], COLORS.profit, detail("t=MEB=10", "单位补贴 10 元", "把私人收益提高到社会收益。", "profit"), true)
        ],
        {
          points: [
            point("private", 15, 5, "私人最优 15", COLORS.demand, detail("20-Q=5", "Q=15", "私人接种量。", "demand")),
            point("social", 25, 5, "社会最优 25", COLORS.forest, detail("30-Q=5", "Q=25", "社会最优接种量。", "profit"))
          ]
        }
      )
    ]
  };
}

function costBreakdownFigure(): ExerciseFigure {
  return {
    title: "会计成本与经济成本",
    caption: "显性成本 80 万元，隐性成本 20 万元；会计利润 30 万元，经济利润 10 万元。",
    focus: [
      "costbar::bar::explicit",
      "costbar::bar::implicit",
      "costbar::bar::economic-cost",
      "costbar::bar::economic-profit"
    ],
    bars: [
      { id: "revenue", label: "总收益", value: 110, display: "110 万元", description: "企业年销售额。", formulaTex: "TR=110", tone: "demand" },
      { id: "explicit", label: "显性成本", value: 80, display: "80 万元", description: "材料、工资和折旧。", formulaTex: "30+40+10=80", tone: "supply" },
      { id: "implicit", label: "隐性成本", value: 20, display: "20 万元", description: "自有资本利息与自我雇佣薪金。", formulaTex: "5+15=20", tone: "tax" },
      { id: "economic-cost", label: "经济成本", value: 100, display: "100 万元", description: "显性成本与隐性成本之和。", formulaTex: "80+20=100", tone: "neutral" },
      { id: "accounting-profit", label: "会计利润", value: 30, display: "30 万元", description: "只扣除显性成本。", formulaTex: "110-80=30", tone: "profit" },
      { id: "economic-profit", label: "经济利润", value: 10, display: "10 万元", description: "扣除全部经济成本。", formulaTex: "110-100=10", tone: "dwl" }
    ]
  };
}

function factorSharesFigure(): ExerciseFigure {
  return {
    title: "欧拉定理与要素收入分配",
    caption: "劳动所得 30 元与资本所得 30 元合计 60 元，恰好等于总产出价值。",
    focus: ["share::bar::labour", "share::bar::capital", "share::bar::total"],
    bars: [
      { id: "labour", label: "劳动所得", value: 30, display: "30 元", description: "工资率乘以劳动数量。", formulaTex: "wL=\\frac{10}{3}\\times9=30", tone: "demand" },
      { id: "capital", label: "资本所得", value: 30, display: "30 元", description: "资本租金率乘以资本数量。", formulaTex: "rK=7.5\\times4=30", tone: "supply" },
      { id: "total", label: "总产出价值", value: 60, display: "60 元", description: "产品价格乘以总产量。", formulaTex: "PQ=10\\times6=60", tone: "profit" }
    ]
  };
}

function adverseSelectionFigure(): ExerciseFigure {
  return {
    title: "二手车市场的逆向选择",
    caption: "买方按期望价值出价 14,000 元，好车退出后市场只剩坏车，最终价格降至 8,000 元。",
    focus: ["adverse::bar::expected", "adverse::bar::good", "adverse::bar::bad"],
    bars: [
      { id: "good", label: "好车价值", value: 20000, display: "20,000 元", description: "好车对卖方的保留价值。", formulaTex: "V_H=20000", tone: "profit" },
      { id: "bad", label: "坏车价值", value: 8000, display: "8,000 元", description: "坏车对卖方的保留价值。", formulaTex: "V_L=8000", tone: "loss" },
      { id: "expected", label: "期望价值", value: 14000, display: "14,000 元", description: "买方无法识别车况时的最高出价。", formulaTex: "0.5\\times20000+0.5\\times8000=14000", tone: "demand" },
      { id: "market", label: "最终成交价", value: 8000, display: "8,000 元", description: "好车退出后仅剩坏车。", formulaTex: "P=8000", tone: "tax" }
    ]
  };
}

function genericFallback(): ExerciseFigure {
  return {
    title: "数量与价格关系",
    caption: "图象用于检查题目中数量与价格的对应关系。",
    focus: ["generic::point::equilibrium"],
    panels: [
      linearPanel(
        "generic",
        "基本关系",
        "数量",
        "价格",
        [0, 100],
        [0, 100],
        [
          line("demand", "需求", [{ x: 0, y: 100 }, { x: 100, y: 0 }], COLORS.demand, detail("P=a-bQ", "需求向下倾斜", "一般关系。", "demand")),
          line("supply", "供给", [{ x: 0, y: 0 }, { x: 100, y: 100 }], COLORS.supply, detail("P=c+dQ", "供给向上倾斜", "一般关系。", "supply"))
        ],
        {
          points: [
            point("equilibrium", 50, 50, "均衡", COLORS.forest, detail("D=S", "均衡数量和价格", "交点。", "profit"))
          ]
        }
      )
    ]
  };
}

export function buildExerciseFigure(questionId: string): ExerciseFigure {
  const baseId = questionId.replace(/^ext-/, "");
  switch (baseId) {
    case "ch01-c-06":
      return comparativeFigure(
        "比较优势与专业分工",
        "甲在 X 上的机会成本为 0.5Y，乙在 Y 上的机会成本为 0.5X。",
        { label: "甲", xMax: 12, yMax: 6, color: COLORS.demand },
        { label: "乙", xMax: 4, yMax: 8, color: COLORS.supply },
        ["a::point::x-intercept", "b::point::y-intercept", "a::line::ppf"]
      );
    case "ch01-c-07":
    case "ch01-c-08":
    case "ch09-c-06":
      return ppfFigure(baseId);
    case "ch01-c-09":
      return comparativeFigure(
        "绝对优势与比较优势",
        "中国在布上的机会成本较低，英国在酒上的机会成本较低。",
        { label: "中国", xMax: 12, yMax: 6, color: COLORS.demand },
        { label: "英国", xMax: 8, yMax: 12, color: COLORS.supply },
        ["a::point::x-intercept", "b::point::y-intercept", "a::line::ppf"]
      );
    case "ch02-c-07":
    case "ch02-c-09":
    case "ch02-c-10":
      return marketFigure(
        baseId === "ch02-c-07"
          ? "ch02-c-07"
          : baseId === "ch02-c-09"
            ? "ch02-c-09"
            : "ch02-c-10"
      );
    case "ch02-c-08":
      return {
        title: "需求弹性与总收益",
        caption: "需求函数 $Q=80-4P$ 在 $P=10$ 处达到单位弹性，此时总收益最大为 400。",
        focus: ["revenue::point::unit", "revenue::line::tr", "revenue::point::low"],
        panels: [
          linearPanel(
            "revenue",
            "需求与总收益",
            "数量 Q",
            "总收益 TR",
            [0, 80],
            [0, 450],
            [
              line("tr", "总收益", sample(0, 80, 80, (value) => 20 * value - value * value / 4), COLORS.profit, detail("TR=20Q-\\frac{Q^2}{4}", "Q=40 时 TR=400", "价格与数量乘积。", "profit"))
            ],
            {
              points: [
                point("unit", 40, 400, "单位弹性", COLORS.forest, detail("|E_d|=1", "P=10，Q=40，TR=400", "总收益最大。", "profit")),
                point("low", 60, 300, "P=5，TR=300", COLORS.demand, detail("P=5，Q=60", "TR=300", "低价高量。", "demand")),
                point("high", 20, 300, "P=15，TR=300", COLORS.supply, detail("P=15，Q=20", "TR=300", "高价低量。", "supply"))
              ]
            }
          )
        ]
      };
    case "ch03-c-07":
    case "ch03-c-08":
    case "ch03-c-09":
    case "ch03-c-10":
      return consumerFigure(baseId);
    case "ch04-c-06":
    case "ch04-c-07":
    case "ch04-c-08":
      return productionFigure(baseId);
    case "ch04-c-09":
    case "ch05-c-09":
      return isoquantCostFigure(baseId);
    case "ch05-c-07":
      return costBreakdownFigure();
    case "ch05-c-08":
    case "ch05-c-10":
      return costCurvesFigure(baseId);
    case "ch06-c-06":
    case "ch06-c-07":
    case "ch06-c-08":
      return competitionFigure(baseId);
    case "ch07-c-07":
    case "ch07-c-09":
    case "ch07-c-10":
      return monopolyFigure(baseId);
    case "ch07-c-08":
      return discriminationFigure();
    case "ch08-c-06":
    case "ch08-c-07":
      return factorFigure(baseId);
    case "ch08-c-08":
      return factorSharesFigure();
    case "ch09-c-07":
    case "ch09-c-08":
      return equilibriumFigure(baseId);
    case "ch10-c-06":
    case "ch10-c-07":
    case "ch10-c-08":
      return matrixFigure(baseId);
    case "ch11-c-07":
    case "ch11-c-08":
    case "ch11-c-09":
      return welfareFigure(baseId);
    case "ch11-c-10":
      return adverseSelectionFigure();
    default:
      return genericFallback();
  }
}
