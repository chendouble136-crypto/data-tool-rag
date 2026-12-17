module.exports = (app, router) => {
  const EvalCaseController = app.controllers.evalCase;
  router.get(
    '/api/projects/:projectId/cases',
    EvalCaseController.list.bind(EvalCaseController),
  );
  router.post(
    '/api/projects/:projectId/cases',
    EvalCaseController.create.bind(EvalCaseController),
  );
  router.post(
    '/api/projects/:projectId/cases/:id/publish',
    EvalCaseController.publish.bind(EvalCaseController),
  );
  router.put(
    '/api/projects/:projectId/cases/:id',
    EvalCaseController.update.bind(EvalCaseController),
  );
  router.delete(
    '/api/projects/:projectId/cases/:id',
    EvalCaseController.remove.bind(EvalCaseController),
  );
};
