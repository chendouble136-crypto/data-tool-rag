const projectContext = require('../../services/project-context');

module.exports = (app) => {
  const ragConfig = app.config.ai.rag;
  const { name, description } = ragConfig.tool;
  const { topK: TOP_K } = ragConfig;
  return {
    name: name || 'retrieve',
    description: description || '从私有知识库检索相关片段；回答必须引用返回的 docId',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query for the private knowledge base',
        },
        topK: {
          type: 'number',
          description: 'Search result limit for the private knowledge base',
        },
      },
      required: ['query'],
    },
    execute: async function execute(input) {
      const { query, topK = TOP_K } = input;
      const department = projectContext.department();
      return app.services.ai.rag.search({
        input: query,
        topK,
        ...(department ? { department } : {}),
      });
    },
  };
};
