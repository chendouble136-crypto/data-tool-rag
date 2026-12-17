module.exports = (app, router) => {
  const KnowledgeController = app.controllers.knowledge;
  router.get(
    '/api/knowledge/documents',
    KnowledgeController.documents.bind(KnowledgeController),
  );
  router.post(
    '/api/knowledge/documents',
    KnowledgeController.upload.bind(KnowledgeController),
  );
  router.delete(
    '/api/knowledge/documents/:docId',
    KnowledgeController.removeDocument.bind(KnowledgeController),
  );
  router.post(
    '/api/knowledge/sync',
    KnowledgeController.sync.bind(KnowledgeController),
  );
};
