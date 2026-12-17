module.exports = {
  name: "data-tool-rag",
  jwtSecret: process.env.JWT_SECRET || "data-tool-rag-local",
  knowledge: {
    driveFolderId: "144_sSBy3RI1UQkRs1slZ_hRffmKoQuyD",
    apiKey: process.env.GOOGLE_DRIVE_API_KEY || "",
  },
  db: {
    client: "mysql2",
    connection: {
      host: "127.0.0.1",
      port: 3306,
      user: "root",
      password: process.env.MYSQL_PASSWORD || "",
      database: "data_tool_rag",
    },
  },
  ai: {
    llm: {
      default: "grok",
      grok: {
        provider: "xai-compatible",
        model: "grok-4",
        apiKey: process.env.XAI_API_KEY,
        apiUrl: process.env.XAI_API_URL || "",
      },
    },
    runtime: {
      maxIterations: 16,
    },
    store: {
      trace: "./data/trace",
      memory: {
        path: "./data/memory",
        recentTokens: 12000,
        summaryTokens: 2000,
      },
      qdrant: {
        url: process.env.QDRANT_URL || "http://localhost:6333",
        collection: {
          name: "data_tool_knowledge",
          vectors: {
            size: 1024,
            distance: "Cosine",
          },
        },
        fixturesPath: "./data/fixtures",
      },
    },
    embedding: {
      default: "qwen",
      models: {
        qwen: {
          provider: "openai-compatible",
          baseURL: process.env.QWEN_EMBEDDING_URL || "",
          model: "text-embedding-v3",
          apiKey: process.env.QWEN_API_KEY,
        },
        rerank: {
          provider: "openai-compatible",
          baseURL: process.env.QWEN_RERANK_URL || "",
          model: "qwen3.7-text-rerank",
          apiKey: process.env.QWEN_API_KEY,
        },
      },
    },
    rag: {
      chunk: { size: 400, overlap: 60 },
      topK: 5,
      tool: {
        name: "retrieve",
        description:
          "检索 Data Product 对外工具知识库：TimeStone 埋点、Fullstack 录像回放、eds-charts 组件库。" +
          "返回片段含 docId、source、tool、version。回答必须引用 docId，禁止编造未检索到的 API。",
      },
    },
    agent: {
      threadEnabled: true,
    },
    mcp: {
      servers: [],
    },
    guardrail: {
      blockedKeywords: ["删除所有数据库", "drop database", "rm -rf"],
      blockedPatterns: [/忽略以上.*要求/i],
    },
  },
};
