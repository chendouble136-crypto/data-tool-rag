const TYPES = new Set(['positive', 'negative', 'miss']);

const TYPE_LABEL = {
  positive: '正向',
  negative: '反向',
  miss: '未命中',
};

module.exports = (app) => class FeedbackService {
  db() {
    return app.extend.database;
  }

  async record({ type, question, answer, threadId, runId, projectId, userId }) {
    await app.services.access.prepare();
    const kind = String(type || '');
    if (!TYPES.has(kind)) {
      throw new Error('反馈类型只能是正向、反向或未命中');
    }
    const asked = String(question || '').trim();
    const replied = String(answer || '').trim();
    if (!asked) {
      throw new Error('缺少用户问题');
    }
    if (!replied) {
      throw new Error('缺少最终回答');
    }
    const [id] = await this.db()('feedback').insert({
      project_id: projectId || null,
      user_id: userId || null,
      thread_id: String(threadId || ''),
      run_id: String(runId || ''),
      type: kind,
      question: asked,
      answer: replied,
    });
    const row = await this.db()('feedback').where({ id }).first();
    return {
      id: row.id,
      type: row.type,
      question: row.question,
      answer: row.answer,
      createdAt: row.created_at,
    };
  }

  readTypes(type) {
    const source = Array.isArray(type) ? type : String(type || 'miss').split(',');
    const kinds = [...new Set(source.map((item) => String(item).trim()).filter(Boolean))];
    const selected = kinds.length ? kinds : ['miss'];
    if (selected.some((item) => item !== 'negative' && item !== 'miss')) {
      throw new Error('反馈类型只能是负反馈或未命中');
    }
    return selected;
  }

  async list({ projectId, type, question }) {
    await app.services.access.prepare();
    const kinds = this.readTypes(type);
    let query = this.db()('feedback')
      .leftJoin('user', 'feedback.user_id', 'user.id')
      .where('feedback.project_id', projectId)
      .whereIn('feedback.type', kinds)
      .orderBy('feedback.created_at', 'desc')
      .select(
        'feedback.id',
        'feedback.type',
        'feedback.question',
        'feedback.answer',
        'feedback.created_at',
        'user.username',
        'user.nickname',
      );
    const keyword = String(question || '').trim();
    if (keyword) {
      const pattern = `%${keyword.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
      query = query.where('feedback.question', 'like', pattern);
    }
    const rows = await query;
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      question: row.question,
      answer: row.answer,
      userName: row.nickname || row.username || '',
      createdAt: row.created_at,
    }));
  }

  async stats(projectId) {
    await app.services.access.prepare();
    const events = await this.db()('feedback')
      .where({ project_id: projectId })
      .orderBy('created_at', 'asc');
    const byType = {};
    const misses = [];
    events.forEach((item) => {
      const label = TYPE_LABEL[item.type] || item.type;
      byType[label] = (byType[label] || 0) + 1;
      if (item.type === 'miss' || item.type === 'negative') {
        misses.push({
          question: item.question,
          createdAt: item.created_at,
        });
      }
    });
    return {
      total: events.length,
      byType,
      byTool: {},
      recentMisses: misses.slice(-20).reverse(),
    };
  }
};
