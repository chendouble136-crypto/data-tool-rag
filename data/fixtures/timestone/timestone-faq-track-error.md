---

## tool: timestone category: faq docId: timestone-faq-track-error

# FAQ：埋点上报异常 track\_error

| 现象 | 原因 | 处理 |
| :---- | :---- | :---- |
| track\_error 飙高 | batch 接口超时 | 调大 flushInterval，检查网络 |
| 单事件缺失 | 未走统一 track 封装1 | 禁止业务直接调底层 sendBeacon |

结构化答案模板：先让用户提供 `eventName`、`pageId` 与 Network 里 `/track` 响应码。

docId: timestone-faq-track-error