module.exports = (app, router) => {
  const SessionController = app.controllers.session;
  router.get('/api/sessions', SessionController.list.bind(SessionController));
  router.post('/api/sessions/bind', SessionController.bind.bind(SessionController));
};
