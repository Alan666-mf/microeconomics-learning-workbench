import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import katex from "katex";

const inputPath = process.argv[2];
const outputPath = resolve(
  process.cwd(),
  process.cwd().endsWith("web")
    ? "src/data/generated/exercise-book.json"
    : "web/src/data/generated/exercise-book.json"
);

if (!inputPath) {
  throw new Error("Usage: node scripts/build-exercise-book.mjs <extracted-json>");
}

const raw = JSON.parse(await readFile(resolve(inputPath), "utf8"));

const visualKinds = {
  "ext-ch01-c-06": "comparative-advantage",
  "ext-ch01-c-07": "ppf",
  "ext-ch01-c-08": "ppf",
  "ext-ch01-c-09": "comparative-advantage",
  "ext-ch02-c-07": "market-equilibrium",
  "ext-ch02-c-08": "elasticity-revenue",
  "ext-ch02-c-09": "tax-incidence",
  "ext-ch02-c-10": "surplus",
  "ext-ch03-c-07": "consumer-choice",
  "ext-ch03-c-08": "consumer-choice",
  "ext-ch03-c-09": "consumer-choice",
  "ext-ch03-c-10": "consumer-choice",
  "ext-ch04-c-06": "production",
  "ext-ch04-c-07": "production",
  "ext-ch04-c-08": "production",
  "ext-ch04-c-09": "isoquant-cost",
  "ext-ch05-c-07": "cost-curves",
  "ext-ch05-c-08": "cost-curves",
  "ext-ch05-c-09": "isoquant-cost",
  "ext-ch05-c-10": "cost-curves",
  "ext-ch06-c-06": "perfect-competition",
  "ext-ch06-c-07": "perfect-competition",
  "ext-ch06-c-08": "perfect-competition",
  "ext-ch07-c-07": "monopoly",
  "ext-ch07-c-08": "price-discrimination",
  "ext-ch07-c-09": "cournot",
  "ext-ch07-c-10": "monopoly",
  "ext-ch08-c-06": "factor-market",
  "ext-ch08-c-07": "factor-market",
  "ext-ch08-c-08": "factor-market",
  "ext-ch09-c-06": "ppf",
  "ext-ch09-c-07": "edgeworth",
  "ext-ch09-c-08": "general-equilibrium",
  "ext-ch10-c-06": "payoff-matrix",
  "ext-ch10-c-07": "payoff-matrix",
  "ext-ch10-c-08": "mixed-strategy",
  "ext-ch11-c-07": "externality",
  "ext-ch11-c-08": "public-goods",
  "ext-ch11-c-09": "positive-externality",
  "ext-ch11-c-10": "adverse-selection"
};

const relatedScenes = {
  "comparative-advantage": "ppf",
  ppf: "ppf",
  "market-equilibrium": "market-equilibrium",
  "elasticity-revenue": "elasticity-revenue",
  "tax-incidence": "tax-incidence",
  surplus: "consumer-surplus",
  "consumer-choice": "consumer-choice",
  production: "production-stages",
  "isoquant-cost": "isoquant",
  "cost-curves": "short-run-costs",
  "perfect-competition": "perfect-competition",
  monopoly: "monopoly",
  "price-discrimination": "price-discrimination",
  cournot: "cournot",
  "factor-market": "factor-market",
  edgeworth: "edgeworth-box",
  "general-equilibrium": "ppf",
  "payoff-matrix": "payoff-matrix",
  "mixed-strategy": "mixed-strategy",
  externality: "externality",
  "public-goods": "public-goods",
  "positive-externality": "positive-externality",
  "adverse-selection": ""
};

