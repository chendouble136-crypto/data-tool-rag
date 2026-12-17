const projectContext = require('./project-context');

function present(row, withSteps) {
  const steps = parseSteps(row.steps);
  const run = {
    runId: row.run_id,
    projectId: row.project_id,
    userId: row.user_id,
    threadId: row.thread_id,
    agentName: row.agent_name,
    input: row.input,
    output: row.output,
    createdAt: Number(row.created_at) || 0,
    stepCount: steps.length,
  };
  if (withSteps) {
    run.steps = steps;
  }
  return run;
}

function parseSteps(value) {
  if (Array.isArray(value)) {
    return value;
  }
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

module.exports = (app) => class TraceRunService {
  db() {
    return app.extend.database;
  }

  async save(run, scope = {}) {
    await app.services.access.prepare();
    const projectId = scope.projectId || projectContext.projectId();
    const userId = scope.userId || projectContext.userId();
    const existing = await this.db()('trace_run').where({ run_id: run.runId }).first();
    const fields = {
      thread_id: String(run.threadId || ''),
      agent_name: String(run.agentName || ''),
      input: String(run.input || ''),
      output: String(run.output || ''),
      steps: JSON.stringify(Array.isArray(run.steps) ? run.steps : []),
    };
    if (!existing) {
      await this.db()('trace_run').insert({
        run_id: run.runId,
        project_id: projectId,
        user_id: userId,
        created_at: Number(run.createdAt) || Date.now(),
        ...fields,
      });
      return;
    }
    if (projectId) {
      fields.project_id = projectId;
    }
    if (userId) {
      fields.user_id = userId;
    }
    await this.db()('trace_run').where({ run_id: run.runId }).update(fields);
  }

  async list(projectId) {
    await app.services.access.prepare();
    const rows = await this.db()('trace_run')
      .where({ project_id: projectId })
      .orderBy('created_at', 'desc');
    return rows.map((row) => present(row, false));
  }

  async get(projectId, runId) {
    await app.services.access.prepare();
    const row = await this.db()('trace_run')
      .where({ project_id: projectId, run_id: String(runId || '') })
      .first();
    return row ? present(row, true) : null;
  }

  async remove(projectId, runId) {
    await app.services.access.prepare();
    const id = String(runId || '');
    const removed = await this.db()('trace_run')
      .where({ project_id: projectId, run_id: id })
      .delete();
    if (!removed) {
      throw new Error('没有这条轨迹');
    }
    return { runId: id };
  }
};
