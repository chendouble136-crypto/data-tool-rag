# Data Tool RAG

面向 **Data Product 前端团队**对外赋能的智能知识库 Agent：整合 TimeStone 埋点、Fullstack 录像回放、eds-charts 组件库等文档与 FAQ，通过自然语言问答、代码检索与工具调用帮助业务研发自助接入与排障。

- **技术栈**：React 18 + TypeScript + Ant Design + ECharts + [@double2chen/double-core](https://www.npmjs.com/package/@double2chen/double-core)（目标版本 **1.3.x**）
- **周期**：2026.01 – 2026.06 · 项目负责人 Shopee

本地开发默认依赖同级目录 `../doubleCore`（`package.json` 中 `file:../doubleCore`）。框架发布 **1.3.0** 后，可改为：

```json
"@double2chen/double-core": "1.3.0"
```

## 能力对照（简历亮点）

| 模块 | 实现位置 |
|------|-----------|
| 对话工作台（SSE、Markdown、溯源 docId、多轮、反馈） | `app/pages/view/workbench` |
| RAG 灌库 / 检索 | 框架 `/api/ai/rag/*` + `data/fixtures` |
| Agent + Tool（Zod 校验） | `app/ai/agents/data-tool-agent.js`、`app/ai/tools/*` |
| 知识同步 / fixtures 状态 | `POST /api/knowledge/sync` |
| 运营闭环 | `POST /api/feedback`、`GET /api/feedback/stats` + `view/ops` |

## 前置

1. 框架仓先构建：`cd ../doubleCore && npm run build`
2. Qdrant：`docker run -p 6333:6333 qdrant/qdrant`（或配置 `QDRANT_URL`）
3. 复制 `.env.example` 为 `.env`，填写 `XAI_API_KEY`、`QWEN_API_KEY`（embedding / rerank）

## 启动

```bash
cd data-tool-rag
npm install
npm start          # 后端 :3012（可用 PORT= 覆盖）
npm run build:dev  # 前端 :9003（demo 占 9002 时用此端口），代理到 3012
```

浏览器打开开发服地址（见 webpack 控制台，一般为 `http://localhost:9002`）。

首次灌库：打开 **知识库** 页点击 **同步 data/fixtures**，或：

```bash
npm run knowledge:ingest   # 需先 npm start
```

## 目录

```
app/
  ai/agents|prompts|tools   # 业务 Agent 与 Zod 工具
  controllers|services|routers  # 反馈、知识同步 API
  pages/                    # TSX 前端（入口仍为 index.js）
data/fixtures/              # 工具文档样例
data/schemas/               # eds-charts Schema 快照
data/mock/                  # 埋点元数据 / 录像日志样例
```

## 项目成果（请按实际填写）

覆盖埋点、录像、eds-charts 等 **N** 个工具，沉淀 **N+** 条文档/FAQ；接入咨询量下降 **X%**，自助解决率 **X%**，平均定位时间 **X → X**。（无数据可删除本节或改为定性描述）

## 简历段落

完整项目描述见 [PROJECT.md](./PROJECT.md)。