const conceptTags = {
  "comparative-advantage": ["比较优势", "机会成本", "专业分工"],
  ppf: ["生产可能性边界", "机会成本", "资源配置"],
  "market-equilibrium": ["需求", "供给", "市场均衡"],
  "elasticity-revenue": ["需求价格弹性", "总收益", "单位弹性"],
  "tax-incidence": ["从量税", "税负分担", "无谓损失"],
  surplus: ["消费者剩余", "生产者剩余", "总剩余"],
  "consumer-choice": ["预算约束", "效用最大化", "边际替代率"],
  production: ["总产量", "平均产量", "边际产量"],
  "isoquant-cost": ["等产量线", "等成本线", "要素最优组合"],
  "cost-curves": ["成本函数", "平均成本", "边际成本"],
  "perfect-competition": ["完全竞争", "短期均衡", "长期均衡"],
  monopoly: ["垄断", "边际收益", "无谓损失"],
  "price-discrimination": ["价格歧视", "市场分割", "利润最大化"],
  cournot: ["古诺模型", "反应函数", "纳什均衡"],
  "factor-market": ["边际产品价值", "劳动需求", "工资"],
  edgeworth: ["埃奇沃思盒", "契约曲线", "帕累托最优"],
  "general-equilibrium": ["一般均衡", "边际转换率", "相对价格"],
  "payoff-matrix": ["支付矩阵", "占优策略", "纳什均衡"],
  "mixed-strategy": ["混合策略", "期望收益", "无差异概率"],
  externality: ["负外部性", "庇古税", "社会成本"],
  "public-goods": ["公共物品", "萨缪尔森条件", "搭便车"],
  "positive-externality": ["正外部性", "补贴", "社会收益"],
  "adverse-selection": ["逆向选择", "信息不对称", "二手车市场"]
};

