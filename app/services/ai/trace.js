const projectContext = require('../project-context');

module.exports = (app) => {
  class TraceService {
    constructor() {
      this.activeRun = new Map();
      this.pending = new Map();
    }

    createRun({ input, agentName, threadId }) {
      const runId = crypto.randomUUID();
      const now = Date.now();
      const run = {
        runId,
        agentName,
        input,
        steps: [],
        createdAt: now,
        threadId,
      };
      this.activeRun.set(runId, run);
      return runId;
    }

    addRunStep(runId, step) {
      const run = this.activeRun.get(runId);
      if (!run) {
        return;
      }
      run.steps.push(step);
      this.persist(run);
    }

    load() {
      throw new Error('trace 已改为按项目从数据库读取');
    }

    loadAll() {
      throw new Error('trace 已改为按项目从数据库读取');
    }

    finalizeRun(runId, output) {
      const run = this.activeRun.get(runId);
      if (!run) {
        return;
      }
      run.output = output;
      this.persist(run);
      this.activeRun.delete(runId);
    }

    persist(run) {
      const snapshot = {
        runId: run.runId,
        agentName: run.agentName,
        input: run.input,
        output: run.output || '',
        steps: run.steps.slice(),
        threadId: run.threadId,
        createdAt: run.createdAt,
      };
      const scope = {
        projectId: projectContext.projectId(),
        userId: projectContext.userId(),
      };
      const previous = this.pending.get(run.runId) || Promise.resolve();
      const next = previous
        .catch(() => {})
        .then(() => app.services.traceRun.save(snapshot, scope));
      this.pending.set(run.runId, next);
    }
  }

  return new TraceService();
};
