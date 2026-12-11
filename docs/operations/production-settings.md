# Production settings

The API reads settings from the environment. In `NODE_ENV=production` it refuses
to start when a required value is missing or unsafe. Each row says who supplies
the value.

## Required

| Setting | Example | Supplied by | If missing |
|---|---|---|---|
| `NODE_ENV` | `production` | Release config | — |
| `PORT` | `4000` | Release config | Defaults to 4000 |
| `MONGODB_URI` | `mongodb://mongo-1,mongo-2,mongo-3/obsidian?replicaSet=rs0` | Database owner | Not connected, not ready |
| `FRONTEND_ORIGIN` | `https://app.example.com` | Release config | Browser requests blocked |
| `AUTH_SESSION_SECRET` | 32 or more random bytes | Secret manager | No sessions, no sign-in |
| `GITHUB_CLIENT_ID` | OAuth app id | GitHub OAuth app owner | Sign-in returns an error |
| `GITHUB_CLIENT_SECRET` | OAuth app secret | GitHub OAuth app owner | Sign-in returns an error |
| `GITHUB_CALLBACK_URL` | `https://api.example.com/auth/github/callback` | GitHub OAuth app owner | GitHub rejects the callback |
| `BASELINE_WORKER_IMAGE` | `registry/sandbox@sha256:<64 hex>` | Image owner | Startup refused |
| `BASELINE_WORKER_BROKER_URL` | `http://worker-broker:4081` | Platform owner | Startup refused |
| `BASELINE_WORKER_BROKER_TOKEN` | 32 or more random bytes | Secret manager | Startup refused |
| `SNAPSHOT_ROOT` | `/data/obsidian-workspaces` | Platform owner | Snapshot work fails |

## Fail-closed flags

| Setting | Production value | Rule |
|---|---|---|
| `BASELINE_REQUIRE_ISOLATION` | `true` | `false` is rejected in production |
| `REQUIRE_SECURITY_AUDIT` | `true` | `false` is rejected in production |

## Token encryption

| Setting | Format | Notes |
|---|---|---|
| `AUTH_TOKEN_ENCRYPTION_KEYS` | `keyId:base64url-32-bytes`, comma separated | Keep old keys while records are rotated |
| `AUTH_TOKEN_ENCRYPTION_CURRENT_KEY_ID` | one key id | Required with the keys |

Where the keys live is a release decision. The code works with a secret manager
or a key service. A local file works for development only.

## Retention and limits

| Setting | Default | Decision owner |
|---|---|---|
| `PRIVACY_SNAPSHOT_RETENTION_MS` | 7 days | Privacy owner |
| `PRIVACY_WORKSPACE_RETENTION_MS` | 1 day | Privacy owner |
| `PRIVACY_RUN_RETENTION_MS` | 30 days | Privacy owner |
| `PRIVACY_AUDIT_RETENTION_MS` | 365 days | Privacy owner |
| `PRIVACY_DELETION_ACTIVE_POLICY` | `block` | Privacy owner |
| `RATE_LIMIT_MAX_REQUESTS` | `100` per 15 minutes | Operations |
| `RATE_LIMIT_POLL_MAX_REQUESTS` | `2400` | Operations |

Rate limit counters live in the process. Two API instances give a client twice
the budget, so set the value for the number of instances or add a shared store
before scaling out.

## Not used yet

`AI_PROVIDER` stays `disabled`. No provider key is read while the AI service is
a boundary without an implementation.
