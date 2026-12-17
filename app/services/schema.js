const fs = require('fs');
const path = require('path');

const SEED_CASES = [
  {
    question: 'eds-charts LineChart 的 yAxis 怎么配？',
    docIds: ['eds-charts-line-v3'],
    terms: ['yField', 'yAxis'],
  },
  {
    question: 'eds-charts 3.2 LineChart 的 smooth 默认值是什么？',
    docIds: ['eds-charts-changelog-3-2'],
    terms: ['smooth', 'legacyColorPalette'],
  },
  {
    question: 'TimeStone page_view 有哪些必填字段？',
    docIds: ['timestone-onboard-v2'],
    terms: ['pageId', 'userId', 'timestamp'],
  },
  {
    question: '埋点 track_error 飙高怎么处理？',
    docIds: ['timestone-faq-track-error'],
    terms: ['flushInterval', 'track_error'],
  },
  {
    question: 'Fullstack 录像黑屏要查哪些日志？',
    docIds: ['fullstack-replay-guide'],
    terms: ['sessionId', 'FS_AUTH_401'],
  },
];

let pending = null;

async function keepOnePublished(db) {
  const rows = await db('eval_case')
    .whereNotNull('published_at')
    .select('id', 'project_id')
    .orderBy('published_at', 'desc')
    .orderBy('id', 'desc');
  const keep = new Set();
  const drop = [];
  rows.forEach((row) => {
    if (keep.has(row.project_id)) {
      drop.push(row.id);
    } else {
      keep.add(row.project_id);
    }
  });
  if (drop.length) {
    await db('eval_case').whereIn('id', drop).update({ published_at: null });
  }
}

