function present(row) {
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    nickname: row.nickname,
    createdAt: row.created_at,
  };
}

module.exports = (app) => class UserService {
  db() {
    return app.extend.database;
  }

  async list() {
    const rows = await this.db()('user').orderBy('id', 'asc');
    return rows.map(present);
  }

  async create({ username, password, role, nickname }) {
    const name = String(username || '').trim();
    const secret = String(password || '');
    const nextRole = role === 'admin' ? 'admin' : 'user';
    if (!name || !secret) {
      throw new Error('请填写账号和密码');
    }
    const exists = await this.db()('user').where({ username: name }).first();
    if (exists) {
      throw new Error('账号已存在');
    }
    const [id] = await this.db()('user').insert({
      username: name,
      password: secret,
      role: nextRole,
      nickname: String(nickname || '').trim() || name,
    });
    const row = await this.db()('user').where({ id }).first();
    return present(row);
  }

  async update(id, { nickname, role, password }) {
    const row = await this.db()('user').where({ id }).first();
    if (!row) {
      throw new Error('用户不存在');
    }
    const nextRole = role === 'admin' || role === 'user' ? role : row.role;
    if (row.role === 'admin' && nextRole !== 'admin') {
      const counted = await this.db()('user').where({ role: 'admin' }).count({ total: '*' }).first();
      if (Number(counted.total) <= 1) {
        throw new Error('至少保留一个管理员');
      }
    }
    const patch = {
      nickname: String(nickname || '').trim() || row.nickname,
      role: nextRole,
    };
    if (password) {
      patch.password = String(password);
    }
    await this.db()('user').where({ id }).update(patch);
    return present(await this.db()('user').where({ id }).first());
  }

  async remove(id, actorId) {
    if (Number(id) === Number(actorId)) {
      throw new Error('不能删除当前登录用户');
    }
    const row = await this.db()('user').where({ id }).first();
    if (!row) {
      throw new Error('用户不存在');
    }
    if (row.role === 'admin') {
      const counted = await this.db()('user').where({ role: 'admin' }).count({ total: '*' }).first();
      if (Number(counted.total) <= 1) {
        throw new Error('至少保留一个管理员');
      }
    }
    await this.db()('project_owner').where({ user_id: id }).del();
    await this.db()('user').where({ id }).del();
    return { id: Number(id) };
  }
};
