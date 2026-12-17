module.exports = (app, router) => {
  const UserController = app.controllers.user;
  router.get('/api/users', UserController.list.bind(UserController));
  router.post('/api/users', UserController.create.bind(UserController));
  router.put('/api/users/:id', UserController.update.bind(UserController));
  router.delete('/api/users/:id', UserController.remove.bind(UserController));
};
