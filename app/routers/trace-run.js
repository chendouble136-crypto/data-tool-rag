module.exports = (app, router) => {
  const TraceRunController = app.controllers.traceRun;
  router.get(
    '/api/traces',
    TraceRunController.list.bind(TraceRunController),
  );
  router.get(
    '/api/traces/:runId',
    TraceRunController.detail.bind(TraceRunController),
  );
  router.delete(
    '/api/traces/:runId',
    TraceRunController.remove.bind(TraceRunController),
  );
};
