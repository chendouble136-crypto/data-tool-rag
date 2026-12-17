module.exports = (app) => class CheckpointService {
  constructor() {
    this.cache = new Map();
    this.ready = null;
    this.pending = new Map();
  }

  prepare() {
    if (!this.ready) {
      this.ready = this.loadCache().catch((error) => {
        this.ready = null;
        throw error;
      });
    }
    return this.ready;
  }

  async loadCache() {
    await app.services.access.prepare();
    const rows = await app.extend.database('checkpoint').select('thread_id', 'payload');
    rows.forEach((row) => {
      if (this.cache.has(row.thread_id)) {
        return;
      }
      try {
        this.cache.set(row.thread_id, JSON.parse(row.payload));
      } catch (error) {
        // 坏数据留在表里，不放进内存。
      }
    });
  }

  load(threadId) {
    return this.cache.get(String(threadId || '')) || null;
  }

  loadAll() {
    return [...this.cache.values()]
      .map((item) => {
        const messages = Array.isArray(item.messages) ? item.messages : [];
        const userMessage = messages.find((message) => message.role === 'user');
        return {
          ...item,
          name: userMessage ? userMessage.content : '',
        };
      })
      .sort((left, right) => (Number(right.updatedAt) || 0) - (Number(left.updatedAt) || 0));
  }

  save(checkpoint) {
    const threadId = String(checkpoint?.threadId || '');
    if (!threadId) {
      return checkpoint;
    }
    const snapshot = JSON.parse(JSON.stringify(checkpoint));
    snapshot.threadId = threadId;
    this.cache.set(threadId, snapshot);
    const previous = this.pending.get(threadId) || Promise.resolve();
    const next = previous.catch(() => {}).then(() => this.write(snapshot));
    this.pending.set(threadId, next);
    return next.then(() => snapshot);
  }

  async write(snapshot) {
    await app.services.access.prepare();
    const db = app.extend.database;
    const payload = JSON.stringify(snapshot);
    const updatedAt = Number(snapshot.updatedAt) || Date.now();
    const existing = await db('checkpoint').where({ thread_id: snapshot.threadId }).first();
    if (existing) {
      await db('checkpoint').where({ thread_id: snapshot.threadId }).update({
        payload,
        updated_at: updatedAt,
      });
      return;
    }
    await db('checkpoint').insert({
      thread_id: snapshot.threadId,
      payload,
      updated_at: updatedAt,
    });
  }
};
