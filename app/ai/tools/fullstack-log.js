const fs = require('fs');
const path = require('path');
const { z } = require('zod');

const inputZod = z.object({
  sessionId: z.string().min(4).describe('录像回放 sessionId'),
  level: z.enum(['error', 'warn', 'info']).optional(),
  keyword: z.string().optional(),
});

module.exports = () => {
  const mockPath = path.join(process.cwd(), 'data/mock/fullstack-logs.json');

  return {
    name: 'fullstack-log',
    description:
      '按 sessionId 定位 Fullstack 录像回放相关日志（接入失败、播放器错误、鉴权）。',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        level: { type: 'string', enum: ['error', 'warn', 'info'] },
        keyword: { type: 'string' },
      },
      required: ['sessionId'],
    },
    async execute(input) {
      const { sessionId, level, keyword } = inputZod.parse(input);
      if (!fs.existsSync(mockPath)) {
        return { ok: false, error: '日志样例未初始化' };
      }
      const all = JSON.parse(fs.readFileSync(mockPath, 'utf8'));
      let lines = all.filter((row) => row.sessionId === sessionId);
      if (level) {
        lines = lines.filter((row) => row.level === level);
      }
      if (keyword) {
        const lower = keyword.toLowerCase();
        lines = lines.filter((row) =>
          String(row.message).toLowerCase().includes(lower),
        );
      }
      return {
        ok: true,
        sessionId,
        hits: lines.slice(0, 50),
        fallback:
          lines.length === 0
            ? '未命中：请核对 sessionId 或引导用户转人工/oncall'
            : undefined,
      };
    },
  };
};