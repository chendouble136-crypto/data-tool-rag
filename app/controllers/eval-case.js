const { reject } = require('../services/reply');

module.exports = (app) => {
  const BaseController = require('@double2chen/double-core').Controller.Base(app);

  return class EvalCaseController extends BaseController {
    async list(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.params.projectId,
        );
        this.success(ctx, { cases: await app.services.evalCase.list(project.id) });
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async create(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.params.projectId,
        );
        this.success(ctx, await app.services.evalCase.create(project.id, ctx.request.body || {}));
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async update(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.params.projectId,
        );
        this.success(ctx, await app.services.evalCase.update(
          project.id,
          ctx.params.id,
          ctx.request.body || {},
        ));
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async publish(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.params.projectId,
        );
        this.success(ctx, await app.services.evalCase.publish(project.id, ctx.params.id));
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async remove(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.params.projectId,
        );
        this.success(ctx, await app.services.evalCase.remove(project.id, ctx.params.id));
      } catch (error) {
        reject(ctx, error.message);
      }
    }
  };
};
