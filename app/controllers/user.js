const { reject } = require('../services/reply');

module.exports = (app) => {
  const BaseController = require('@double2chen/double-core').Controller.Base(app);

  return class UserController extends BaseController {
    async list(ctx) {
      try {
        await app.services.access.assertAdmin(ctx.state.userId);
        this.success(ctx, { users: await app.services.user.list() });
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async create(ctx) {
      try {
        await app.services.access.assertAdmin(ctx.state.userId);
        this.success(ctx, await app.services.user.create(ctx.request.body || {}));
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async update(ctx) {
      try {
        await app.services.access.assertAdmin(ctx.state.userId);
        this.success(ctx, await app.services.user.update(ctx.params.id, ctx.request.body || {}));
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async remove(ctx) {
      try {
        await app.services.access.assertAdmin(ctx.state.userId);
        this.success(ctx, await app.services.user.remove(ctx.params.id, ctx.state.userId));
      } catch (error) {
        reject(ctx, error.message);
      }
    }
  };
};
