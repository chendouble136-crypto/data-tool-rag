const { AsyncLocalStorage } = require('async_hooks');

const storage = new AsyncLocalStorage();

function run(store, fn) {
  return storage.run(store, fn);
}

function current() {
  return storage.getStore() || null;
}

function department() {
  const store = current();
  return store && store.department ? String(store.department) : '';
}

function projectId() {
  const id = Number(current()?.projectId);
  return id || null;
}

function userId() {
  const id = Number(current()?.userId);
  return id || null;
}

module.exports = { run, department, projectId, userId };