const stepFormulas = {
  "ext-ch01-c-06": [
    "1X=6/12=0.5Y,\\quad 1Y=12/6=2X",
    "1X:0.5Y<2Y,\\quad 1Y:0.5X<2X",
    "\\text{甲专产X}=12,\\quad \\text{乙专产Y}=8"
  ],
  "ext-ch01-c-07": [
    "K(0)=100,\\quad K(10)=100-\\frac{10^2}{4}=75",
    "\\Delta K=100-75=25",
    "K(20)=0,\\quad \\Delta K=75-0=75"
  ],
  "ext-ch01-c-08": [
    "2X+Y=100\\Rightarrow X_{\\max}=50,\\ Y_{\\max}=100",
    "|\\text{PPF斜率}|=2\\Rightarrow \\text{机会成本}=2Y",
    "Y=100-2(30)=40"
  ],
  "ext-ch01-c-09": [
    "\\text{布}:10<15,\\quad \\text{酒}:10<20",
    "1\\text{布}_{\\text{中}}=0.5\\text{酒},\\quad 1\\text{布}_{\\text{英}}=1.5\\text{酒}"
  ],
  "ext-ch02-c-07": [
    "100-2P=20+2P\\Rightarrow P=20,\\ Q=60",
    "P=15:\\ Q_d-Q_s=70-50=20",
    "120-2P=20+2P\\Rightarrow P=25,\\ Q=70"
  ],
  "ext-ch02-c-08": [
    "E_d=-4P/Q",
    "P=10:\\ E_d=-1",
    "TR=P(80-4P)\\Rightarrow P=10,\\ Q=40,\\ TR=400"
  ],
  "ext-ch02-c-09": [
    "100-Q=20+Q\\Rightarrow Q=40,\\ P=60",
    "P_b-P_s=20,\\quad P_b=70,\\ P_s=50,\\ Q_t=30",
    "R=20\\times30=600"
  ],
  "ext-ch02-c-10": [
    "50-Q=10+Q\\Rightarrow Q=20,\\ P=30",
    "CS=\\frac12(50-30)(20)=200",
    "PS=200,\\quad TS=400"
  ],
  "ext-ch03-c-07": [
    "10X+5Y=100",
    "\\frac{MU_X}{P_X}=\\frac{MU_Y}{P_Y}\\Rightarrow Y=2X",
    "X=5,\\quad Y=10,\\quad U=50"
  ],
  "ext-ch03-c-08": [
    "U=X^{0.5}Y^{0.5}",
    "X=\\frac{I}{2P_x}=20,\\quad Y=\\frac{I}{2P_y}=10",
    "U=\\sqrt{200}\\approx14.14"
  ],
  "ext-ch03-c-09": [
    "2X+3Y=90",
    "\\frac{2XY}{X^2}=\\frac23\\Rightarrow Y=\\frac{X}{3}",
    "X=30,\\quad Y=10,\\quad U=9000"
  ],
  "ext-ch03-c-10": [
    "P_x=2:\\ X=30,\\ Y=30",
    "I'=1(30)+2(30)=90\\Rightarrow X_s=45",
    "\\Delta X_s=15,\\quad \\Delta X_i=15,\\quad \\Delta X=30"
  ],
  "ext-ch04-c-06": [
    "AP=10+6L-L^2,\\quad MP=10+12L-3L^2",
    "TP(3)=57,\\quad AP(3)=MP(3)=19",
    "MP=AP\\Rightarrow AP_{\\max}"
  ],
  "ext-ch04-c-07": [
    "Q=\\sqrt4\\sqrt9=6",
    "Q=\\sqrt8\\sqrt{18}=12",
    "\\lambda=2\\Rightarrow\\text{规模报酬不变}"
  ],
  "ext-ch04-c-08": [
    "MP_L=12-L",
    "VMP_L=P\\cdot MP_L=2(12-L)",
    "L=8,\\quad TP=64,\\quad TR=128,\\quad \\pi=64"
  ],
  "ext-ch04-c-09": [
    "MP_L=\\frac13,\\quad MP_K=0.75",
    "MRTS_{LK}=\\frac{MP_L}{MP_K}=\\frac49",
    "\\frac49<\\frac12\\Rightarrow L\\downarrow,\\ K\\uparrow"
  ],
  "ext-ch05-c-07": [
    "TC_{\\text{显性}}=30+40+10=80",
    "TC_{\\text{隐性}}=5+15=20",
    "TC_{\\text{经济}}=80+20=100",
    "\\pi_{\\text{会计}}=30,\\quad \\pi_{\\text{经济}}=10"
  ],
  "ext-ch05-c-08": [
    "STC=0.04Q^3-0.8Q^2+10Q+20",
    "Q=10:\\ ATC=8,\\ AVC=6,\\ MC=6",
    "MC(Q)=AVC(Q)\\Rightarrow Q=10"
  ],
  "ext-ch05-c-09": [
    "\\frac{K}{L}=\\frac{w}{r}=4",
    "Q=2L=20\\Rightarrow L=10",
    "K=40,\\quad C=4(10)+1(40)=80"
  ],
  "ext-ch05-c-10": [
    "LAC=Q^2-20Q+200",
    "LAC'=2Q-20=0\\Rightarrow Q=10",
    "LAC(10)=LMC(10)=100"
  ],
  "ext-ch06-c-06": [
    "MC=Q+5=25",
    "Q=20,\\quad TR=500,\\quad STC=400",
    "\\pi=100,\\quad AVC=15<25"
  ],
  "ext-ch06-c-07": [
    "MC=2Q+4=10\\Rightarrow Q=3",
    "\\pi=30-57=-27",
    "27<36\\Rightarrow\\text{继续营业}"
  ],
  "ext-ch06-c-08": [
    "\\min LAC=20,\\quad Q_f=10",
    "Q_m=1000-10(20)=800",
    "n=\\frac{800}{10}=80"
  ],
  "ext-ch07-c-07": [
    "MR=100-2Q=20\\Rightarrow Q=40",
    "P=60,\\quad \\pi=1500",
    "P=MC\\Rightarrow Q=80,\\ P=20"
  ],
  "ext-ch07-c-08": [
    "MR_1=100-2Q_1=10\\Rightarrow Q_1=45",
    "MR_2=80-2Q_2=10\\Rightarrow Q_2=35",
    "\\pi=3250"
  ],
  "ext-ch07-c-09": [
    "q_1=\\frac{90-q_2}{2},\\quad q_2=\\frac{90-q_1}{2}",
    "q_1=q_2=30,\\quad Q=60,\\quad P=40",
    "\\pi_i=(40-10)(30)=900"
  ],
  "ext-ch07-c-10": [
    "L=-\\frac1{E_d}=\\frac13",
    "\\frac{P-20}{P}=\\frac13\\Rightarrow P=30",
    "\\frac{P-MC}{MC}=50\\%"
  ],
  "ext-ch08-c-06": [
    "MP_L=12-L",
    "VMP_L=4(12-L)=20",
    "L=7,\\quad Q=59.5,\\quad \\pi=98"
  ],
  "ext-ch08-c-07": [
    "100-5W=10+4W\\Rightarrow W=10",
    "W=12:\\ L_d=40,\\ L_s=58",
    "U=58-40=18"
  ],
  "ext-ch08-c-08": [
    "MP_L=\\frac13,\\quad MP_K=0.75",
    "w=\\frac{10}{3},\\quad r=7.5",
    "wL+rK=30+30=60"
  ],
  "ext-ch09-c-06": [
    "X=16\\Rightarrow Y=6",
    "\\frac{dY}{dX}=-\\frac{X}{4Y}=-\\frac23",
    "MRT=MRS=\\frac23"
  ],
  "ext-ch09-c-07": [
    "\\frac{Y_A}{X_A}=\\frac{10-Y_A}{10-X_A}",
    "Y_A=X_A",
    "X_A=Y_A=6\\Rightarrow U_A=36,\\ U_B=16"
  ],
  "ext-ch09-c-08": [
    "X+Y=100",
    "MRS=\\frac{Y}{X}=MRT=1\\Rightarrow X=Y",
    "X=Y=50,\\quad \\frac{P_x}{P_y}=1"
  ],
  "ext-ch10-c-06": [
    "u_1(T,T)=5<u_1(L,T)=10",
    "u_1(T,L)=1<u_1(L,L)=2",
    "(T,T)\\text{ 是纳什均衡}"
  ],
  "ext-ch10-c-07": [
    "\\text{甲}:4>3,\\quad1>0",
    "\\text{乙}:4>3,\\quad1>0",
    "(\\text{下},\\text{右})\\Rightarrow(1,1)"
  ],
  "ext-ch10-c-08": [
    "E_U(\\text{正})=1-2p",
    "E_U(\\text{反})=2p-1",
    "1-2p=2p-1\\Rightarrow p=\\frac12"
  ],
  "ext-ch11-c-07": [
    "10+Q=100-Q\\Rightarrow Q=45",
    "10+1.5Q=100-Q\\Rightarrow Q=36",
    "t=MEC(36)=18"
  ],
  "ext-ch11-c-08": [
    "MRS_A+MRS_B=30-2Q",
    "30-2Q=12\\Rightarrow Q=9",
    "20-Q=12\\Rightarrow Q_{\\text{私人}}=8"
  ],
  "ext-ch11-c-09": [
    "20-Q=5\\Rightarrow Q_p=15",
    "30-Q=5\\Rightarrow Q_s=25",
    "s=MEB=10"
  ],
  "ext-ch11-c-10": [
    "E[V]=0.5(20000)+0.5(8000)=14000",
    "14000<20000\\Rightarrow\\text{好车退出}",
    "P\\to8000"
  ]
};

