# 微观经济学学习工作台

[![Web](https://img.shields.io/badge/Web-Vue%203%20%2B%20TypeScript-0f5c42)](https://microecon.cc.cd/)
[![API](https://img.shields.io/badge/API-NestJS%2011-d82f20)](https://microecon.cc.cd/)
[![Database](https://img.shields.io/badge/Data-PostgreSQL%2016%20%2B%20Redis%207-336791)](https://microecon.cc.cd/)
[![CI](https://github.com/Alan666-mf/microeconomics-learning-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/Alan666-mf/microeconomics-learning-workbench/actions/workflows/ci.yml)
[![Status](https://img.shields.io/badge/Status-Online-2f7d5c)](https://microecon.cc.cd/status)

面向高校微观经济学课程和班级教学的交互式学习平台。项目围绕“读懂图形”“解释公式”“完成练习”“回看错题”设计，把教材章节、术语、交互图表、课程视频、题库、AI 助教和教师管理放在同一套账号与学习数据体系中。

系统不是静态讲义或普通刷题站。图表中的曲线、关键点和面积可以直接点击，参数调整会同步改变价格、数量、剩余和福利结果，公式会代入当前变量，练习解析也可以回到对应图形。

| 入口 | 地址 |
| :--- | :--- |
| 正式站点 | <https://microecon.cc.cd/> |
| 站点状态 | <https://microecon.cc.cd/status> |
| API 健康检查 | <https://microecon.cc.cd/api/health> |
| IP 入口 | <https://115.29.188.27/> |
| 仓库 | 私有仓库 `Alan666-mf/microeconomics-learning-workbench` |
| 当前文档基线 | 2026-11-20 |

## 内容规模

| 数据对象 | 当前规模 |
| :--- | ---: |
| 教材章节 | 11 章 |
| 章节知识点 | 54 个 |
| 核心编号公式 | 60 条 |
| 术语库 | 142 个术语 |
| 交互图表 | 32 个 |
| 独立旗舰场景 | 4 个 |
| 通用交互场景 | 28 个 |
| 题库总量 | 279 道 |
| 自动评分题 | 159 道 |
| 自评与计算题 | 120 道 |
| 课程视频 | 36 节 |
| 视频知识节点 | 194 个 |
| 视频字幕片段 | 2984 段 |

题目构成为：

- 基础内容题库 179 道：名词解释 36、单项选择 55、判断 44、简答 22、计算 22。
- 扩展习题集 100 道：判断 60、计算 40。
- 每题可关联章节、知识点、图表和误区。
- 计算题提供分步公式、结果和可交互图形。

## 目录

1. [产品定位](#产品定位)
2. [功能总览](#功能总览)
3. [交互图表体系](#交互图表体系)
4. [系统架构](#系统架构)
5. [课程视频数据管线](#课程视频数据管线)
6. [路由结构](#路由结构)
7. [后端 API](#后端-api)
8. [数据库设计](#数据库设计)
9. [项目目录](#项目目录)
10. [本地开发](#本地开发)
11. [环境变量](#环境变量)
12. [测试体系](#测试体系)
13. [CI 与发布](#ci-与发布)
14. [服务器部署](#服务器部署)
15. [安全与数据边界](#安全与数据边界)
16. [内容维护](#内容维护)
17. [运维手册](#运维手册)
18. [已知边界](#已知边界)
19. [文档索引](#文档索引)

## 产品定位

微观经济学的难点通常集中在三处：

1. 曲线和变量之间的关系抽象。
2. 公式中的符号与图形面积无法一一对应。
3. 做错题后不知道应回到哪个知识点或哪张图。

本项目的学习闭环是：

```text
章节阅读 -> 术语联动 -> 图表操作 -> 公式代入 -> 分步演示
         -> 章节练习 -> 错题回看 -> 回到对应图表和知识点
```

设计目标：

- 用可操作图形解释经济学机制，而不是只展示静态插图。
- 保持经济学定义、方向和比较静态结论准确。
- 让函数、变量、图形对象和数值结果能够互相对应。
- 让练习解析具备可执行的步骤，而不是只给出答案。
- 让匿名学习可用，登录后可以同步学习记录。
- 让教师能够查看学习情况、维护题库和发布公告。

## 功能总览

### 总览

总览页回答三个问题：

- 当前掌握了什么。
- 下一步学什么。
- 最近练习结果如何。

页面包含：

- 真实知识点掌握进度。
- 已完成章节、已掌握图表、已掌握术语和答题正确率。
- 可缩放的章节知识图谱。
- 章节掌握状态和继续学习入口。
- 最近练习、错题和收藏汇总。
- 登录后的公告。
- 全局搜索和最近学习入口。

### 整书学习

整书学习按照教材结构组织内容：

- 11 章完整目录。
- 54 个章节知识点。
- 每章主线、核心论点和知识点说明。
- 术语在正文中以下划线标识，可打开术语预览。
- 知识点关联的不可调参示意图形。
- 章节内“标记已掌握”与总览知识图谱联动。
- 章节底部提供对应练习入口。

### 术语库

术语库收录 142 个微观经济学核心术语：

- 按章节、关键词和分类检索。
- 中英文名称、定义、强调点、别名和相关公式。
- 术语详情按照概览、分析框架、应用、公式、易错边界、自测等结构展开。
- 术语可以关联图表和章节。
- 章节正文、视频节点和练习解析中的术语可以弹出快速预览。
- 从预览可以进入完整术语详情。

### 交互图表

系统包含 32 个交互图表：

- 4 个旗舰场景采用独立 Vue 页面和专用交互。
- 28 个通用场景复用统一图表对象协议和交互引擎。
- 桌面端支持图表与参数同屏。
- 图表中的曲线、关键点和面积可点击。
- 图内检查器展示经济含义、变量、公式、代入过程和结果。
- 支持分步演示、对比曲线、标签开关、SVG 和 PNG 导出。
- 支持复制图表链接、保存图表记录和向 AI 提问。
- 图表参数与 URL 查询参数同步，可直接分享当前状态。

四个旗舰场景：

| 场景 | 核心模型 |
| :--- | :--- |
| 税收归宿 | 从量税、税楔、消费者和生产者归宿、税收收入、无谓损失 |
| 垄断与无谓损失 | 线性需求、MR、MC、垄断产量、竞争产量、DWL、勒纳指数 |
| 消费者均衡 | 预算约束、Cobb-Douglas 效用、相切条件、最优需求 |
| 弹性与总收益 | 线性需求、点弹性、总收益、边际收益、单位弹性 |

主要通用场景包括：

- 生产可能性边界、供求均衡、价格管制、蛛网模型。
- 收入效应与替代效应、价格消费曲线、边际效用、消费者剩余、吉芬商品。
- 生产三阶段、等产量线、规模报酬、短期成本、长期成本。
- 完全竞争、短期供给、长期进入退出、垄断竞争、价格歧视、古诺模型。
- 要素市场、洛伦兹曲线与基尼系数、埃奇沃思盒、支付矩阵、混合策略。
- 外部性、公共物品、正外部性。

### 练习与题库

练习体系包括：

- 章节练习。
- 章节测试。
- 错题重练。
- 收藏练习。
- 题目浏览。
- 计算题分步解析。
- 结果页和答题卡。

功能细节：

- 单选和判断自动评分。
- 名词解释、简答和计算题支持答案展开与自评。
- 计算题按步骤展示公式、中间结果和经济含义。
- 必要的题目会显示专用交互图形。
- 题目可以关联术语、知识点、图表和误区。
- 练习统计和答题记录在登录后同步到账号。
- 收藏、错题和部分界面偏好在浏览器本地保留。

### 课程视频

课程视频已全量接入 36 节：

- 覆盖第 1 章至第 9 章。
- 每节视频包含时间轴、字幕和知识节点。
- 节点可以在视频进度条和侧边列表之间跳转。
- 节点包含摘要、要点、证据引文、关键词和关联内容。
- 节点可关联术语、图表、题目和公式。
- 支持断点续看和节点完成状态。
- 支持在线播放和下载。
- 支持针对视频节点向 AI 提问。
- 登录后视频进度同步到 `video_progress` 表。

### AI 助教

AI 助教通过 DeepSeek 官方 API 提供：

- 课程内容问答。
- 图表和术语上下文问答。
- 视频节点问答。
- SSE 流式输出。
- 多会话历史。
- 每日请求和 Token 配额。
- 全站每日请求上限。
- 学习方向总结和薄弱点总结。

AI 上下文会合并当前章节、图表参数、术语、视频节点和字幕片段。系统只向上游发送回答所需的上下文，不在仓库中保存 API 密钥。

### 账号与学习档案

账号系统支持：

- 注册、登录、刷新会话、退出登录。
- 算术验证码。
- Argon2id 密码哈希。
- 恢复码重置密码。
- 修改密码。
- 导出账号学习数据。
- 删除账号和学习数据。
- 登录限流和接口限流。
- CSRF 校验和 Origin 校验。
- 审计日志。

学习档案展示：

- 章节、图表和术语掌握情况。
- 最近练习与正确率。
- 薄弱点。
- 学习活动。
- 图表记录。
- 视频观看进度。

### 教师工作台

教师工作台复用 `admin` 角色，包含：

- 教学总览。
- 学生列表。
- 学生详情。
- 登录与审计日志。
- 学习分析。
- 题库管理。
- 内容反馈处理。
- 公告管理。

教师操作会写入 `audit_log`，包括账号角色、账号状态、题目、反馈和公告的变更。普通学生访问教师端会进入 404，未登录用户会跳转到登录页。

### 站点状态

独立页面 `/status` 提供公开只读运行信息：

- 运行状态与 API 健康。
- 运行时长。
- CPU、内存和磁盘。
- 网络实时吞吐与历史采样。
- Nginx、API、PostgreSQL、Redis、课程视频和 AI 服务状态。
- 学生、题目、练习记录和视频记录数量。
- 域名证书和 IP 证书剩余时间。
- 当前部署提交、发布日期和网络接口。
- 可展开的完整项目架构树。

状态接口不返回密码、Token、数据库连接串、AI 密钥或用户隐私数据。

### 全局搜索与导航

- `Ctrl K` 打开全局搜索。
- 支持搜索图表、章节、术语、视频、题库和设置页面。
- 侧边栏支持桌面展开和收起。
- 移动端使用顶部导航和抽屉。
- 页面路由滚动恢复和锚点定位统一处理。

## 交互图表体系

### 图表对象协议

通用场景共享 `chartObjects` 协议。每个可交互对象包含：

- 稳定 ID。
- 类型：曲线、关键点、面积或注释。
- 图形几何。
- 名称和经济含义。
- 公式和变量说明。
- 当前参数代入结果。
- 可选的关联术语、题目和 AI 提示。

### 图表交互

- 点击曲线、关键点或面积打开图内检查器。
- 检查器不引导页面跳转，不改变滚动位置。
- 面积检查器展示边界、单位、公式、当前值和福利含义。
- 曲线检查器展示函数、参数和变量。
- 关键点检查器展示市场含义和当前数值。
- 分步演示在图表区域内显示，不需要滚动到页面底部。
- 参数滑块和数字输入保持双向同步。
- 外部参数变化时，曲线、交点、面积和公式结果同步变化。
- 图表标签和面积文字可以统一显示或隐藏。
- 对比曲线可以显示基准状态。
- 导出支持 SVG 和 PNG。

### 公式系统

- 静态公式统一注册在 `web/src/content/formulas.ts`。
- 曲线公式在 `web/src/content/seriesFormulas.ts`。
- 通用图表公式在 `web/src/content/libraryFormulas.ts`。
- 所有公式通过 KaTeX 渲染。
- 公式渲染失败会显示错误状态，测试会使构建失败。
- 单元测试覆盖核心模型在默认参数和边界参数下的代入式。

### 经济学模型验证

旗舰场景的闭式解、方向和性质在 `web/src/engine/` 中实现，并由 Vitest 验证。

代表性质：

- 线性需求下 MR 斜率绝对值为需求曲线两倍。
- 单位弹性点与总收益最大点重合，此时 MR 为 0。
- 从量税归宿由供需斜率共同决定，法定纳税人不能决定经济归宿。
- 垄断产量低于竞争产量，价格高于边际成本，DWL 为未实现交易的净损失。
- Cobb-Douglas 消费者均衡满足预算约束和相切条件。

## 系统架构

```mermaid
graph TD
    Browser["浏览器与移动端"] -->|HTTPS| Nginx["Nginx 1.24"]
    Nginx -->|静态资源| Web["Vue 3 单页应用"]
    Nginx -->|API 请求| API["NestJS 11 API"]
    Nginx -->|视频 Range 请求| Media["36 节课程视频"]
    API --> PostgreSQL["PostgreSQL 16"]
    API --> Redis["Redis 7"]
    API --> DeepSeek["DeepSeek API"]
    GitHub["GitHub Actions"] --> Repo["私有 main 分支"]
    Repo --> Deploy["systemd 同步与部署"]
    Deploy --> Nginx
    Deploy --> API
```

### 前端

| 项目 | 技术 |
| :--- | :--- |
| 框架 | Vue 3.5 |
| 语言 | TypeScript 6 |
| 路由 | Vue Router 4 |
| 状态 | Pinia 4 |
| 构建 | Vite 6 |
| 图形 | 原生 SVG、D3 scale、D3 shape |
| 公式 | KaTeX |
| 测试 | Vitest、Playwright Core |
| 样式 | 原生 CSS、设计令牌、响应式布局 |

### 后端

| 项目 | 技术 |
| :--- | :--- |
| 框架 | NestJS 11 |
| 运行时 | Node.js 24 |
| 数据库 | PostgreSQL 16 |
| 缓存与限流 | Redis 7 |
| 密码 | Argon2id |
| 会话 | 短期 Access Cookie、轮换 Refresh Cookie、CSRF Token |
| 参数校验 | Zod |
| AI | DeepSeek 官方 API、SSE |
| 文件解析 | DOCX 和 PDF 文本提取 |

### 部署

| 项目 | 当前实现 |
| :--- | :--- |
| 操作系统 | Ubuntu 24.04 |
| 入口 | Nginx 1.24 |
| API 进程 | `microeconomics-api.service` |
| 自动同步 | `microeconomics-workbench-sync.timer` |
| 数据库备份 | `microeconomics-backup.timer` |
| 健康检查 | `microeconomics-healthcheck.timer` |
| 正式域名 | `microecon.cc.cd` |
| 证书 | Let's Encrypt |
| 视频目录 | `/srv/microeconomics-media/videos` |
| 应用目录 | `/opt/microeconomics-learning-workbench` |

## 课程视频数据管线

视频数据位于：

```text
web/src/data/generated/videos/
web/src/data/generated/video-catalog.json
```

单个视频 JSON 包含：

- `schemaVersion`
- `part`
- `totalParts`
- `video`
- `segments`
- `nodes`
- `quality`
- `nextAction`
- `nextVideoId`

知识节点包含：

- 起止时间。
- 标题、摘要和要点。
- 证据引文。
- 关键词。
- 术语、图表、题目和公式提示。
- AI 问答建议。
- 来源字幕片段 ID。

新增视频流程：

```powershell
# 1. 将处理完成的视频 JSON 放入 generated/videos

# 2. 更新目录
cd .\web
npm run videos:catalog

# 3. 校验全部节点和引用
npm test

# 4. 检查公网媒体文件
$env:BASE_URL = "https://microecon.cc.cd"
npm run test:public-videos
Remove-Item Env:BASE_URL
```

媒体文件不进入 Git。当前 36 个 MP4 位于服务器：

```text
/srv/microeconomics-media/videos/micro-chXX-YY.mp4
```

前端默认通过 `/media/videos/` 读取。若媒体由独立域名提供，可设置：

```powershell
$env:VITE_VIDEO_MEDIA_BASE = "https://media.example.com/videos/"
```

## 路由结构

### 学习页面

| 路径 | 页面 |
| :--- | :--- |
| `/` | 总览 |
| `/book` | 整书学习 |
| `/book/:chapterId` | 章节学习 |
| `/book/:chapterId/videos/:videoId` | 课程视频 |
| `/glossary` | 术语库 |
| `/glossary/:termId` | 术语详情 |
| `/lab` | 图表 |
| `/lab/:sceneId` | 图表工作区 |
| `/search` | 知识检索 |

### 练习

| 路径 | 页面 |
| :--- | :--- |
| `/practice` | 练习（含分章练习、自选组卷、错题与收藏入口） |
| `/bank` | 重定向至 `/practice` |
| `/practice/mistakes` | 错题重练 |
| `/practice/starred` | 收藏练习 |
| `/practice/custom` | 自选组卷 |
| `/bank/:chapter/questions` | 章节题目 |
| `/bank/:chapter/practice` | 章节练习 |
| `/bank/:chapter/exam` | 章节测试 |
| `/ask` | AI 助教 |

### 账号与辅助页面

| 路径 | 页面 |
| :--- | :--- |
| `/me` | 学习档案 |
| `/login` | 账号登录 |
| `/register` | 创建学习档案 |
| `/account` | 账号中心 |
| `/settings` | 设置 |
| `/sources` | 内容来源 |
| `/reference` | 概念与公式 |
| `/terms` | 用户协议 |
| `/privacy` | 隐私说明 |
| `/status` | 站点状态 |
| `/404` | 页面不存在 |

### 教师端

| 路径 | 页面 |
| :--- | :--- |
| `/admin/dashboard` | 教学总览 |
| `/admin/students` | 学生列表 |
| `/admin/students/:userId` | 学生详情 |
| `/admin/logs` | 日志 |
| `/admin/learning` | 学习分析 |
| `/admin/content` | 题库管理 |
| `/admin/reports` | 内容反馈 |
| `/admin/announcements` | 公告 |

## 后端 API

API 统一前缀为 `/api`。

### 健康与状态

| 方法与路径 | 鉴权 | 功能 |
| :--- | :--- | :--- |
| `GET /api/health` | 公开 | API、数据库、Redis 和 AI 健康 |
| `GET /api/status` | 公开 | 状态页运行指标 |

### 认证与会话

| 方法与路径 | 鉴权 | 功能 |
| :--- | :--- | :--- |
| `GET /api/auth/csrf` | 公开 | 获取 CSRF Token |
| `GET /api/auth/captcha` | 公开 | 获取算术验证码 |
| `GET /api/auth/session` | 可选 | 恢复当前会话 |
| `POST /api/auth/register` | 公开 | 注册账号 |
| `POST /api/auth/login` | 公开 | 登录 |
| `POST /api/auth/refresh` | Refresh Cookie | 轮换会话 |
| `POST /api/auth/logout` | 可选 | 退出并撤销 Refresh Token |
| `POST /api/auth/recover-password` | 公开 | 使用恢复码重置密码 |
| `POST /api/auth/change-password` | 登录 | 修改密码 |

### 学习档案与进度

| 方法与路径 | 鉴权 | 功能 |
| :--- | :--- | :--- |
| `GET /api/me` | 登录 | 当前用户 |
| `PATCH /api/me` | 登录 | 更新姓名、班级和偏好 |
| `GET /api/me/activity` | 登录 | 学习活动 |
| `GET /api/me/weak-points` | 登录 | 薄弱点 |
| `GET /api/me/practice-summary` | 登录 | 练习汇总 |
| `GET /api/me/mastery` | 登录 | 掌握记录 |
| `PUT /api/me/mastery` | 登录 | 更新章节、图表或术语掌握状态 |
| `GET /api/me/video-progress` | 登录 | 视频进度 |
| `PUT /api/me/video-progress` | 登录 | 保存视频进度和完成节点 |
| `GET /api/me/home` | 登录 | 总览聚合数据 |
| `GET /api/me/export` | 登录 | 导出学习数据 |
| `DELETE /api/me` | 登录 | 删除账号与学习数据 |

### 题库与练习

| 方法与路径 | 鉴权 | 功能 |
| :--- | :--- | :--- |
| `GET /api/questions` | 公开 | 题目列表与筛选 |
| `GET /api/questions/sets/:chapterId/:kind` | 公开 | 章节练习或测试题集 |
| `GET /api/questions/:questionId` | 公开 | 单题详情 |
| `GET /api/attempts` | 登录 | 练习记录 |
| `POST /api/attempts` | 登录 | 一次性提交练习结果 |
| `POST /api/attempts/start` | 登录 | 开始练习 |
| `POST /api/attempts/:attemptId/answers` | 登录 | 保存单题作答 |
| `POST /api/attempts/:attemptId/submit` | 登录 | 提交试卷 |
| `GET /api/attempts/:attemptId` | 登录 | 查看结果 |

### 图表、公告与反馈

| 方法与路径 | 鉴权 | 功能 |
| :--- | :--- | :--- |
| `GET /api/chart-records` | 登录 | 图表查看与保存记录 |
| `POST /api/chart-records` | 登录 | 保存图表参数 |
| `DELETE /api/chart-records/:recordId` | 登录 | 删除图表记录 |
| `GET /api/announcements` | 登录 | 已发布且未过期公告 |
| `POST /api/content-reports` | 登录 | 提交内容问题 |

### AI 助教

| 方法与路径 | 鉴权 | 功能 |
| :--- | :--- | :--- |
| `GET /api/ai/status` | 公开 | AI 是否启用和模型名称 |
| `GET /api/ai/quota` | 登录 | 当前额度 |
| `GET /api/ai/conversations` | 登录 | 会话列表 |
| `POST /api/ai/conversations` | 登录 | 创建会话 |
| `GET /api/ai/conversations/:conversationId` | 登录 | 会话详情 |
| `DELETE /api/ai/conversations/:conversationId` | 登录 | 删除会话 |
| `POST /api/ai/conversations/:conversationId/messages` | 登录 | SSE 流式回答 |
| `POST /api/ai/summaries/:kind` | 登录 | 学习方向或薄弱点总结 |

### 文件上传

| 方法与路径 | 鉴权 | 功能 |
| :--- | :--- | :--- |
| `POST /api/uploads` | 登录 | 上传 DOCX 或 PDF |
| `GET /api/uploads/:attachmentId` | 登录 | 获取附件信息或内容 |

### 教师端

| 方法与路径 | 鉴权 | 功能 |
| :--- | :--- | :--- |
| `GET /api/admin/overview` | 管理员 | 教学总览 |
| `GET /api/admin/users` | 管理员 | 学生分页与筛选 |
| `GET /api/admin/users/:userId` | 管理员 | 学生详情 |
| `PATCH /api/admin/users/:userId` | 管理员 | 角色与账号状态 |
| `GET /api/admin/audit-logs` | 管理员 | 审计日志 |
| `GET /api/admin/learning/summary` | 管理员 | 全站学习分析 |
| `GET /api/admin/questions` | 管理员 | 题库管理列表 |
| `GET /api/admin/questions/export` | 管理员 | 导出题库 |
| `POST /api/admin/questions/import` | 管理员 | 导入题库 |
| `GET /api/admin/questions/:questionId` | 管理员 | 单题详情 |
| `PUT /api/admin/questions/:questionId` | 管理员 | 新建或修改题目 |
| `PATCH /api/admin/questions/:questionId/status` | 管理员 | 草稿、发布、归档 |
| `GET /api/admin/reports` | 管理员 | 内容反馈列表 |
| `PATCH /api/admin/reports/:reportId` | 管理员 | 处理反馈 |
| `GET /api/admin/announcements` | 管理员 | 公告列表 |
| `POST /api/admin/announcements` | 管理员 | 创建公告 |
| `PATCH /api/admin/announcements/:announcementId` | 管理员 | 修改公告 |
| `DELETE /api/admin/announcements/:announcementId` | 管理员 | 删除公告 |

## 数据库设计

API 启动时会自动执行 `api/migrations` 中尚未应用的 SQL 文件。

| 表 | 用途 |
| :--- | :--- |
| `schema_migrations` | 已执行迁移记录 |
| `users` | 账号、角色、状态、密码和恢复码 |
| `profiles` | 显示名称、班级和界面偏好 |
| `refresh_tokens` | 刷新令牌哈希、有效期和撤销状态 |
| `questions` | 题目、答案、解析、知识点和图表关联 |
| `question_sets` | 章节练习和测试题集 |
| `attempts` | 练习与测试汇总 |
| `attempt_answers` | 单题作答、正确性和耗时 |
| `chart_records` | 图表参数和收藏记录 |
| `daily_activity` | 每日学习活动 |
| `conversations` | AI 会话 |
| `messages` | AI 消息和 Token 记录 |
| `attachments` | 上传文件与提取文本 |
| `ai_summaries` | 学习方向与薄弱点总结 |
| `usage_quota` | 每日 AI 请求和 Token 配额 |
| `mastery_records` | 章节、图表和术语掌握状态 |
| `video_progress` | 视频播放位置和完成节点 |
| `announcements` | 教师公告 |
| `audit_log` | 登录和管理操作审计 |
| `content_reports` | 图表与题目内容反馈 |

迁移文件：

```text
api/migrations/001_initial.sql
api/migrations/002_mastery.sql
api/migrations/003_video_progress.sql
api/migrations/004_teacher_portal.sql
```

迁移只能向后追加，不应修改已经在生产环境执行过的文件。

## 项目目录

```text
microeconomics-learning-workbench/
├─ .github/
│  └─ workflows/
│     └─ ci.yml                       # 前后端类型检查、测试和构建
├─ api/
│  ├─ migrations/                     # PostgreSQL 迁移
│  ├─ src/
│  │  ├─ admin/                       # 教师端管理、审计、题库维护
│  │  ├─ ai/                          # DeepSeek 会话、SSE、额度
│  │  ├─ announcements/               # 学生端公告
│  │  ├─ attempts/                    # 练习开始、答题和提交
│  │  ├─ auth/                        # 账号、会话、CSRF、恢复码
│  │  ├─ charts/                      # 图表记录
│  │  ├─ cli/                         # 教师账号创建
│  │  ├─ common/                      # 错误、安全中间件、图表白名单
│  │  ├─ database/                    # 连接池、迁移、种子
│  │  ├─ health/                      # 健康检查
│  │  ├─ questions/                   # 题库和题集
│  │  ├─ redis/                       # Redis 与内存回退
│  │  ├─ reports/                     # 内容反馈
│  │  ├─ status/                      # 运行指标
│  │  ├─ uploads/                     # DOCX 与 PDF 上传
│  │  └─ users/                       # 学习档案、掌握和视频进度
│  ├─ tests/                          # API 契约测试
│  ├─ Dockerfile
│  └─ package.json
├─ docs/
│  ├─ assessment/                     # 项目评估
│  ├─ content/                        # 场景与内容审校
│  ├─ decisions/                      # 产品与架构决策
│  ├─ operations/                     # 运维手册
│  ├─ product/                        # UX Writing 规范
│  ├─ source/                         # 构建方案、教材整理和 SVG 源
│  └─ worklog/                        # 每日工作记录
├─ infra/
│  ├─ nginx/                          # IP、域名、API、媒体和安全头
│  ├─ systemd/                        # API、同步、备份和健康检查
│  ├─ docker-compose.yml              # PostgreSQL、Redis、API
│  └─ .env.example
├─ scripts/
│  ├─ backup-postgres.sh              # 加密数据库备份
│  ├─ deploy.sh                       # 构建、安装配置、重启服务
│  ├─ healthcheck.sh                  # 服务与公网健康检查
│  ├─ server-pull.sh                  # 服务器快进拉取并部署
│  └─ sync-changes.ps1                # 本地提交、密钥扫描和推送
├─ tools/
│  └─ import_learning_content.py      # 原始内容导入辅助
├─ web/
│  ├─ public/                         # 图标和静态文件
│  ├─ scripts/
│  │  └─ build-video-catalog.mjs      # 生成视频目录
│  ├─ src/
│  │  ├─ api/                         # 前端 API 客户端
│  │  ├─ assets/                      # Logo 和页面资源
│  │  ├─ components/                  # 图表、公式、导航和交互组件
│  │  ├─ content/                     # 图表对象、公式和解析数据
│  │  ├─ data/                        # 章节、术语、题库、场景和视频
│  │  ├─ engine/                      # 经济学纯计算模型
│  │  ├─ scenes/                      # 4 个旗舰场景
│  │  ├─ stores/                      # Pinia 状态
│  │  ├─ styles/                      # 全局设计令牌和样式
│  │  ├─ types/                       # 前端类型
│  │  ├─ utils/                       # 公式、图表、格式化和 URL 工具
│  │  └─ views/                       # 学习页面和 teacher 子目录
│  ├─ tests/                          # 单元、场景、页面和公网测试
│  ├─ vite.config.ts
│  └─ package.json
└─ README.md
```

## 本地开发

### 环境要求

- Node.js 24
- npm 11 或与项目锁文件兼容的版本
- Docker Desktop，或本机 PostgreSQL 与 Redis
- Chromium、Chrome 或 Edge，用于 Playwright 浏览器测试

### 快速启动

1. 创建环境文件：

```powershell
Copy-Item .\infra\.env.example .\infra\.env
```

2. 修改 `infra/.env`：

```text
POSTGRES_PASSWORD=<local-password>
JWT_SECRET=<random-secret>
REFRESH_SECRET=<another-random-secret>
COOKIE_SECURE=false
APP_ORIGINS=http://127.0.0.1:5173
AI_ENABLED=false
```

如果没有 DeepSeek 密钥，必须保持 `AI_ENABLED=false`。

3. 启动 PostgreSQL、Redis 和 API：

```powershell
docker compose -f .\infra\docker-compose.yml up -d --build
```

4. 创建教师账号：

```powershell
docker compose -f .\infra\docker-compose.yml exec api `
  node dist/cli/create-admin.js admin "<password>" "<displayName>"
```

5. 启动前端：

```powershell
cd .\web
npm ci
npm run dev
```

打开 Vite 输出的本地地址，通常为 `http://127.0.0.1:5173/`。

### 原生 API 热更新

如果本机已安装 PostgreSQL 和 Redis：

```powershell
cd .\api
npm ci
$env:DATABASE_URL = "postgresql://microecon:<password>@127.0.0.1:5432/microecon"
$env:REDIS_URL = "redis://127.0.0.1:6379"
$env:JWT_SECRET = "<random-secret>"
$env:REFRESH_SECRET = "<another-random-secret>"
$env:COOKIE_SECURE = "false"
$env:APP_ORIGINS = "http://127.0.0.1:5173"
$env:AI_ENABLED = "false"
$env:CONTENT_CATALOG_PATH = "$PWD\..\web\src\data\generated\content-catalog.json"
$env:EXERCISE_BOOK_PATH = "$PWD\..\web\src\data\generated\exercise-book.json"
npm run dev
```

API 会在启动时自动执行迁移和题库种子。

### 前端媒体代理

开发服务器默认把 `/media` 代理到正式站 `https://115.29.188.27`，因此本地不必复制 36 个 MP4。若需要完全离线开发，可以：

- 修改 `web/vite.config.ts` 中的 `/media` 代理目标。
- 设置 `VITE_VIDEO_MEDIA_BASE`。
- 把 MP4 放到任意静态服务器目录。

### 常用命令

在 `web/`：

```powershell
npm run dev
npm run typecheck
npm test
npm run build
npm run test:ui
npm run test:public
npm run test:public-videos
npm run test:scenes
npm run test:layout
npm run test:teacher-api
npm run test:teacher-public
npm run videos:catalog
```

在 `api/`：

```powershell
npm run dev
npm run typecheck
npm test
npm run build
npm run create-admin -- <username> <password> "<displayName>"
```

## 环境变量

生产 API 环境文件为：

```text
/etc/microeconomics/api.env
```

权限应保持为 `600`。

| 变量 | 默认值或示例 | 说明 |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | 生产环境会校验安全配置 |
| `PORT` | `3000` | API 监听端口 |
| `DATABASE_URL` | `postgresql://...` | PostgreSQL 连接串 |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Redis 连接串 |
| `JWT_SECRET` | 无安全默认值 | Access Token 签名密钥 |
| `REFRESH_SECRET` | 无安全默认值 | 保留的刷新密钥配置 |
| `COOKIE_SECURE` | 生产为 `true` | Cookie 是否只通过 HTTPS |
| `APP_ORIGINS` | 域名列表 | 允许的跨域来源 |
| `AI_ENABLED` | `true` | 是否启用 AI |
| `DEEPSEEK_API_KEY` | 不写入仓库 | DeepSeek API 密钥 |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | DeepSeek API 地址 |
| `DEEPSEEK_MODEL` | `deepseek-chat` | 模型名称 |
| `DEEPSEEK_FILING` | 空 | AI 备案或展示用标识 |
| `AI_DAILY_REQUESTS` | `30` | 单用户每日请求上限 |
| `AI_DAILY_TOKENS` | `60000` | 单用户每日 Token 上限 |
| `AI_GLOBAL_DAILY_REQUESTS` | `300` | 全站每日请求上限 |
| `UPLOAD_DIR` | `./data/uploads` | 上传文件目录 |
| `CONTENT_CATALOG_PATH` | 内容目录 JSON | 基础章节、公式和题目 |
| `EXERCISE_BOOK_PATH` | 扩展习题 JSON | 判断和计算题 |
| `MIGRATIONS_DIR` | `./migrations` | SQL 迁移目录 |
| `ALLOW_BOOTSTRAP_ENDPOINT` | `false` | 特殊初始化开关 |

前端可选变量：

| 变量 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `VITE_VIDEO_MEDIA_BASE` | `/media/videos/` | 视频媒体基础地址 |

仓库禁止提交 `.env`、私钥、证书私钥、Token 和真实 API 密钥。

## 测试体系

### 前端单元测试

`web/tests/*.test.ts` 覆盖：

- 经济学闭式解和性质。
- 税率、弹性、垄断和消费者均衡模型。
- KaTeX 公式注册与代入式。
- 题库、章节和术语数据完整性。
- 视频目录、字幕连续性和节点引用。
- 进度和学习数据逻辑。

当前基线：13 个测试文件，72 项测试。

### 场景与布局测试

`npm run test:scenes`：

- 遍历 28 个通用场景。
- 检查图表、检查器、公式和关键交互。
- 检查图标尺寸和文字重叠。
- 检查分步演示位于图表视口内。

`npm run test:layout`：

- 审计 32 个场景。
- 覆盖五档桌面和窄屏宽度。
- 检查横向溢出、公式错误和控件可见性。
- 当前问题行数为 0。

### 页面与交互测试

`npm run test:ui` 依次运行：

- 旗舰场景和状态页。
- 通用场景交互。
- 场景五档布局。
- 学习页面、题库、视频、登录和设置。
- 教师端页面。

测试截图输出到 `web/test-results/`，该目录不提交 Git。

### API 测试

`api/tests` 覆盖：

- 注册、登录和恢复码参数。
- 掌握记录和视频进度参数。
- 公告、管理员题目和分页参数。
- 32 个场景的稳定白名单。
- 基础题库、扩展习题和章节数量。

### 公网验收

默认检查 IP 入口。推荐显式指定正式域名：

```powershell
cd .\web
$env:BASE_URL = "https://microecon.cc.cd"
npm run test:public
Remove-Item Env:BASE_URL
```

公网测试覆盖：

- `healthz` 与 API 健康。
- 首页、四个旗舰场景和关键页面。
- KaTeX 无错误。
- 390px 页面无横向溢出。
- 视频页面标题、节点数量和时间轴。
- 36 个视频媒体地址可访问。
- 账号、设置和本地数据接口。
- 敏感字段和禁用文案检查。

### CI

`.github/workflows/ci.yml` 在每次 push、pull request 和手动触发时并行执行：

- Web：`npm ci`、类型检查、Vitest、生产构建。
- API：`npm ci`、类型检查、Vitest、生产构建。

浏览器测试需要本机图形环境，因此保留为本地或部署后的验收步骤。

## CI 与发布

### 本地提交

推荐使用：

```powershell
cd .\microeconomics-learning-workbench
& .\scripts\sync-changes.ps1 -Message "feat: describe the change"
```

脚本会：

- 暂存全部改动。
- 扫描常见密钥格式。
- 创建 Git 提交。
- 推送到 `origin/main`。

不要提交密码、Token、私钥或生产环境文件。

### 服务器自动同步

`microeconomics-workbench-sync.timer` 每两分钟检查一次 `origin/main`。

同步脚本：

- 只允许 `main` 分支。
- 服务器工作区存在本地修改时拒绝覆盖。
- 使用 `git pull --ff-only`。
- 检测到新提交后执行 `scripts/deploy.sh`。

### 部署脚本

`scripts/deploy.sh` 会：

- 检查 Nginx、Web 和 API 配置。
- 安装缺失依赖。
- 构建 Vue 应用。
- 构建 NestJS API。
- 安装 Nginx 配置。
- 安装 systemd 单元与 timer。
- 重启 API。
- 等待健康检查通过。
- 平滑重载 Nginx。

## 服务器部署

### 当前服务器

- Ubuntu 24.04
- 2 vCPU
- 1.6 GiB 内存
- 40 GB 磁盘
- 2 GiB swap
- Node.js 24
- PostgreSQL 16
- Redis 7
- Nginx 1.24

### 目录

```text
/opt/microeconomics-learning-workbench       部署仓库
/etc/microeconomics/api.env                  API 环境变量
/etc/microeconomics/backup.key               备份加密密钥
/var/lib/microeconomics-learning-workbench/uploads
/var/backups/microeconomics                  加密备份
/srv/microeconomics-media/videos             课程视频
```

### Nginx

- IP 和域名使用独立 HTTPS server 块。
- 共享应用配置片段。
- 静态资源使用长期缓存。
- `/assets/` 使用 immutable Cache-Control。
- `/api/` 反向代理到 `127.0.0.1:3000`。
- `/media/videos/` 支持 HTTP Range。
- SPA 路由回退到 `index.html`。
- 登录与 AI 接口设置独立限流。
- 响应包含 HSTS、CSP、X-Content-Type-Options、X-Frame-Options、
  Referrer-Policy 和 Permissions-Policy。

### 证书

- IP 入口使用 Let's Encrypt 短期证书。
- 域名入口使用 `/etc/nginx/certs/microecon.cc.cd/`。
- 域名证书通过 acme.sh 和 TLS-ALPN-01 签发。
- 续期期间会短暂停止 Nginx，完成 443 验证后自动恢复。
- 未备案域名的 80 端口可能被云平台提前拦截，正式访问必须使用 HTTPS。

### 手动部署

```powershell
ssh aliyun-115 "bash -lc 'systemctl start microeconomics-workbench-sync.service; systemctl show microeconomics-workbench-sync.service -p Result -p ExecMainStatus; git -C /opt/microeconomics-learning-workbench log -1 --oneline; curl -fsS https://microecon.cc.cd/api/health'"
```

### 回滚

```bash
git -C /opt/microeconomics-learning-workbench log --oneline -10
git -C /opt/microeconomics-learning-workbench revert <commit>
/opt/microeconomics-learning-workbench/scripts/server-pull.sh
```

数据库迁移必须保持向后兼容。删除列或重命名列前，应先部署至少一个版本的过渡代码。

## 安全与数据边界

### 账号安全

- 密码和恢复码使用 Argon2id 哈希。
- Access Token 有效期为 15 分钟。
- Refresh Token 有效期为 30 天，使用 SHA-256 哈希存储，并在刷新时轮换。
- 修改密码和账号状态变化会撤销现有 Refresh Token。
- 登录失败和注册频率由 Redis 限流。
- 算术验证码保存在 Redis 5 分钟，使用后立即删除。
- 登录不存在的账号时仍执行等价密码校验，降低账号枚举风险。

### 请求安全

- 所有写请求校验 `mw_csrf` Cookie 与 `X-CSRF-Token`。
- 写请求校验 Origin。
- Cookie 使用 `httpOnly` 和 `SameSite=Lax`。
- 生产 Cookie 使用 `Secure`。
- API 设置请求 ID。
- Nginx 限制请求体大小和登录、AI 接口频率。
- 参数通过 Zod 校验。
- SQL 使用参数化查询。

### 数据边界

- 匿名学习状态保存在当前浏览器。
- 登录后，练习、图表记录、会话、掌握和视频进度可以写入账号。
- 部分收藏、界面偏好和未登录进度保存在浏览器。
- 更换设备或清除浏览器数据可能丢失仅存在于本地的数据。
- AI 上传附件存储在服务端上传目录，账号删除时会删除记录和文件。
- 状态页只返回运行指标和聚合数量，不返回用户隐私。

### 账号删除

删除账号会：

- 删除练习、图表、AI 会话、附件、总结、配额和每日活动。
- 删除学习档案。
- 删除 Refresh Token。
- 把内容反馈和审计记录的 `user_id` 置空。
- 将账号标记为 `deleted`，重写用户名并清除邮箱、恢复码和同意记录。
- 删除上传文件。

### 备份

- 每日执行 PostgreSQL 自定义格式备份。
- 备份使用 AES-256-CBC 和 PBKDF2 加密。
- 每天保留 7 份。
- 每周另存一份，保留 4 周。
- 同时生成 SHA-256 校验文件。
- 备份密钥和备份文件必须分开保存。

## 内容维护

### 术语

- 术语索引：`web/src/data/generated/glossary.json`
- 术语详情：`web/src/data/generated/glossary-details.json`
- 术语可以关联章节、图表和公式。
- 术语正文在章节和视频中以下划线标识。

### 题库

- 基础题库：`web/src/data/generated/content-catalog.json`
- 扩展习题：`web/src/data/generated/exercise-book.json`
- 服务端启动时只插入缺失题目，不覆盖教师修改。
- 教师可以将题目设为草稿、发布或归档。
- 归档题不会进入学生练习集。

### 图表

- 场景目录：`web/src/data/scenes.ts`
- 通用图表对象：`web/src/content/genericChartObjects.ts`
- 曲线公式：`web/src/content/seriesFormulas.ts`
- 场景专用模型：`web/src/engine/`
- 旗舰场景：`web/src/scenes/`

新增或修改图表时必须检查：

- 模型定义和经济含义。
- 参数对曲线、交点和面积的影响方向。
- 公式符号、单位与当前值。
- 关键点和面积边界。
- 1440×900 下图表与参数是否同屏。
- 移动端是否横向溢出。
- KaTeX 是否全部正常。

### 视频

- 新视频必须包含连续字幕和完整知识节点。
- 节点必须能解析术语、图表、题目或公式关联。
- 新增后运行 `npm run videos:catalog`。
- 必须运行 `courseVideos.test.ts` 和 `video-data-audit.test.ts`。
- 媒体文件单独上传到服务器媒体目录。

### UX Writing

全站文案遵循 `docs/product/ux-writing.md`：

- 页面标题准确描述功能。
- 按钮使用明确动作。
- 不写宣传式、文学化或情绪化文案。
- 删除、清除、覆盖和重置操作必须写明对象与后果。
- 同一功能在全站使用统一名称。

## 运维手册

### 服务检查

```bash
systemctl status nginx microeconomics-api postgresql redis-server --no-pager
systemctl list-timers --no-pager
curl -fsS https://microecon.cc.cd/healthz
curl -fsS https://microecon.cc.cd/api/health
free -h
df -h /
```

### 日志

```bash
journalctl -u microeconomics-api.service -n 100 --no-pager
journalctl -u microeconomics-workbench-sync.service -n 100 --no-pager
journalctl -u microeconomics-backup.service -n 100 --no-pager
journalctl -u microeconomics-healthcheck.service -n 100 --no-pager
```

### 手动健康检查和恢复

`microeconomics-healthcheck.timer` 会检查 Nginx、PostgreSQL、Redis、API 和公网入口。
失败时会尝试重启 API 并重载或重启 Nginx。

### 证书检查

```bash
certbot certificates
certbot renew --dry-run
/root/.acme.sh/acme.sh --list
openssl x509 -in /etc/nginx/certs/microecon.cc.cd/fullchain.pem \
  -noout -subject -issuer -dates
```

### 备份

```bash
systemctl start microeconomics-backup.service
journalctl -u microeconomics-backup.service -n 50 --no-pager
ls -lh /var/backups/microeconomics/daily
```

### 恢复

先在临时数据库验证：

```bash
openssl enc -d -aes-256-cbc -pbkdf2 \
  -pass file:/etc/microeconomics/backup.key \
  -in /var/backups/microeconomics/daily/<file>.dump.enc \
  -out /tmp/microecon-restore.dump
pg_restore --list /tmp/microecon-restore.dump | head
```

确认后停止 API，恢复数据库，再启动 API 并执行健康检查。

### 故障处理

- 网站不可用：检查 Nginx、证书、DNS 和 443 端口。
- API 不可用：查看 API 日志，检查 PostgreSQL 和 Redis。
- 内存不足：检查 Node、PostgreSQL、Redis 和 swap。
- 数据库损坏：停止 API，从最近加密备份恢复。
- AI 账单异常：将 `AI_ENABLED=false` 后重启 API。
- 疑似密钥泄露：轮换 JWT、DeepSeek 和数据库密钥，撤销全部 Refresh Token，
  检查审计日志。

## 已知边界

- 仓库为私有项目，当前未声明开源许可。
- 教材内容、题库和视频的公开分发授权需要由项目所有者确认。
- 客观题可以自动评分，名词解释、简答和计算题需要自评或教师复核。
- 图表和公式已通过模型测试，但正式教学内容仍需任课教师持续审校。
- 当前 AI 依赖外部 DeepSeek API，服务可用性和额度受上游影响。
- 未备案域名的 HTTP 80 入口可能被云平台提前拦截，正式入口必须使用 HTTPS。
- 课程视频不进入 Git，部署新环境时需要单独同步媒体目录。
- 浏览器测试依赖本机 Chromium、Chrome 或 Edge。

## 文档索引

| 文档 | 内容 |
| :--- | :--- |
| [`docs/assessment/2026-11-18-project-assessment.md`](docs/assessment/2026-11-18-project-assessment.md) | 项目评估与风险 |
| [`docs/content/flagship-scene-review.md`](docs/content/flagship-scene-review.md) | 旗舰场景模型与公式审核 |
| [`docs/decisions/`](docs/decisions/) | 产品、技术和部署决策 |
| [`docs/operations/runbook.md`](docs/operations/runbook.md) | 运维、证书、备份和教师端 |
| [`docs/product/ux-writing.md`](docs/product/ux-writing.md) | 全站文案规范 |
| [`docs/source/`](docs/source/) | 构建方案、教材整理和 SVG 图库 |
| [`docs/worklog/`](docs/worklog/) | 每日开发与部署记录 |
| [`infra/server/README.md`](infra/server/README.md) | 服务器资源与历史部署说明 |
| [`web/README.md`](web/README.md) | 前端局部说明 |

## 维护原则

- 先保证经济学含义正确，再处理视觉和文案。
- 图表参数、公式、面积和题目数据必须相互一致。
- 新增页面必须适配 1440px、1024px、768px、390px 和 320px。
- 所有公式必须通过 KaTeX 渲染测试。
- 所有场景必须通过布局和交互回归。
- 所有公开页面不得出现被禁止的标点、旧文案或敏感字段。
- 有文件变更时创建 Git 提交并推送到 `origin/main`。
- 仓库保持私有。
