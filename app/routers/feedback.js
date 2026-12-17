module.exports = (app, router) => {
  const FeedbackController = app.controllers.feedback;
  router.post(
    '/api/feedback',
    FeedbackController.submit.bind(FeedbackController),
  );
  router.get(
    '/api/feedback/records',
    FeedbackController.list.bind(FeedbackController),
  );
  router.get(
    '/api/feedback/stats',
    FeedbackController.stats.bind(FeedbackController),
  );
};