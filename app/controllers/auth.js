module.exports = (app) => {
  const BaseController = require('@double2chen/double-core').Controller.Base(app);

  function cookieOptions(expires) {
    return {
      expires,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      overwrite: true,
      signed: false,
    };
  }

  return class AuthController extends BaseController {
    async login(ctx) {
      const { username, password } = ctx.request.body || {};
      if (!username || !password) {
        ctx.status = 200;
        ctx.body = {
          success: false,
          code: 50000,
          message: '请输入账号和密码',
        };
        return;
      }

      const row = await app.services.auth.findByUsernameAndPassword(
        String(username),
        String(password),
      );
      if (!row) {
        ctx.status = 200;
        ctx.body = {
          success: false,
          code: 50000,
          message: '账号或密码错误',
        };
        return;
      }

      const token = app.services.auth.sign(row);
      const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
      ctx.cookies.set('token', token, cookieOptions(expires));
      this.success(ctx, app.services.auth.toPublic(row));
    }

    async logout(ctx) {
      ctx.cookies.set('token', '', cookieOptions(new Date(0)));
      this.success(ctx, {});
    }

    async me(ctx) {
      const row = await app.services.auth.findById(ctx.state.userId);
      if (!row) {
        ctx.status = 401;
        ctx.body = {
          success: false,
          code: 401,
          message: '请重新登录',
        };
        return;
      }
      this.success(ctx, app.services.auth.toPublic(row));
    }
  };
};
