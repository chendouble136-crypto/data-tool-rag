const projectContext = require('../services/project-context');

module.exports = (app) => {
  const whiteList = ['/api/auth/login', '/api/auth/logout'];

  return async (ctx, next) => {
    if (!ctx.path.startsWith('/api/') || whiteList.includes(ctx.path)) {
      await next();
      return;
    }

    const token = ctx.cookies.get('token', { signed: false });
    const payload = token ? app.services.auth.read(token) : null;
    if (!payload || !payload.id) {
      ctx.cookies.set('token', '', {
        expires: new Date(0),
        path: '/',
        httpOnly: true,
        signed: false,
        overwrite: true,
      });
      ctx.status = 401;
      ctx.body = {
        success: false,
        code: 401,
        message: '请重新登录',
      };
      return;
    }

    ctx.state.userId = payload.id;
    await app.services.ai.checkpoint.prepare();
    if (ctx.path.startsWith('/api/ai/trace')) {
      const row = await app.services.auth.findById(payload.id);
      if (!row || row.role !== 'admin') {
        ctx.status = 403;
        ctx.body = {
          success: false,
          code: 403,
          message: '没有权限',
        };
        return;
      }
    }

    const projectId = ctx.query?.projectId || ctx.request.body?.projectId;
    if (projectId && ctx.path.startsWith('/api/ai/agent')) {
      try {
        const { project } = await app.services.access.assertProject(payload.id, projectId);
        await projectContext.run({
          department: project.code,
          projectId: project.id,
          userId: payload.id,
        }, next);
      } catch (error) {
        ctx.status = 200;
        ctx.body = {
          success: false,
          code: 50000,
          message: error.message || '没有权限',
        };
      }
      return;
    }

    await next();
  };
};
