const local = require('./config.local');

module.exports = {
  ...local,
  ai: {
    ...local.ai,
    llm: {
      ...local.ai.llm,
      grok: {
        ...local.ai.llm.grok,
        apiKey: process.env.XAI_API_KEY,
      },
    },
  },
};