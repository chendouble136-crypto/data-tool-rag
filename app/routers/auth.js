module.exports = (app, router) => {
  const AuthController = app.controllers.auth;
  router.post('/api/auth/login', AuthController.login.bind(AuthController));
  router.post('/api/auth/logout', AuthController.logout.bind(AuthController));
  router.get('/api/auth/me', AuthController.me.bind(AuthController));
};
