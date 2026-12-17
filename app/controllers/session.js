const { reject } = require('../services/reply');

module.exports = (app) => {
  const BaseController = require('@double2chen/double-core').Controller.Base(app);

  return class SessionController extends BaseController {
    async list(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.query.projectId,
        );
        this.success(ctx, { threads: await app.services.threadProject.list(project.id) });
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async bind(ctx) {
      try {
        const body = ctx.request.body || {};
        const { project, user } = await app.services.access.assertProject(
          ctx.state.userId,
          body.projectId,
        );
        this.success(ctx, await app.services.threadProject.bind({
          threadId: body.threadId,
          projectId: project.id,
          userId: user.id,
        }));
      } catch (error) {
        reject(ctx, error.message);
      }
    }
  };
};
