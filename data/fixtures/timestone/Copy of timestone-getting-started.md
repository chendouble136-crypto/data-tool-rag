---

## tool: timestone version: 2.1.0 category: onboarding docId: timestone-onboard-v2

# TimeStone 埋点接入快速开始

1. 安装 `@shopee/timestone-web`，在入口调用 `TimeStone.init({ appId, env })`。  
2. `page_view` 必须在路由切换后上报，必填：`pageId`、`userId`、`timestamp`。  
3. 采样率默认 1.0，压测环境请使用 `env: 'test'` 避免污染生产指标。

## 常见失败

- **上报 403**：检查 `proj_key` 与 Data 平台登记是否一致。  
- **字段缺失**：对照元数据 `requiredFields`，SDK 会在 dev 模式 console 告警。

回答时请引用 docId: timestone-onboard-v2