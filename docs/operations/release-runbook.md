# Release runbook

This page records the release steps that work today. It separates what the
repository proves from what the operator must supply.

## 1. What a release contains

| Piece | Built from | Runs as |
|---|---|---|
| API | `backend/Dockerfile` | Container, `node` user, port 4000 |
| Web app | `frontend/Dockerfile` | nginx on port 80, proxies `/api`, `/auth`, `/health` |
| Database | `mongo:7.0` or a managed replica set | MongoDB with transactions |
| Worker broker | `backend/Dockerfile`, command `node backend/dist/workers/docker-broker-process.js --server` | Separate permission scope with Docker access |
| Sandbox image | `infra/sandbox/Dockerfile` | Executed by the broker for baseline checks |

## 2. Build and tag

```bash
docker build -f backend/Dockerfile   -t registry.example.com/obsidian-api:<version> .
docker build -f frontend/Dockerfile  -t registry.example.com/obsidian-web:<version> .
docker build -f infra/sandbox/Dockerfile -t registry.example.com/obsidian-sandbox:<version> infra/sandbox
docker push registry.example.com/obsidian-api:<version>
docker push registry.example.com/obsidian-web:<version>
docker push registry.example.com/obsidian-sandbox:<version>
```

The sandbox image must be referenced by digest, never by tag:
`BASELINE_WORKER_IMAGE=registry.example.com/obsidian-sandbox@sha256:<64 hex>`.
The API refuses to start in production with a tag.

## 3. Required settings

See [production settings](production-settings.md). The API fails closed when a
production requirement is missing. That is intended, not a bug.

### Branch protection on `main`

`main` is the only delivery branch. An owner turns on branch protection and
marks these six status checks as required. The names must match exactly:

| Check name | Job in `.github/workflows/ci.yml` |
|---|---|
| `Typecheck, lint and build` | `quality` |
| `Unit and integration tests` | `unit` |
| `MongoDB replica-set durability` | `database` |
| `Worker image and Docker integration` | `worker` |
| `Browser tests` | `browser` |
| `Whitespace check` | `whitespace` |

Also set "Require branches to be up to date before merging", "Require a pull
request before merging" and "Do not allow bypassing the above settings".

Do not add `Dependabot` as a required check. Its event is `dynamic`, so it is
not a job check.

The workflow holds a seventh job, `Action pin check`. It fails when an action
is not pinned to a full commit SHA. Add it as a required check too, after it has
run once on `main`.

## 4. Start order

1. Database is up and healthy. One member is enough for transactions.
2. Worker broker is up and answers `401` to an unauthenticated `POST /run`.
3. API starts. It runs worker lease recovery, retention and deletion
   reconciliation at boot.
4. Web app starts.

## 5. Checks after deploy

```bash
curl -fsS https://<host>/health/live      # {"status":"ok",...}
curl -fsS https://<host>/health/ready     # {"status":"ready",...}
curl -o /dev/null -w '%{http_code}\n' https://<host>/home   # 200
```

`/health/ready` is the release gate. It must report `mongodb: connected`,
`workerSandbox: available`, a replica-set topology and transactions available.
The Health page in the app shows the same data.

## 6. Rollback

1. Deploy the previous API and web image tags.
2. Do not roll the database back. Schema changes in this project are additive.
3. Check `/health/ready` on the previous version.
4. Keep the broker token unchanged unless it leaked.

## 7. Shutdown behaviour

The API drains on `SIGTERM`: it stops worker children, stops accepting
requests, closes the database client, and exits after 25 seconds at most.
Give the platform a stop grace period of 30 seconds or more.

## 8. Backup check before a release

```bash
OBSIDIAN_ALLOW_DISPOSABLE_MONGO_TESTS=1 \
OBSIDIAN_MONGODB_TEST_URI=mongodb://<host>:27017/obsidian_phase3 \
OBSIDIAN_MONGODB_RESTORE_URI=mongodb://<host>:27017/obsidian_phase3_restore \
npm run test:mongodb:backup
```

It never touches a real database and refuses URIs without the disposable names.

## 9. Known gaps

- The broker and the API must share the snapshot directory, because the broker
  passes that path to Docker and Docker reads it on the host. The compose file
  mounts one host directory into the API. The broker names that same host
  directory in `SNAPSHOT_ROOT`. On a Linux host, mount one directory into both
  containers at the same path instead.
- Deletion from database backups, host logs, Docker storage and physical media
  is outside application code.
- Retention durations are defaults. An owner must approve them before release.

## 10. Proven locally on 2026-12-11

- Sandbox image policy: `npm run verify:worker-image` passed.
- Worker image scan: Docker Scout needs an account. Trivy now runs in CI.
- Docker worker suite: 38 passed, 2 skipped.
- MongoDB 3-node replica set, backup and restore, failover: passed.
- Broker authentication: 401 without a token, 415 for a wrong content type,
  400 for a bad body.
- Compose stack: web 200, liveness ok, `/api/v1/status` 200, SPA route 200.
- Compose stack readiness: `/health/ready` returned 200 with `mongodb: connected`,
  `workerSandbox: available`, `topology: replica_set` and transactions available.
  The API mounted `.data/workspaces` and the host broker used the same directory
  in `SNAPSHOT_ROOT`, so the broker found the preflight workspace.
