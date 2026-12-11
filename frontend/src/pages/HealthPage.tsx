import { useCallback, useEffect, useState } from 'react';

import { fetchLiveness, fetchReadiness, type HealthProbe } from '../api';

type ProbeKey = 'live' | 'ready';

const CHECK_LABELS: Record<string, string> = {
  mongodb: 'Database',
  workerSandbox: 'Worker sandbox',
  topology: 'Database topology',
  transactions: 'Transactions',
  pingMs: 'Database round trip',
};

function chipClass(probe: HealthProbe | null): string {
  if (!probe) return 'status-chip';
  return probe.ok ? 'status-chip status-success' : 'status-chip status-danger';
}

function chipText(probe: HealthProbe | null, ready: boolean): string {
  if (!probe) return 'Checking';
  if (probe.ok) return ready ? 'Ready' : 'Live';
  return ready ? 'Not ready' : 'Down';
}

function checkValue(key: string, value: string | number | null | undefined): string {
  if (value === null || value === undefined) return 'Unknown';
  if (key === 'pingMs') return `${value} ms`;
  return String(value);
}

export function HealthPage() {
  const [probes, setProbes] = useState<Record<ProbeKey, HealthProbe | null>>({ live: null, ready: null });
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  const runChecks = useCallback(async (signal?: AbortSignal) => {
    setBusy(true);
    setError(null);
    try {
      const [live, ready] = await Promise.all([fetchLiveness(signal), fetchReadiness(signal)]);
      if (signal?.aborted) return;
      setProbes({ live, ready });
      setCheckedAt(new Date().toLocaleTimeString());
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : 'The health check could not be completed.');
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void runChecks(controller.signal);
    return () => controller.abort();
  }, [runChecks]);

  const checks = probes.ready?.report?.checks ?? {};
  const readyOk = probes.ready?.ok ?? false;

  return (
    <section className="page-layout" aria-labelledby="health-title">
      <span className="eyebrow">Runtime</span>
      <h1 id="health-title">Health checks</h1>
      <p className="muted">
        These values come from the API right now. Nothing on this page is simulated.
      </p>

      <div className="panel-actions">
        <button className="button" type="button" onClick={() => { void runChecks(); }} disabled={busy}>
          {busy ? 'Checking…' : 'Check again'}
        </button>
        {checkedAt ? <span className="muted">Last checked at {checkedAt}</span> : null}
      </div>

      {error ? (
        <p role="alert" className="status-chip status-danger">
          {error}
        </p>
      ) : null}

      <div className="health-grid">
        <article className="panel">
          <h2>API liveness</h2>
          <span className={chipClass(probes.live)} data-testid="health-live-chip">
            {chipText(probes.live, false)}
          </span>
          <p className="muted">httpStatus: {probes.live?.httpStatus ?? 'unknown'}</p>
        </article>
        <article className="panel">
          <h2>Readiness</h2>
          <span className={chipClass(probes.ready)} data-testid="health-ready-chip">
            {chipText(probes.ready, true)}
          </span>
          <p className="muted">httpStatus: {probes.ready?.httpStatus ?? 'unknown'}</p>
        </article>
      </div>

      <article className="panel">
        <h2>Dependency checks</h2>
        <dl className="health-checks">
          {Object.keys(CHECK_LABELS).map((key) => {
            const value = checks[key as keyof typeof checks];
            return (
              <div key={key} className="health-check-row">
                <dt>{CHECK_LABELS[key]}</dt>
                <dd>{checkValue(key, value)}</dd>
              </div>
            );
          })}
        </dl>
        {!readyOk ? (
          <p className="muted">
            Readiness is not green. A missing worker sandbox means the API cannot start isolated baseline
            runs until a worker broker is reachable.
          </p>
        ) : null}
      </article>
    </section>
  );
}
