// ecosystem.config.js — PM2 config
export default {
  apps: [{
    name: 'lumenlog-api',
    script: 'src/index.js',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '512M',
    env: { NODE_ENV: 'production' },
  }],
};
