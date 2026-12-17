---
tool: fullstack-replay
version: 1.4.0
docId: fullstack-replay-guide
---

# Fullstack 录像回放接入

1. 业务引入回放 SDK，初始化时传入 `sessionId`（与客服工单一致）。
2. 黑屏优先查：鉴权 token、CSP、`FS_AUTH_401` / `FS_CSP` 日志。
3. 使用工具 `fullstack-log` 按 sessionId 拉取最近 error/warn。

演示 sessionId：`fs-demo-001`（token 过期样例）。

docId: fullstack-replay-guide