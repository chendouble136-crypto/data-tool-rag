const { reject } = require('../services/reply');

module.exports = (app) => {
  const BaseController = require('@double2chen/double-core').Controller.Base(app);

  return class TraceRunController extends BaseController {
    async list(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.query.projectId,
        );
        this.success(ctx, { traces: await app.services.traceRun.list(project.id) });
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async detail(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.query.projectId,
        );
        const run = await app.services.traceRun.get(project.id, ctx.params.runId);
        if (!run) {
          reject(ctx, '没有这条轨迹');
          return;
        }
        this.success(ctx, run);
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async remove(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.query.projectId,
        );
        this.success(ctx, await app.services.traceRun.remove(project.id, ctx.params.runId));
      } catch (error) {
        reject(ctx, error.message);
      }
    }
  };
};
