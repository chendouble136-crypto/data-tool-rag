const fs = require('fs');
const os = require('os');
const path = require('path');

const KEEP_EXT = new Set(['.pdf', '.docx', '.html', '.htm', '.txt', '.md']);

module.exports = (app) => {
  class KnowledgeSyncService {
    fixturesDir(code) {
      return path.resolve(process.cwd(), 'data/fixtures', code);
    }

    snapshotDir(code) {
      return path.join(os.tmpdir(), 'data-tool-rag-fixtures', code);
    }

    copyFixtures(from, to) {
      fs.rmSync(to, { recursive: true, force: true });
      fs.mkdirSync(to, { recursive: true });
      if (!fs.existsSync(from)) {
        return;
      }
      fs.readdirSync(from).forEach((name) => {
        const source = path.join(from, name);
        if (!fs.statSync(source).isFile()) {
          return;
        }
        fs.copyFileSync(source, path.join(to, name));
      });
    }

    dropOtherProjectFiles(dir, projectName) {
      const needle = String(projectName || '').trim().toLowerCase();
      if (!needle) {
        throw new Error('项目名不能为空');
      }
      const dropped = [];
      this.listFiles(dir).forEach((name) => {
        if (name.toLowerCase().includes(needle)) {
          return;
        }
        fs.rmSync(path.join(dir, name), { force: true });
        dropped.push(name);
      });
      return dropped;
    }

    async pruneDepartment(department, keptDocIds) {
      const listed = await app.services.ai.rag.listDocuments();
      const keep = new Set(keptDocIds);
      const documents = listed.documents || [];
      for (const item of documents) {
        if (item.department !== department || !item.docId || keep.has(item.docId)) {
          continue;
        }
        await this.removeProjectDocument(item.docId, department);
      }
    }

    listFiles(dir) {
      if (!fs.existsSync(dir)) {
        return [];
      }
      return fs.readdirSync(dir).filter((name) => {
        const full = path.join(dir, name);
        return fs.statSync(full).isFile() && KEEP_EXT.has(path.extname(name).toLowerCase());
      });
    }

    async ingestDir(dir, department) {
      const files = this.listFiles(dir);
      if (!files.length) {
        throw new Error('没有可灌库的文档');
      }
      await app.services.ai.rag.ensureCollection();
      const documents = [];
      for (const file of files) {
        documents.push(await app.services.ai.rag.writeDocument({
          fixturesDir: dir,
          file,
          department,
        }));
      }
      return { documents };
    }

    async removeProjectDocument(docId, department) {
      const rag = app.services.ai.rag;
      await rag.qdrant.delete(rag.collection.name, {
        wait: true,
        filter: {
          must: [
            { key: 'doc_id', match: { value: docId } },
            { key: 'department', match: { value: department } },
          ],
        },
      });
    }

    async rollback(snapshot, dir, failedIngest, department) {
      this.copyFixtures(snapshot, dir);
      const restored = await this.ingestDir(dir, department);
      const kept = new Set((restored.documents || []).map((item) => item.docId));
      const failedIds = (failedIngest?.documents || []).map((item) => item.docId);
      for (const docId of failedIds) {
        if (docId && !kept.has(docId)) {
          await this.removeProjectDocument(docId, department);
        }
      }
    }

    async sync({ project }) {
      if (!project.drive_folder_id) {
        throw new Error('这个项目还没有配置 Google Drive 文件夹');
      }
      const active = await app.services.evalCase.active(project.id);
      if (!active) {
        throw new Error('这个项目还没有生效的评测题，不能灌库');
      }
      const cases = [active];
      const dir = this.fixturesDir(project.code);
      const snapshot = this.snapshotDir(project.code);
      this.copyFixtures(dir, snapshot);
      let ingest = null;
      let indexed = false;
      try {
        const pulled = await app.services.driveFixtures.pull(dir, project.drive_folder_id);
        indexed = true;
        const dropped = this.dropOtherProjectFiles(dir, project.name);
        if (dropped.length) {
          const droppedNames = new Set(dropped);
          pulled.files = (pulled.files || []).filter((item) => !droppedNames.has(item.name));
        }
        if (!this.listFiles(dir).length) {
          throw new Error('Drive 文件夹里没有当前项目的文档');
        }
        ingest = await this.ingestDir(dir, project.code);
        await this.pruneDepartment(
          project.code,
          (ingest.documents || []).map((item) => item.docId),
        );
        const documents = ingest.documents || [];
        if (documents.length && documents.every((item) => item.skipped)) {
          return {
            pulled,
            ingest,
            skipped: true,
            syncedAt: new Date().toISOString(),
          };
        }
        const report = await app.services.knowledgeEval.evaluate({
          department: project.code,
          cases,
        });
        const previous = app.services.knowledgeEval.readAccepted(project);
        if (app.services.knowledgeEval.regressed(report, previous)) {
          const failed = new Error(app.services.knowledgeEval.explainRegression(report, previous));
          failed.report = report;
          throw failed;
        }
        await app.services.project.saveScores(project.id, report);
        return {
          pulled,
          ingest,
          eval: report,
          syncedAt: new Date().toISOString(),
        };
      } catch (error) {
        try {
          if (indexed) {
            await this.rollback(snapshot, dir, ingest, project.code);
          } else {
            this.copyFixtures(snapshot, dir);
          }
        } catch (rollbackError) {
          const wrapped = new Error(`${error.message}；回滚失败：${rollbackError.message}`);
          wrapped.report = error.report;
          throw wrapped;
        }
        if (!String(error.message).includes('已回滚')) {
          error.message = `${error.message}。这次结果没有发布，知识库已回滚到同步前`;
        }
        throw error;
      }
    }
  }

  return new KnowledgeSyncService();
};
