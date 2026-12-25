# Web 应用

## 当前范围

第一版是纯静态 Vue 3 应用，包含四个旗舰场景。参数区支持滑块与数字输入，
图内面积、曲线和关键点可直接打开悬浮公式检查器。

桌面端采用左侧图表目录和右侧场景工作区。移动端使用顶部导航按钮和原生对话框抽屉。
首页提供图表搜索、章节筛选和本地学习进度。

- 税收归宿
- 垄断与无谓损失
- 消费者均衡
- 弹性与总收益

没有账号、服务端数据库、AI 或网络 API。学习进度保存在浏览器 `localStorage`。

## 本地开发

```powershell
npm install
npm run dev
```

默认开发地址由 Vite 输出，通常为 `http://localhost:5173/`。

## 校验

```powershell
npm run typecheck
npm test
npm run build
npm run test:ui
npm run test:public
```

- `npm test`：经济计算黄金用例与性质测试。
- `npm run test:ui`：启动临时预览服务器，用本机 Edge/Chrome 检查三条场景路由、
  同屏调参、面积检查器、变量输入、KaTeX 渲染和 390px 手机布局。
- `npm run test:public`：默认检查 `http://115.29.188.27/` 的公网部署、深链接和参数恢复；
  可用 `BASE_URL` 指向其他部署。
- UI 截图输出到 `test-results/ui/`，不提交 Git。

## 结构

```text
src/
  components/   工作台导航、通用图表外围、公式、参数、悬浮检查器和账本组件
  data/         场景目录
  engine/       纯 TypeScript 经济计算
  scenes/       四个旗舰场景
  stores/       本地进度
  styles/       设计令牌与全局样式
  views/        首页与错误页
tests/          计算测试与浏览器烟雾测试
```

## 内容状态

计算层已通过单元测试和浏览器烟雾测试，但正式对同学开放前仍需经济学内容人工二审。
尤其是场景文字、公式含义和教材版本对应关系，不能只依赖代码测试。

## 构建

```powershell
npm run build
```

输出目录是 `web/dist/`。服务器自动部署会在拉取新提交后安装依赖、构建并让 Nginx
加载该目录。
