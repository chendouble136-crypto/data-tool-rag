const fs = require('fs');
const path = require('path');
const { z } = require('zod');

const inputZod = z.object({
  keyword: z
    .string()
    .optional()
    .describe('事件名或页面模块关键字'),
  pageId: z.string().optional(),
});

module.exports = () => {
  const mockPath = path.join(process.cwd(), 'data/mock/timestone-events.json');

  return {
    name: 'timestone-events',
    description: '检索 TimeStone 埋点事件元数据（事件名、pageId、必填字段、采样率）。',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: { type: 'string' },
        pageId: { type: 'string' },
      },
    },
    async execute(input) {
      const { keyword, pageId } = inputZod.parse(input);
      if (!fs.existsSync(mockPath)) {
        return { ok: false, error: 'timestone 元数据未初始化' };
      }
      const events = JSON.parse(fs.readFileSync(mockPath, 'utf8'));
      let list = events;
      if (pageId) {
        list = list.filter((item) => item.pageId === pageId);
      }
      if (keyword) {
        const lower = keyword.toLowerCase();
        list = list.filter(
          (item) =>
            item.eventName.toLowerCase().includes(lower) ||
            String(item.description || '')
              .toLowerCase()
              .includes(lower),
        );
      }
      return {
        ok: true,
        count: list.length,
        events: list.slice(0, 20),
        note: '演示环境为本地 JSON；生产可对接 TimeStone 元数据服务',
      };
    },
  };
};