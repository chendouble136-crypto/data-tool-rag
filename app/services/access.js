const { ensureSchema } = require('./schema');

module.exports = (app) => class AccessService {
  async prepare() {
    await ensureSchema(app);
  }

  async actor(userId) {
    await this.prepare();
    const user = await app.extend.database('user').where({ id: userId }).first();
    if (!user) {
      throw new Error('请重新登录');
    }
    return user;
  }

  async assertAdmin(userId) {
    const user = await this.actor(userId);
    if (user.role !== 'admin') {
      throw new Error('没有权限');
    }
    return user;
  }

  async assertProject(userId, projectId) {
    const user = await this.actor(userId);
    const id = Number(projectId);
    if (!id) {
      throw new Error('请选择项目');
    }
    const project = await app.services.project.findRaw(id);
    if (!project) {
      throw new Error('项目不存在');
    }
    if (user.role !== 'admin') {
      const owns = await app.services.project.isOwner(project.id, user.id);
      if (!owns) {
        throw new Error('没有权限');
      }
    }
    return { user, project };
  }
};
