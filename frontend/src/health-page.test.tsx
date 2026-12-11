import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HealthPage } from './pages/HealthPage';

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('health page', () => {
  it('shows live readiness data from the API', async () => {
    const fetchMock = vi.fn((input: unknown) => {
      if (String(input) === '/health/live') {
        return Promise.resolve(response({ status: 'ok', service: 'backend' }));
      }
      return Promise.resolve(response({
        status: 'ready',
        checks: { mongodb: 'connected', workerSandbox: 'available', topology: 'replica_set', transactions: 'available', pingMs: 3 },
      }));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<HealthPage />);

    await waitFor(() => expect(screen.getByTestId('health-ready-chip').textContent).toBe('Ready'));
    expect(screen.getByTestId('health-live-chip').textContent).toBe('Live');
    expect(fetchMock.mock.calls.map((call) => String(call[0])).sort()).toEqual(['/health/live', '/health/ready']);
    expect(screen.getByText('connected')).toBeTruthy();
    expect(screen.getByText('3 ms')).toBeTruthy();
  });

  it('reports not ready when the worker sandbox is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn((input: unknown) => {
      if (String(input) === '/health/live') return Promise.resolve(response({ status: 'ok' }));
      return Promise.resolve(response({
        status: 'not_ready',
        checks: { mongodb: 'connected', workerSandbox: 'not_available', topology: 'replica_set', transactions: 'available', pingMs: 2 },
      }, 503));
    }));

    render(<HealthPage />);

    await waitFor(() => expect(screen.getByTestId('health-ready-chip').textContent).toBe('Not ready'));
    expect(screen.getByTestId('health-ready-chip').className).toContain('status-danger');
    expect(screen.getByText('not_available')).toBeTruthy();
    expect(screen.getByText(/worker broker is reachable/i)).toBeTruthy();
  });

  it('shows an error when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    render(<HealthPage />);

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Failed to fetch'));
  });
});
