function reject(ctx, message) {
  ctx.status = 200;
  ctx.body = {
    success: false,
    code: 50000,
    message: message || '请求失败',
  };
}

module.exports = { reject };
