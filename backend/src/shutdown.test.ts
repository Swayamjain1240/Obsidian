import { describe, expect, it, vi } from 'vitest';

import { createShutdownHandler } from './shutdown.js';

function fakeServer() {
  return {
    close: vi.fn((callback?: (error?: Error) => void) => { callback?.(); return undefined as never; }),
    closeAllConnections: vi.fn(),
  };
}

describe('shutdown handler', () => {
  it('stops workers, closes the server, closes the database and exits zero', async () => {
    const order: string[] = [];
    const server = fakeServer();
    server.close.mockImplementation(((callback?: (error?: Error) => void) => {
      order.push('server');
      callback?.();
      return undefined as never;
    }) as never);
    const exit = vi.fn();
    const shutdown = createShutdownHandler(server, {
      shutdownWorkers: async () => { order.push('workers'); },
      closeDatabase: async () => { order.push('database'); },
      exit,
      log: () => {},
    });

    await shutdown('SIGTERM');

    expect(order).toEqual(['workers', 'server', 'database']);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('runs once when the platform sends more than one signal', async () => {
    const server = fakeServer();
    const shutdownWorkers = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdownHandler(server, {
      shutdownWorkers,
      closeDatabase: async () => {},
      exit,
      log: () => {},
    });

    await Promise.all([shutdown('SIGTERM'), shutdown('SIGINT')]);

    expect(shutdownWorkers).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it('still closes the database when worker cleanup fails', async () => {
    const server = fakeServer();
    const closeDatabase = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdownHandler(server, {
      shutdownWorkers: async () => { throw new Error('docker unavailable'); },
      closeDatabase,
      exit,
      log: () => {},
    });

    await shutdown('SIGTERM');

    expect(closeDatabase).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('drops connections and exits non-zero when the deadline passes', async () => {
    vi.useFakeTimers();
    try {
      const server = fakeServer();
      const exit = vi.fn();
      const shutdown = createShutdownHandler(server, {
        shutdownWorkers: () => new Promise(() => {}),
        closeDatabase: async () => {},
        exit,
        log: () => {},
        timeoutMs: 1_000,
      });

      void shutdown('SIGTERM');
      await vi.advanceTimersByTimeAsync(1_000);

      expect(server.closeAllConnections).toHaveBeenCalledTimes(1);
      expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
