import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDatabase, disconnectDatabase } from './db/connection.js';
import { createShutdownHandler } from './shutdown.js';
import { shutdownDockerBrokers, type DockerBrokerExecutor } from './workers/docker-broker.js';

const config = loadConfig();
const app = createApp(config);

void connectDatabase(config.MONGODB_URI, {
  serverSelectionTimeoutMS: config.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
  connectTimeoutMS: config.MONGODB_CONNECT_TIMEOUT_MS,
  socketTimeoutMS: config.MONGODB_SOCKET_TIMEOUT_MS,
  heartbeatFrequencyMS: config.MONGODB_HEARTBEAT_FREQUENCY_MS,
})
  .then(async () => {
    const worker = app.locals.workerExecutor as DockerBrokerExecutor | undefined;
    if (worker) await worker.recoverExpiredLeases();
    const privacyRetention = app.locals.privacyRetention as { runDueAll: () => Promise<unknown> } | undefined;
    if (privacyRetention) await privacyRetention.runDueAll();
    const privacyDeletion = app.locals.privacyDeletion as { reconcilePending: () => Promise<unknown> } | undefined;
    if (privacyDeletion) await privacyDeletion.reconcilePending();
  })
  .catch(() => {
    console.error('MongoDB connection or managed worker recovery is unavailable; the backend will remain live but not ready.');
  });

const server = app.listen(config.PORT, () => {
  console.log(`Obsidian backend listening on port ${config.PORT}`);
});

const shutdown = createShutdownHandler(server, {
  shutdownWorkers: shutdownDockerBrokers,
  closeDatabase: disconnectDatabase,
  exit: (code: number) => { process.exit(code); },
});

process.on('SIGINT', () => { void shutdown('SIGINT'); });
process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
