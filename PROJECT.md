# Data Tool RAG｜数据产品工具智能知识库 Agent

**项目负责人** Shopee · **2026.01 – 2026.06** · 独立完成

## 项目描述

面向 Data Product 前端团队对外赋能的智能知识库 Agent，整合 TimeStone 前端埋点工具、Fullstack 录像回放工具、eds-charts 可视化组件库等工具文档、接入规范、最佳实践及常见问题解决方案。通过自然语言问答、代码片段检索与排障推理，帮助业务研发快速完成工具接入与问题定位，降低跨团队沟通与支持成本。

**技术栈**：React 18 + TypeScript + Ant Design + ECharts + @double2chen/double-core@1.3

## 项目亮点

1. **对话式 Agent 工作台**：React 18 + TypeScript，流式回答、Markdown/代码块、docId 溯源、多轮上下文与点赞/纠错反馈。
2. **工具知识库 RAG**：针对三类工具设计 fixtures 切分与元数据；聚合接入文档、API、Changelog、FAQ 与排障 Case；检索 + rerank（框架能力）。
3. **Agent 工具化**：`retrieve` + 业务 Tool（eds-charts Schema、TimeStone 元数据、录像日志）；Zod 统一入参；支持失败回退与转人工话术。
4. **体验与稳定性**：SSE 首 token、检索为空兜底；高频问题结构化模板写在 fixtures FAQ 中。
5. **运营闭环**：`/api/knowledge/sync`、反馈写入 `data/feedback/events.jsonl`，看板 ECharts 展示。

## 项目成果（模板）

覆盖埋点、Fullstack 录像、eds-charts 等 [N] 个对外工具，沉淀 [N]+ 条文档/FAQ/案例；工具接入咨询量下降 [X]%，常见问题自助解决率 [X]%，平均问题定位时间从 [X] 缩短至 [X]。