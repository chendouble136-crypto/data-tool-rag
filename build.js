const doublecore = require('@double2chen/double-core');

const backendPort = Number(process.env.PORT) || 3012;
const frontendPort = Number(process.env.FRONTEND_PORT) || 9003;

doublecore.frontendBuild({
  env: process.env.__ENV || 'locale',
  port: frontendPort,
  proxy: {
    target: `http://localhost:${backendPort}`,
  },
});