const exactReplacements = [
  ["Qd=Qs", "$Q_d=Q_s$"],
  ["Qᵈ=Qˢ", "$Q^d=Q^s$"],
  ["Ed=0", "$E_d=0$"],
  ["Ed→∞", "$E_d\\to\\infty$"],
  [
    "MRS₁₂ = −ΔX₂/ΔX₁",
    "$MRS_{12}=-\\frac{\\Delta X_2}{\\Delta X_1}$"
  ],
  [
    "MU₁/P₁ = MU₂/P₂ = … = λ",
    "$\\frac{MU_1}{P_1}=\\frac{MU_2}{P_2}=\\cdots=\\lambda$"
  ],
  ["MP=ΔTP/ΔL", "$MP=\\frac{\\Delta TP}{\\Delta L}$"],
  ["AFC=TFC/Q", "$AFC=\\frac{TFC}{Q}$"],
  ["(a−c)/(2b)", "$\\frac{a-c}{2b}$"],
  ["(a−c)/(3b)", "$\\frac{a-c}{3b}$"],
  ["2(a−c)/(3b)", "$\\frac{2(a-c)}{3b}$"],
  ["VMP=P\u00b7MP", "$VMP=P\\times MP$"],
  ["VMP=w", "$VMP=w$"],
  ["基尼系数=A/(A+B)", "$\\text{基尼系数}=\\frac{A}{A+B}$"],
  ["MRSᴬ₁₂=MRSᴮ₁₂", "$MRS^A_{12}=MRS^B_{12}$"],
  ["MPC=MR", "$MPC=MR$"],
  ["MSC=MSB", "$MSC=MSB$"],
  ["ΣMB=MC", "$\\sum MB=MC$"],
  ["MR′ < MC′", "$MR'<MC'$"],
  ["PPF 斜率 = −2", "PPF 斜率 $=-2$"],
  ["价格加成率 (P − MC)/MC", "价格加成率 $\\frac{P-MC}{MC}$"],
  [
    "选正面 = −p + (1−p) = 1 − 2p",
    "选正面 $=-p+(1-p)=1-2p$"
  ],
  [
    "选反面 = p − (1−p) = 2p − 1",
    "选反面 $=p-(1-p)=2p-1$"
  ]
];

const stepResultOverrides = {
  "ext-ch10-c-08": [
    "$(1,-1)$ 等支付组合",
    "$p=\\frac12$",
    "$E(U)=0$"
  ]
};

const subscripts = {
  "₀": "0",
  "₁": "1",
  "₂": "2",
  "₃": "3",
  "₄": "4",
  "₅": "5",
  "₆": "6",
  "₇": "7",
  "₈": "8",
  "₉": "9"
};

