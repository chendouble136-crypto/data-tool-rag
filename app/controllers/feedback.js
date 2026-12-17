const { reject } = require('../services/reply');

module.exports = (app) => {
  const BaseController = require('@double2chen/double-core').Controller.Base(app);

  return class FeedbackController extends BaseController {
    async submit(ctx) {
      try {
        const body = ctx.request.body || {};
        let projectId = null;
        if (body.projectId) {
          const { project } = await app.services.access.assertProject(
            ctx.state.userId,
            body.projectId,
          );
          projectId = project.id;
        }
        const data = await app.services.feedback.record({
          type: body.type,
          question: body.question,
          answer: body.answer,
          threadId: body.threadId,
          runId: body.runId,
          projectId,
          userId: ctx.state.userId,
        });
        this.success(ctx, data);
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async list(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.query.projectId,
        );
        const records = await app.services.feedback.list({
          projectId: project.id,
          type: ctx.query.type,
          question: ctx.query.question,
        });
        this.success(ctx, { records });
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async stats(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.query.projectId,
        );
        this.success(ctx, await app.services.feedback.stats(project.id));
      } catch (error) {
        reject(ctx, error.message);
      }
    }
  };
};
