const fs = require('fs');
const path = require('path');

const DRIVE_FILES = 'https://www.googleapis.com/drive/v3/files';

const EXPORTS = {
  'application/vnd.google-apps.document': { mime: 'text/markdown', ext: '.md' },
  'application/vnd.google-apps.spreadsheet': { mime: 'text/csv', ext: '.txt' },
  'application/vnd.google-apps.presentation': { mime: 'text/plain', ext: '.txt' },
};

const KEEP_EXT = new Set(['.pdf', '.docx', '.html', '.htm', '.txt', '.md']);

function safeName(name) {
  const base = path.basename(String(name || 'untitled')).replace(/[\\/]/g, '_').trim();
  return base || 'untitled';
}

function withExtension(name, ext) {
  const current = path.extname(name).toLowerCase();
  if (current === ext) {
    return name;
  }
  return `${current ? name.slice(0, -current.length) : name}${ext}`;
}

async function readBody(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch (error) {
    return { error: { message: text.slice(0, 200) } };
  }
}

function apiUrl(pathname, apiKey, params) {
  const url = new URL(pathname);
  url.searchParams.set('key', apiKey);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, value);
    }
  });
  return url;
}

async function driveJson(url) {
  const response = await fetch(url);
  const body = await readBody(response);
  if (!response.ok) {
    throw new Error(body.error?.message || `Google Drive 请求失败 (${response.status})`);
  }
  return body;
}

async function driveBuffer(url) {
  const response = await fetch(url);
  if (!response.ok) {
    const body = await readBody(response);
    throw new Error(body.error?.message || `下载失败 (${response.status})`);
  }
  return Buffer.from(await response.arrayBuffer());
}

module.exports = (app) => {
  class DriveFixturesService {
    apiKey() {
      const apiKey = String(app.config.knowledge?.apiKey || '').trim();
      if (!apiKey) {
        throw new Error('缺少 GOOGLE_DRIVE_API_KEY。请把 API Key 填到 .env 后重启服务。');
      }
      return apiKey;
    }

    async listChildren(apiKey, folderId) {
      const files = [];
      let pageToken = '';
      do {
        const page = await driveJson(apiUrl(DRIVE_FILES, apiKey, {
          q: `'${folderId}' in parents and trashed = false`,
          fields: 'nextPageToken,files(id,name,mimeType,shortcutDetails(targetId,targetMimeType))',
          pageSize: '100',
          pageToken,
        }));
        files.push(...(page.files || []));
        pageToken = page.nextPageToken || '';
      } while (pageToken);
      return files;
    }

    async collect(apiKey, folderId, prefix, into) {
      const children = await this.listChildren(apiKey, folderId);
      for (const child of children) {
        let file = child;
        if (child.mimeType === 'application/vnd.google-apps.shortcut') {
          const targetId = child.shortcutDetails?.targetId;
          if (!targetId) {
            continue;
          }
          file = {
            ...child,
            id: targetId,
            mimeType: child.shortcutDetails.targetMimeType,
          };
        }
        const name = prefix ? `${prefix}__${safeName(file.name)}` : safeName(file.name);
        if (file.mimeType === 'application/vnd.google-apps.folder') {
          await this.collect(apiKey, file.id, name, into);
          continue;
        }
        into.push({ ...file, name });
      }
    }

    async downloadOne(apiKey, file) {
      const exported = EXPORTS[file.mimeType];
      if (exported) {
        const url = apiUrl(`${DRIVE_FILES}/${file.id}/export`, apiKey, {
          mimeType: exported.mime,
        });
        try {
          return {
            name: withExtension(file.name, exported.ext),
            data: await driveBuffer(url),
          };
        } catch (error) {
          url.searchParams.set('mimeType', 'text/plain');
          return {
            name: withExtension(file.name, '.txt'),
            data: await driveBuffer(url),
          };
        }
      }
      const ext = path.extname(file.name).toLowerCase();
      if (!KEEP_EXT.has(ext)) {
        return null;
      }
      return {
        name: file.name,
        data: await driveBuffer(apiUrl(`${DRIVE_FILES}/${file.id}`, apiKey, { alt: 'media' })),
      };
    }

    async pull(fixturesDir, folderId = app.config.knowledge?.driveFolderId) {
      if (!folderId) {
        throw new Error('未配置 Google Drive 文件夹');
      }
      const apiKey = this.apiKey();
      const found = [];
      await this.collect(apiKey, folderId, '', found);
      const downloaded = [];
      const used = new Set();
      for (const file of found) {
        const item = await this.downloadOne(apiKey, file);
        if (!item || !item.data.length) {
          continue;
        }
        let name = item.name;
        if (used.has(name)) {
          const ext = path.extname(name);
          name = `${name.slice(0, name.length - ext.length)}__${file.id.slice(0, 6)}${ext}`;
        }
        used.add(name);
        downloaded.push({ name, data: item.data, id: file.id });
      }
      if (!downloaded.length) {
        throw new Error('Drive 文件夹里没有可灌库的文档。请确认文件夹已设为任何人可查看，且 API Key 已启用 Drive API。');
      }

      fs.mkdirSync(fixturesDir, { recursive: true });
      const tmpDir = path.join(fixturesDir, '.drive-tmp');
      fs.rmSync(tmpDir, { recursive: true, force: true });
      fs.mkdirSync(tmpDir, { recursive: true });
      try {
        for (const item of downloaded) {
          fs.writeFileSync(path.join(tmpDir, item.name), item.data);
        }
        const names = new Set(downloaded.map((item) => item.name));
        for (const item of downloaded) {
          fs.renameSync(path.join(tmpDir, item.name), path.join(fixturesDir, item.name));
        }
        for (const entry of fs.readdirSync(fixturesDir)) {
          const ext = path.extname(entry).toLowerCase();
          if (!KEEP_EXT.has(ext) || names.has(entry)) {
            continue;
          }
          fs.rmSync(path.join(fixturesDir, entry), { force: true });
        }
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }

      return {
        folderId,
        files: downloaded.map((item) => ({ id: item.id, name: item.name, bytes: item.data.length })),
      };
    }
  }

  return DriveFixturesService;
};
