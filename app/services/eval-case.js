function parseList(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch (error) {
    return [];
  }
}

function present(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    question: row.question,
    docIds: parseList(row.doc_ids),
    terms: parseList(row.terms),
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  };
}

function asList(value) {
  const source = Array.isArray(value) ? value : String(value || '').split(/[,，]/);
  return [...new Set(source.map((item) => String(item).trim()).filter(Boolean))];
}

module.exports = (app) => class EvalCaseService {
  db() {
    return app.extend.database;
  }

  async list(projectId) {
    const rows = await this.db()('eval_case')
      .where({ project_id: projectId })
      .orderByRaw('published_at is null, published_at desc');
    return rows.map(present);
  }

  async active(projectId) {
    const row = await this.db()('eval_case')
      .where({ project_id: projectId })
      .whereNotNull('published_at')
      .orderBy('published_at', 'desc')
      .orderBy('id', 'desc')
      .first();
    return row ? present(row) : null;
  }

  readInput(input) {
    const question = String(input.question || '').trim();
    const docIds = asList(input.docIds);
    const terms = asList(input.terms);
    if (!question) {
      throw new Error('请填写问题');
    }
    if (!docIds.length) {
      throw new Error('请填写期望 docId');
    }
    if (!terms.length) {
      throw new Error('请填写必须出现的接口名');
    }
    return {
      question,
      doc_ids: JSON.stringify(docIds),
      terms: JSON.stringify(terms),
    };
  }

  async create(projectId, input) {
    const fields = this.readInput(input);
    const [id] = await this.db()('eval_case').insert({
      project_id: projectId,
      ...fields,
    });
    return present(await this.db()('eval_case').where({ id }).first());
  }

  async update(projectId, id, input) {
    const current = await this.db()('eval_case').where({ id, project_id: projectId }).first();
    if (!current) {
      throw new Error('评测题不存在');
    }
    const fields = this.readInput(input);
    await this.db()('eval_case').where({ id }).update({
      ...fields,
      updated_at: new Date(),
    });
    return present(await this.db()('eval_case').where({ id }).first());
  }

  async remove(projectId, id) {
    const deleted = await this.db()('eval_case').where({ id, project_id: projectId }).del();
    if (!deleted) {
      throw new Error('评测题不存在');
    }
    return { id: Number(id) };
  }

  async publish(projectId, id) {
    const current = await this.db()('eval_case').where({ id, project_id: projectId }).first();
    if (!current) {
      throw new Error('评测题不存在');
    }
    const now = new Date();
    await this.db()('eval_case').where({ id }).update({
      published_at: now,
      updated_at: now,
    });
    await this.db()('eval_case')
      .where({ project_id: projectId })
      .whereNot({ id })
      .whereNotNull('published_at')
      .update({ published_at: null, updated_at: now });
    return present(await this.db()('eval_case').where({ id }).first());
  }
};
