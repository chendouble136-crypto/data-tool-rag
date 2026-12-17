module.exports = (app) => class ThreadProjectService {
  db() {
    return app.extend.database;
  }

  async bind({ threadId, projectId, userId }) {
    const id = String(threadId || '').trim();
    if (!id) {
      throw new Error('缺少会话');
    }
    const existing = await this.db()('thread_project').where({ thread_id: id }).first();
    if (existing) {
      await this.db()('thread_project').where({ thread_id: id }).update({
        project_id: projectId,
        user_id: userId,
        updated_at: new Date(),
      });
    } else {
      await this.db()('thread_project').insert({
        thread_id: id,
        project_id: projectId,
        user_id: userId,
      });
    }
    return { threadId: id, projectId };
  }

  async list(projectId) {
    const links = await this.db()('thread_project')
      .where({ project_id: projectId })
      .orderBy('updated_at', 'desc');
    const threads = app.services.ai.checkpoint.loadAll();
    const byId = new Map(threads.map((item) => [String(item.threadId || ''), item]));
    return links.map((link) => {
      const item = byId.get(link.thread_id) || {};
      return {
        threadId: link.thread_id,
        name: item.name || '',
        updatedAt: item.updatedAt || link.updated_at,
      };
    });
  }
};
