module.exports = (app, router) => {
  const ProjectController = app.controllers.project;
  router.get('/api/projects', ProjectController.list.bind(ProjectController));
  router.post('/api/projects', ProjectController.create.bind(ProjectController));
  router.put('/api/projects/:id', ProjectController.update.bind(ProjectController));
  router.delete('/api/projects/:id', ProjectController.remove.bind(ProjectController));
};