async function migrate(app) {
  const db = app.extend.database;
  const fresh = !(await db.schema.hasTable('project'));
  if (fresh) {
    await db.schema.createTable('project', (table) => {
      table.increments('id');
      table.string('name', 128).notNullable();
      table.string('code', 64).notNullable().unique();
      table.string('description', 512).notNullable().defaultTo('');
      table.string('drive_folder_id', 128).notNullable().defaultTo('');
      table.decimal('recall_at_k', 6, 4).nullable();
      table.decimal('citation_accuracy', 6, 4).nullable();
      table.integer('eval_top_k').nullable();
      table.dateTime('eval_accepted_at').nullable();
      table.timestamp('created_at').defaultTo(db.fn.now());
      table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (!(await db.schema.hasTable('project_owner'))) {
    await db.schema.createTable('project_owner', (table) => {
      table.integer('project_id').unsigned().notNullable();
      table.integer('user_id').unsigned().notNullable();
      table.primary(['project_id', 'user_id']);
    });
  }
  if (!(await db.schema.hasTable('eval_case'))) {
    await db.schema.createTable('eval_case', (table) => {
      table.increments('id');
      table.integer('project_id').unsigned().notNullable().index();
      table.string('question', 512).notNullable();
      table.text('doc_ids').notNullable();
      table.text('terms').notNullable();
      table.dateTime('published_at').nullable();
      table.timestamp('created_at').defaultTo(db.fn.now());
      table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (await db.schema.hasTable('eval_case') && !(await db.schema.hasColumn('eval_case', 'published_at'))) {
    await db.schema.alterTable('eval_case', (table) => {
      table.dateTime('published_at').nullable();
    });
    await db('eval_case').whereNull('published_at').update({ published_at: db.fn.now() });
  }
  await keepOnePublished(db);
  if (!(await db.schema.hasTable('feedback'))) {
    await db.schema.createTable('feedback', (table) => {
      table.increments('id');
      table.integer('project_id').unsigned().nullable().index();
      table.integer('user_id').unsigned().nullable();
      table.string('thread_id', 64).notNullable().defaultTo('');
      table.string('run_id', 64).notNullable().defaultTo('');
      table.string('type', 16).notNullable();
      table.specificType('question', 'mediumtext').notNullable();
      table.specificType('answer', 'mediumtext').notNullable();
      table.timestamp('created_at').defaultTo(db.fn.now());
    });
    await importFeedback(app);
  }
  if (!(await db.schema.hasTable('trace_run'))) {
    await db.schema.createTable('trace_run', (table) => {
      table.string('run_id', 64).primary();
      table.integer('project_id').unsigned().nullable().index();
      table.integer('user_id').unsigned().nullable();
      table.string('thread_id', 64).notNullable().defaultTo('').index();
      table.string('agent_name', 128).notNullable().defaultTo('');
      table.specificType('input', 'mediumtext').notNullable();
      table.specificType('output', 'mediumtext').notNullable();
      table.specificType('steps', 'mediumtext').notNullable();
      table.bigInteger('created_at').notNullable();
    });
  }
  if (!(await db.schema.hasTable('checkpoint'))) {
    await db.schema.createTable('checkpoint', (table) => {
      table.string('thread_id', 64).primary();
      table.specificType('payload', 'mediumtext').notNullable();
      table.bigInteger('updated_at').notNullable();
    });
  }
  if (!(await db.schema.hasTable('thread_project'))) {
    await db.schema.createTable('thread_project', (table) => {
      table.string('thread_id', 64).primary();
      table.integer('project_id').unsigned().notNullable().index();
      table.integer('user_id').unsigned().notNullable();
      table.timestamp('updated_at').defaultTo(db.fn.now());
    });
  }
  if (fresh) {
    await seed(app);
  }
  await importTraceFiles(app);
  await importCheckpoints(app);
}

async function seed(app) {
  const db = app.extend.database;
  const admin = await db('user').where({ role: 'admin' }).orderBy('id', 'asc').first();
  const folderId = String(app.config.knowledge?.driveFolderId || '');
  const [projectId] = await db('project').insert({
    name: 'Data Product',
    code: 'data-product',
    description: 'TimeStone、Fullstack 录像回放、eds-charts',
    drive_folder_id: folderId,
    recall_at_k: 1,
    citation_accuracy: 1,
    eval_top_k: 5,
    eval_accepted_at: new Date(),
  });
  if (admin) {
    await db('project_owner').insert({
      project_id: projectId,
      user_id: admin.id,
    });
  }
  await db('eval_case').insert(SEED_CASES.map((item) => ({
    project_id: projectId,
    question: item.question,
    doc_ids: JSON.stringify(item.docIds),
    terms: JSON.stringify(item.terms),
  })));
}

async function importTraceFiles(app) {
  const dir = path.resolve(process.cwd(), app.config.ai?.store?.trace || './data/trace');
  if (!fs.existsSync(dir)) {
    return;
  }
  const db = app.extend.database;
  const links = await db('thread_project').select('thread_id', 'project_id', 'user_id');
  const byThread = new Map(links.map((row) => [row.thread_id, row]));
  const names = fs.readdirSync(dir).filter((name) => name.endsWith('.json'));
  for (const name of names) {
    let run;
    try {
      run = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
    } catch (error) {
      continue;
    }
    if (!run?.runId) {
      continue;
    }
    const exists = await db('trace_run').where({ run_id: run.runId }).first();
    if (exists) {
      continue;
    }
    const link = byThread.get(String(run.threadId || ''));
    await db('trace_run').insert({
      run_id: run.runId,
      project_id: link ? link.project_id : null,
      user_id: link ? link.user_id : null,
      thread_id: String(run.threadId || ''),
      agent_name: String(run.agentName || ''),
      input: String(run.input || ''),
      output: String(run.output || ''),
      steps: JSON.stringify(Array.isArray(run.steps) ? run.steps : []),
      created_at: Number(run.createdAt) || Date.now(),
    });
  }
}

async function importCheckpoints(app) {
  const configured = app.config.ai?.store?.memory?.path || './data/memory';
  const dir = path.isAbsolute(configured)
    ? configured
    : path.join(process.cwd(), configured);
  if (!fs.existsSync(dir)) {
    return;
  }
  const db = app.extend.database;
  const files = fs.readdirSync(dir).filter((file) => file.endsWith('.json'));
  for (const file of files) {
    let checkpoint;
    try {
      checkpoint = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    } catch (error) {
      continue;
    }
    const threadId = String(checkpoint?.threadId || path.basename(file, '.json'));
    if (!threadId) {
      continue;
    }
    const exists = await db('checkpoint').where({ thread_id: threadId }).first();
    if (exists) {
      continue;
    }
    checkpoint.threadId = threadId;
    await db('checkpoint').insert({
      thread_id: threadId,
      payload: JSON.stringify(checkpoint),
      updated_at: Number(checkpoint.updatedAt) || Date.now(),
    });
  }
}

async function importFeedback(app) {
  const file = path.join(process.cwd(), 'data/feedback/events.jsonl');
  if (!fs.existsSync(file)) {
    return;
  }
  const db = app.extend.database;
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean);
  for (const line of lines) {
    let event;
    try {
      event = JSON.parse(line);
    } catch (error) {
      continue;
    }
    if (!event?.type || !event.question) {
      continue;
    }
    await db('feedback').insert({
      project_id: event.projectId || null,
      thread_id: String(event.threadId || ''),
      run_id: String(event.runId || ''),
      type: String(event.type),
      question: String(event.question),
      answer: String(event.answer || ''),
      created_at: event.createdAt ? new Date(event.createdAt) : new Date(),
    });
  }
}

function ensureSchema(app) {
  if (!pending) {
    pending = migrate(app).catch((error) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}

module.exports = { ensureSchema };
