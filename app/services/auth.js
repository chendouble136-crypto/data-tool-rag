const crypto = require('crypto');

function signToken(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function readToken(token, secret) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) {
    return null;
  }
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!data || !data.exp || Date.now() > data.exp) {
      return null;
    }
    return data;
  } catch (error) {
    return null;
  }
}

function toPublic(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    nickname: row.nickname,
  };
}

module.exports = (app) => {
  class AuthService {
    toPublic(row) {
      return toPublic(row);
    }

    sign(user) {
      return signToken(
        {
          id: user.id,
          exp: Date.now() + 24 * 60 * 60 * 1000,
        },
        app.config.jwtSecret,
      );
    }

    read(token) {
      return readToken(token, app.config.jwtSecret);
    }

    async findByUsernameAndPassword(username, password) {
      return app.extend
        .database('user')
        .where({ username, password })
        .first();
    }

    async findById(id) {
      return app.extend.database('user').where({ id }).first();
    }
  }

  return AuthService;
};
