import type { Server } from 'node:http';

export type ShutdownDependencies = {
  shutdownWorkers: () => Promise<void>;
  closeDatabase: () => Promise<void>;
  exit: (code: number) => void;
  log?: (message: string) => void;
  timeoutMs?: number;
};

// Container platforms send SIGTERM and then SIGKILL. Without a deadline a stuck
// worker cleanup would hold the process open until the platform kills it, and the
// database client would never close its sockets. This drains in a fixed order and
// forces an exit when the deadline passes.
export function createShutdownHandler(server: Pick<Server, 'close' | 'closeAllConnections'>, dependencies: ShutdownDependencies) {
  let started = false;

  return async function shutdown(reason: string): Promise<void> {
    if (started) return;
    started = true;
    const log = dependencies.log ?? ((message: string) => console.log(message));
    const timeoutMs = dependencies.timeoutMs ?? 25_000;
    log(`Received ${reason}; shutting down.`);

    const timer = setTimeout(() => {
      log('Shutdown deadline reached; stopping remaining connections.');
      (server as Server).closeAllConnections?.();
      dependencies.exit(1);
    }, timeoutMs);
    timer.unref?.();

    try {
      await dependencies.shutdownWorkers();
    } catch {
      log('Worker cleanup did not finish during shutdown.');
    }

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });

    try {
      await dependencies.closeDatabase();
    } catch {
      log('Database close did not finish during shutdown.');
    }

    clearTimeout(timer);
    log('Shutdown complete.');
    dependencies.exit(0);
  };
}
