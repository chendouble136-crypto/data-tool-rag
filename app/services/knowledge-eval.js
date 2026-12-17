module.exports = (app) => {
  class KnowledgeEvalService {
    readAccepted(project) {
      if (project.recall_at_k == null || project.citation_accuracy == null) {
        return null;
      }
      return {
        topK: Number(project.eval_top_k) || 5,
        recallAtK: Number(project.recall_at_k),
        citationAccuracy: Number(project.citation_accuracy),
      };
    }

    async evaluate({ department, cases }) {
      const topK = Number(app.config.ai?.rag?.topK) || 5;
      const questions = cases || [];
      if (!questions.length) {
        throw new Error('这个项目还没有评测题');
      }
      const details = [];
      for (const item of questions) {
        const hits = await app.services.ai.rag.search({
          input: item.question,
          department,
          topK,
        });
        const found = new Map();
        (hits || []).forEach((hit) => {
          const docId = String(hit.docId || '');
          if (!docId) {
            return;
          }
          const content = String(hit.content || '');
          const previous = found.get(docId);
          found.set(docId, previous ? `${previous}\n${content}` : content);
        });
        const missingDocIds = item.docIds.filter((docId) => !found.has(docId));
        const missingTerms = item.terms.filter((term) => item.docIds.some((docId) => (
          !String(found.get(docId) || '').includes(term)
        )));
        const recalled = missingDocIds.length === 0;
        const cited = recalled && missingTerms.length === 0;
        details.push({
          id: item.id,
          question: item.question,
          recalled,
          cited,
          expectedDocIds: item.docIds,
          docIds: [...found.keys()],
          missingDocIds,
          terms: item.terms,
          missingTerms,
        });
      }
      const total = details.length;
      return {
        topK,
        total,
        recallAtK: details.filter((item) => item.recalled).length / total,
        citationAccuracy: details.filter((item) => item.cited).length / total,
        failed: details.filter((item) => !item.recalled || !item.cited),
        details,
      };
    }

    explainRegression(current, previous) {
      const percent = (value) => `${Math.round(value * 1000) / 10}%`;
      const previousText = previous
        ? `上次 Recall@${previous.topK} ${percent(previous.recallAtK)}，引用准确率 ${percent(previous.citationAccuracy)}`
        : '没有已通过的基线，本次必须全部命中';
      const failed = current.failed
        .map((item) => item.question)
        .join('；');
      return `标准问答回归未通过，已回滚。Recall@${current.topK} ${percent(current.recallAtK)}，引用准确率 ${percent(current.citationAccuracy)}。${previousText}。未通过：${failed || '无'}`;
    }

    regressed(current, previous) {
      if (current.recallAtK < 1 || current.citationAccuracy < 1) {
        return true;
      }
      if (!previous) {
        return false;
      }
      return (
        current.recallAtK < previous.recallAtK
        || current.citationAccuracy < previous.citationAccuracy
      );
    }
  }

  return new KnowledgeEvalService();
};
