const { reject } = require('../services/reply');

module.exports = (app) => {
  const BaseController = require('@double2chen/double-core').Controller.Base(app);

  return class ProjectController extends BaseController {
    async list(ctx) {
      try {
        const user = await app.services.access.actor(ctx.state.userId);
        this.success(ctx, { projects: await app.services.project.listForUser(user) });
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async create(ctx) {
      try {
        await app.services.access.assertAdmin(ctx.state.userId);
        this.success(ctx, await app.services.project.create(ctx.request.body || {}));
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async update(ctx) {
      try {
        await app.services.access.assertAdmin(ctx.state.userId);
        this.success(ctx, await app.services.project.update(ctx.params.id, ctx.request.body || {}));
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async remove(ctx) {
      try {
        await app.services.access.assertAdmin(ctx.state.userId);
        this.success(ctx, await app.services.project.remove(ctx.params.id));
      } catch (error) {
        reject(ctx, error.message);
      }
    }
  };
};
