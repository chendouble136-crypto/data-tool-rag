---
tool: eds-charts
version: 3.2.0
docId: eds-charts-line-v3
---

# eds-charts LineChart 配置 FAQ

**yAxis 不显示**：确认 `yField` 与数据列名一致，且 `data` 非空。

**双 Y 轴**：使用 `yAxis: [{ type: 'value' }, { type: 'value' }]` 并设置 `series.yAxisIndex`。

代码示例：

```tsx
<LineChart data={rows} xField="date" yField="gmv" yAxis={{ min: 0 }} />
```

可配合工具 `eds-charts-schema` 查询 props。引用 docId: eds-charts-line-v3