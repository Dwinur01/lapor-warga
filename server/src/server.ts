import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { startScheduledJobs } from './jobs/maintenance.job.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'LaporWarga server berjalan');
  startScheduledJobs();
});

function shutdown(signal: string): void {
  logger.info({ signal }, 'Menerima sinyal berhenti, menutup server');
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
