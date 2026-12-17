const doublecore = require('@double2chen/double-core');

doublecore.serverStart({
  port: Number(process.env.PORT) || 3012,
  host: '0.0.0.0',
});