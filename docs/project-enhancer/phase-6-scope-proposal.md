# Phase 6 scope proposal

**Status:** proposal for owner approval. No Phase 6 work has started.

The repository has no Phase 6 definition. The project audit lists it as "Not
started". This page offers three honest scopes and one recommendation.

## What is already finished

Parts 1 to 6, Phases 1 to 5, and the follow-up work on 2026-12-11: API, web and
sandbox images, a compose stack, a live Health page, a backup check that runs
without local MongoDB tools, parallel CI with a real vulnerability gate, a
shutdown deadline, on-demand page loading, and release documentation.

## Option A — Make the release real (recommended)

Goal: one production deployment that passes the readiness gate and one staging
deployment that runs the same images.

Work:
1. Registry account, image tags, and the sandbox digest pinned in settings.
2. Staging environment with a managed replica set and a broker that shares the
   snapshot directory at the same absolute path.
3. Key custody for `AUTH_TOKEN_ENCRYPTION_KEYS` and `AUTH_SESSION_SECRET`.
4. One restore rehearsal from a production-like backup into staging.
5. Approve the retention values and the audit-failure behaviour.

Needs from the owner: registry, hosting, database and secret-manager accounts;
four policy decisions. No provider code changes.

## Option B — Implement one AI provider

Goal: replace the boundary that throws with one approved provider.

Work:
1. Pick a provider and record its retention terms.
2. Add the provider client behind the existing boundary.
3. Keep redaction and context minimisation in front of every call.
4. Add a budget, a timeout and a disabled-by-default switch.
5. Prove behaviour when the provider is down.

Needs from the owner: provider choice, an account, spend limit, and a privacy
decision about sending source excerpts.

## Option C — Scale past one API instance

Goal: two or more API instances without double budgets or duplicate work.

Work:
1. Shared rate-limit store.
2. Confirm worker leases under two instances.
3. Sticky or stateless session review.
4. Load test with the polling budget.

Needs from the owner: a cache or database choice. This option is only useful
after Option A, because scaling an undeployed system proves little.

## Recommendation

Take Option A first. It is the shortest path to a system that can be used by
someone other than its author. Option B follows, because the AI surface is the
largest unfinished product promise. Option C waits until there is real traffic.

## Decisions the owner must make first

| Decision | Why it blocks |
|---|---|
| Audit sink failure: fail the request, pause, or retry from an outbox | Changes user-visible behaviour |
| Retention durations | Legal and privacy exposure |
| Deletion while a run is active | Behaviour of account deletion |
| AI provider and data sharing | Privacy and cost |
