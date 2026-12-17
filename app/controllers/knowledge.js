const fs = require('fs');
const path = require('path');
const { reject } = require('../services/reply');

const coreDir = path.dirname(require.resolve('@double2chen/double-core/package.json'));
const formidable = require(require.resolve('formidable', { paths: [coreDir] }));

function fieldValue(fields, name) {
  const value = fields?.[name];
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function readUpload(req) {
  const form = formidable({
    maxFileSize: 20 * 1024 * 1024,
    multiples: false,
  });
  return new Promise((resolve, rejectUpload) => {
    form.parse(req, (error, fields, files) => {
      if (error) {
        rejectUpload(error);
        return;
      }
      const uploaded = files?.file;
      const file = Array.isArray(uploaded) ? uploaded[0] : uploaded;
      if (!file?.filepath) {
        rejectUpload(new Error('请选择文件'));
        return;
      }
      resolve({
        fileName: file.originalFilename || file.newFilename,
        buffer: fs.readFileSync(file.filepath),
        projectId: fieldValue(fields, 'projectId'),
      });
    });
  });
}

module.exports = (app) => {
  const BaseController = require('@double2chen/double-core').Controller.Base(app);

  return class KnowledgeController extends BaseController {
    async documents(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.query.projectId,
        );
        const listed = await app.services.ai.rag.listDocuments();
        const documents = (listed.documents || [])
          .filter((item) => item.department === project.code)
          .map((item) => ({
            docId: item.docId,
            source: item.source,
            department: item.department,
            chunkCount: item.chunkCount,
            chunks: (item.chunks || []).map((chunk) => ({
              chunkIndex: chunk.chunkIndex,
              content: chunk.content,
            })),
          }));
        this.success(ctx, { documents });
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async upload(ctx) {
      try {
        const upload = await readUpload(ctx.req);
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          upload.projectId,
        );
        const result = await app.services.ai.rag.ingestUpload({
          fileName: upload.fileName,
          buffer: upload.buffer,
          department: project.code,
        });
        this.success(ctx, result);
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async removeDocument(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          ctx.query.projectId,
        );
        const listed = await app.services.ai.rag.listDocuments();
        const found = (listed.documents || []).find(
          (item) => item.docId === ctx.params.docId && item.department === project.code,
        );
        if (!found) {
          reject(ctx, '文档不存在');
          return;
        }
        await app.services.knowledgeSync.removeProjectDocument(ctx.params.docId, project.code);
        this.success(ctx, { docId: ctx.params.docId });
      } catch (error) {
        reject(ctx, error.message);
      }
    }

    async sync(ctx) {
      try {
        const { project } = await app.services.access.assertProject(
          ctx.state.userId,
          (ctx.request.body || {}).projectId,
        );
        this.success(ctx, await app.services.knowledgeSync.sync({ project }));
      } catch (error) {
        ctx.status = 200;
        ctx.body = {
          success: false,
          code: 50000,
          message: error.message || '知识库同步失败',
          data: error.report ? { eval: error.report } : undefined,
        };
      }
    }
  };
};
