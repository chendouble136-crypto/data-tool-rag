const fs = require('fs');
const path = require('path');

const CODE_PATTERN = /^[a-z][a-z0-9-]{1,63}$/;

function present(row, owners) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description || '',
    driveFolderId: row.drive_folder_id || '',
    owners,
  };
}

module.exports = (app) => class ProjectService {
  db() {
    return app.extend.database;
  }

  async ownersByProject(projectIds) {
    if (!projectIds.length) {
      return new Map();
    }
    const rows = await this.db()('project_owner')
      .join('user', 'user.id', 'project_owner.user_id')
      .whereIn('project_owner.project_id', projectIds)
      .select(
        'project_owner.project_id as projectId',
        'user.id as id',
        'user.username as username',
        'user.nickname as nickname',
      );
    const grouped = new Map();
    rows.forEach((row) => {
      const list = grouped.get(row.projectId) || [];
      list.push({ id: row.id, username: row.username, nickname: row.nickname });
      grouped.set(row.projectId, list);
    });
    return grouped;
  }

  async presentRows(rows) {
    const owners = await this.ownersByProject(rows.map((row) => row.id));
    return rows.map((row) => present(row, owners.get(row.id) || []));
  }

  async listAll() {
    const rows = await this.db()('project').orderBy('id', 'asc');
    return this.presentRows(rows);
  }

  async listForUser(user) {
    if (user.role === 'admin') {
      return this.listAll();
    }
    const ids = await this.db()('project_owner').where({ user_id: user.id }).pluck('project_id');
    if (!ids.length) {
      return [];
    }
    const rows = await this.db()('project').whereIn('id', ids).orderBy('id', 'asc');
    return this.presentRows(rows);
  }

  async findRaw(id) {
    return this.db()('project').where({ id }).first();
  }

  async isOwner(projectId, userId) {
    const row = await this.db()('project_owner')
      .where({ project_id: projectId, user_id: userId })
      .first();
    return Boolean(row);
  }

  async normalizeOwners(ownerIds) {
    const ids = [...new Set((ownerIds || []).map((item) => Number(item)).filter(Boolean))];
    if (!ids.length) {
      return [];
    }
    const rows = await this.db()('user').whereIn('id', ids).select('id');
    if (rows.length !== ids.length) {
      throw new Error('负责人不存在');
    }
    return ids;
  }

  readInput(input, { codeRequired }) {
    const name = String(input.name || '').trim();
    const description = String(input.description || '').trim();
    const driveFolderId = String(input.driveFolderId || '').trim();
    if (!name) {
      throw new Error('请填写项目名称');
    }
    const next = { name, description, driveFolderId };
    if (codeRequired) {
      const code = String(input.code || '').trim();
      if (!CODE_PATTERN.test(code)) {
        throw new Error('项目编码用小写字母、数字和中划线，且以字母开头');
      }
      next.code = code;
    }
    return next;
  }

  async create(input) {
    const fields = this.readInput(input, { codeRequired: true });
    const ownerIds = await this.normalizeOwners(input.ownerIds);
    const exists = await this.db()('project').where({ code: fields.code }).first();
    if (exists) {
      throw new Error('项目编码已存在');
    }
    const id = await this.db().transaction(async (trx) => {
      const [projectId] = await trx('project').insert({
        name: fields.name,
        code: fields.code,
        description: fields.description,
        drive_folder_id: fields.driveFolderId,
      });
      if (ownerIds.length) {
        await trx('project_owner').insert(ownerIds.map((userId) => ({
          project_id: projectId,
          user_id: userId,
        })));
      }
      return projectId;
    });
    const [project] = await this.presentRows([await this.findRaw(id)]);
    return project;
  }

  async update(id, input) {
    const current = await this.findRaw(id);
    if (!current) {
      throw new Error('项目不存在');
    }
    const fields = this.readInput(input, { codeRequired: false });
    const ownerIds = await this.normalizeOwners(input.ownerIds);
    await this.db().transaction(async (trx) => {
      await trx('project').where({ id }).update({
        name: fields.name,
        description: fields.description,
        drive_folder_id: fields.driveFolderId,
        updated_at: new Date(),
      });
      await trx('project_owner').where({ project_id: id }).del();
      if (ownerIds.length) {
        await trx('project_owner').insert(ownerIds.map((userId) => ({
          project_id: id,
          user_id: userId,
        })));
      }
    });
    const [project] = await this.presentRows([await this.findRaw(id)]);
    return project;
  }

  async removeDepartment(code) {
    const rag = app.services.ai.rag;
    await rag.qdrant.delete(rag.collection.name, {
      wait: true,
      filter: { must: [{ key: 'department', match: { value: code } }] },
    });
  }

  async remove(id) {
    const current = await this.findRaw(id);
    if (!current) {
      throw new Error('项目不存在');
    }
    try {
      await this.removeDepartment(current.code);
    } catch (error) {
      const message = String(error.message || '');
      if (!/not found|doesn't exist|Not found/i.test(message)) {
        throw new Error(message || '清理项目向量失败');
      }
    }
    await this.db().transaction(async (trx) => {
      await trx('project_owner').where({ project_id: id }).del();
      await trx('eval_case').where({ project_id: id }).del();
      await trx('thread_project').where({ project_id: id }).del();
      await trx('project').where({ id }).del();
    });
    fs.rmSync(path.resolve(process.cwd(), 'data/fixtures', current.code), {
      recursive: true,
      force: true,
    });
    return { id: Number(id) };
  }

  async saveScores(id, report) {
    await this.db()('project').where({ id }).update({
      recall_at_k: report.recallAtK,
      citation_accuracy: report.citationAccuracy,
      eval_top_k: report.topK,
      eval_accepted_at: new Date(),
      updated_at: new Date(),
    });
  }
};