const superscripts = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9"
};

function convertFormula(value) {
  let tex = value
    .replace(/[₀-₉]+/g, (match) => {
      const digits = Array.from(match, (item) => subscripts[item] ?? "").join("");
      return `_{${digits}}`;
    })
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (match) => {
      const digits = Array.from(match, (item) => superscripts[item] ?? "").join("");
      return `^{${digits}}`;
    })
    .replace(/√\s*(\([^)]*\)|[A-Za-z0-9.]+)/g, (_match, inner) => {
      const body =
        inner.startsWith("(") && inner.endsWith(")")
          ? inner.slice(1, -1)
          : inner;
      return `\\sqrt{${body}}`;
    })
    .replace(/ᵈ/g, "^{d}")
    .replace(/ˢ/g, "^{s}")
    .replace(/ᴬ/g, "^{A}")
    .replace(/ᴮ/g, "^{B}")
    .replace(/′/g, "'")
    .replace(/[−–]/g, "-")
    .replace(/×/g, "\\times ")
    .replace(/÷/g, "\\div ")
    .replace(/\u00b7/g, "\\cdot ")
    .replace(/≤/g, "\\le ")
    .replace(/≥/g, "\\ge ")
    .replace(/≠/g, "\\ne ")
    .replace(/≈/g, "\\approx ")
    .replace(/∞/g, "\\infty ")
    .replace(/→/g, "\\to ")
    .replace(/½/g, "\\frac12 ")
    .replace(/¼/g, "\\frac14 ")
    .replace(/¾/g, "\\frac34 ")
    .replace(/Δ/g, "\\Delta ")
    .replace(/λ/g, "\\lambda ")
    .replace(/π/g, "\\pi ")
    .replace(/μ/g, "\\mu ")
    .replace(/δ/g, "\\delta ")
    .replace(/α/g, "\\alpha ")
    .replace(/β/g, "\\beta ")
    .replace(/γ/g, "\\gamma ")
    .replace(/ε/g, "\\varepsilon ")
    .replace(/Σ/g, "\\sum ")
    .replace(/_([A-Za-z]{2,})(?![A-Za-z{])/g, "_{$1}")
    .replace(/\^([A-Za-z]{2,})(?![A-Za-z{])/g, "^{$1}")
    .replace(/([A-Za-z])\*/g, "$1^*");
  tex = tex.replace(
    /[\u3400-\u9fff（）【】，。；：、“”‘’]+/g,
    (match) => `\\text{${match.replace(/([{}%#$&_])/g, "\\$1")}}`
  );
  return tex.trim();
}

function validFormula(tex) {
  if (!tex) {
    return false;
  }
  try {
    katex.renderToString(tex, {
      throwOnError: true,
      displayMode: false,
      strict: "ignore"
    });
    return true;
  } catch {
    return false;
  }
}

function displayFormula(tex) {
  const parts = tex
    .split("\\quad")
    .map((part) => part.trim().replace(/,$/, ""))
    .filter(Boolean);
  if (parts.length < 2) {
    return tex;
  }
  return `\\begin{aligned}${parts.join("\\\\")}\\end{aligned}`;
}

function richify(text) {
  let result = typeof text === "string" ? text : "";
  for (const [plain, formula] of exactReplacements) {
    result = result.split(plain).join(formula);
  }
  const parts = result.split(/(\$[^$]+\$)/g);
  const output = parts
    .map((part) => {
      if (part.startsWith("$") && part.endsWith("$")) {
        return part;
      }
      const withGroups = part.replace(
        /（[^（）]+）=\([^()]+\)/g,
        (match) => {
          const tex = convertFormula(match.trim());
          return validFormula(tex) ? `$${tex}$` : match;
        }
      );
      const withFormula = withGroups.replace(
        /(?:[0-9A-Za-zΔ√½¼¾][0-9A-Za-zΔ_.'ᵈˢᴬᴮ₀-₉⁰-⁹²³√\[\]()]*)(?:\s*(?:[+\-−×÷/\u00b7]\s*[0-9A-Za-zΔ_.'ᵈˢᴬᴮ₀-₉⁰-⁹²³√\[\]()]+|\^\s*[0-9A-Za-z().]+))*\s*(?:=|≤|≥|<|>|≈)\s*[0-9A-Za-zΔ_.'+\-−×÷/\u00b7^√∞πλ≈≤≥¹²³⁴⁵⁶⁷⁸⁹⁰₀-₉ᵈˢᴬᴮ½¼¾%=|\[\]()|\s]+/g,
        (match) => {
          const tex = convertFormula(match.trim());
          return validFormula(tex) ? `$${tex}$` : match;
        }
      );
      return withFormula
        .split(/(\$[^$]+\$)/g)
        .map((part) => {
          if (part.startsWith("$") && part.endsWith("$")) {
            return part;
          }
          return part.replace(
            /\b[A-Za-z]{1,5}_[A-Za-z0-9]{1,4}\b/g,
            (match) => `$${convertFormula(match)}$`
          );
        })
        .join("");
    })
    .join("");
  return output
    .replace(/\u2014/g, "-")
    .replace(/\u00b7/g, "、")
    .replace(/[\u300c\u300d]/g, "");
}

function stepLabel(index, paragraph) {
  const match = paragraph.match(/^[（(](\d+)[）)]/);
  return match ? `第 ${match[1]} 问` : `第 ${index + 1} 步`;
}

function resultClause(paragraph) {
  const normalized = paragraph.replace(/^解：/, "").trim();
  const clauses = normalized.split(/[，。；]/).filter(Boolean);
  return richify(clauses.at(-1)?.trim() ?? normalized);
}

const chapters = raw.map((chapter) => {
  const chapterId = `ch${String(chapter.number).padStart(2, "0")}`;
  return {
    chapterId,
    number: chapter.number,
    title: chapter.title,
    questions: chapter.questions.map((question) => {
      const type = question.type === "calc" ? "calculation" : "judge";
      const visualKind =
        type === "calculation"
          ? visualKinds[question.id] ?? "market-equilibrium"
          : question.id.includes("ppf")
            ? "ppf"
            : "";
      const formulas = stepFormulas[question.id] ?? [];
      const paragraphs =
        question.solutionParagraphs?.length
          ? question.solutionParagraphs
          : [question.solutionText].filter(Boolean);
      const solutionParagraphs = paragraphs.filter(
        (paragraph) =>
          !paragraph.startsWith("附录") &&
          !paragraph.startsWith("用法") &&
          !paragraph.startsWith("表 ")
      );
      const solutionSteps =
        type === "calculation"
          ? solutionParagraphs.map((paragraph, index) => ({
              label: stepLabel(index, paragraph),
              text: richify(paragraph.replace(/^解：/, "").trim()),
              formulaTex: displayFormula(formulas[index] ?? ""),
              resultText:
                stepResultOverrides[question.id]?.[index] ??
                resultClause(paragraph)
            }))
          : [];
      const calculationAnswer = solutionParagraphs
        .map((paragraph) => paragraph.replace(/^解：/, "").trim())
        .join("\n");
      return {
        id: question.id,
        chapterId,
        number: question.number,
        type,
        stem: richify(question.stem),
        options:
          type === "judge"
            ? [
                { key: "true", text: "正确" },
                { key: "false", text: "错误" }
              ]
            : [],
        answer: type === "judge" ? question.answer : null,
        answerText:
          type === "judge"
            ? question.answerText
            : richify(calculationAnswer),
        explanation: richify(
          (question.explanation ?? question.solutionText ?? "")
            .split("附录")[0]
            .trim()
        ),
        solutionSteps,
        conceptTags:
          type === "calculation"
            ? conceptTags[visualKind] ?? ["计算题"]
            : [chapter.title, "概念辨析", "判断题"],
        visualKind,
        relatedSceneId: relatedScenes[visualKind] ?? "",
        difficulty: type === "calculation" ? "提高" : "基础"
      };
    })
  };
});

const invalidFormulas = [];
for (const chapter of chapters) {
  for (const question of chapter.questions) {
    for (const step of question.solutionSteps) {
      if (step.formulaTex && !validFormula(step.formulaTex)) {
        invalidFormulas.push(`${question.id}: ${step.formulaTex}`);
      }
    }
  }
}
if (invalidFormulas.length) {
  throw new Error(`Invalid formulas:\n${invalidFormulas.join("\n")}`);
}

await writeFile(
  outputPath,
  `${JSON.stringify(
    {
      source: "微观经济学习题集 判断60+计算大题40",
      chapters
    },
    null,
    2
  )}\n`,
  "utf8"
);

const questions = chapters.flatMap((chapter) => chapter.questions);
console.log(
  `Wrote ${questions.length} questions (${questions.filter((item) => item.type === "judge").length} judge, ${questions.filter((item) => item.type === "calculation").length} calculation) to ${outputPath}`
);
