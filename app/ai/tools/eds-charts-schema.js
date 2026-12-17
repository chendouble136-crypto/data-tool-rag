const fs = require('fs');
const path = require('path');
const { z } = require('zod');

const inputZod = z.object({
  component: z
    .string()
    .min(1)
    .describe('组件名，如 LineChart、BarChart、 eds-line'),
  prop: z
    .string()
    .optional()
    .describe('可选，查询单个配置字段名'),
});

module.exports = () => {
  const schemaPath = path.join(process.cwd(), 'data/schemas/eds-charts.json');

  return {
    name: 'eds-charts-schema',
    description:
      '查询 eds-charts 组件 props / 配置项 Schema（本地快照）。用于精确回答配置问题。',
    inputSchema: {
      type: 'object',
      properties: {
        component: { type: 'string' },
        prop: { type: 'string' },
      },
      required: ['component'],
    },
    async execute(input) {
      const { component, prop } = inputZod.parse(input);
      if (!fs.existsSync(schemaPath)) {
        return { ok: false, error: 'schema 文件不存在', path: schemaPath };
      }
      const catalog = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
      const key = Object.keys(catalog).find(
        (name) => name.toLowerCase() === component.toLowerCase(),
      );
      if (!key) {
        return {
          ok: false,
          error: `未找到组件 ${component}`,
          available: Object.keys(catalog),
        };
      }
      const entry = catalog[key];
      if (prop) {
        const field = entry.props?.[prop];
        if (!field) {
          return {
            ok: false,
            error: `组件 ${key} 无属性 ${prop}`,
            props: Object.keys(entry.props || {}),
          };
        }
        return { ok: true, component: key, prop, field };
      }
      return {
        ok: true,
        component: key,
        version: entry.version,
        props: entry.props,
        docId: entry.docId,
      };
    },
  };
};