<div align="center">

# ⚙️ ecotask-backend

**The EcoTask API server — proof verification, task management, and Stellar oracle.**

_A Node.js/Express backend that bridges the real world and the blockchain — processing proof submissions, coordinating validators, and triggering on-chain rewards._

[![CI](https://github.com/ecotask-network/EcoTask-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/ecotask-network/EcoTask-backend/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=node.js)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4.18-000000?logo=express)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791?logo=postgresql)](https://postgresql.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://opensource.org/licenses/MIT)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Conventional Commits](https://img.shields.io/badge/Commits-Conventional-FE5196?logo=git)](https://www.conventionalcommits.org)
[![Contributor Covenant](https://img.shields.io/badge/Code%20of%20Conduct-Contributor%20Covenant-4baaaa)](CODE_OF_CONDUCT.md)
[![Status](https://img.shields.io/badge/Status-v0.1.0--alpha-blue)]()

</div>

---

## 🌍 Overview

`ecotask-backend` is the off-chain infrastructure layer of EcoTask. It acts as the trusted bridge between user actions in the mobile app and the Stellar smart contracts that release rewards.

The backend is responsible for:

- 🗂️ **Task management** — Creating, listing, and expiring tasks
- 📸 **Proof intake** — Receiving photo + GPS submissions from the mobile app
- 🔍 **Verification coordination** — Routing proofs to community validators or automated checks
- ⛓️ **Stellar oracle** — Submitting verified results to the `reward-engine` smart contract
- 📊 **Analytics** — Tracking impact metrics (trees planted, plastic collected, CO₂ offset)
- 🔔 **Notifications** — Alerting users when their proof is verified and reward is sent

---

## ✨ Key Responsibilities

| Module                     | What It Does                                               |
| -------------------------- | ---------------------------------------------------------- |
| 🗂️ **Task API**            | CRUD for tasks; filter by location, type, reward, status   |
| 📤 **Proof API**           | Accept photo uploads, extract GPS metadata, pin to IPFS    |
| 🔍 **Verification Engine** | Queue-based system routing proofs to validators            |
| ⛓️ **Stellar Oracle**      | Signs and submits reward transactions to Soroban contracts |
| 👤 **User API**            | Profile, wallet linking, impact history                    |
| 📊 **Analytics API**       | Aggregated platform & user impact statistics               |
| 🔐 **Auth**                | JWT-based auth with Stellar wallet signature verification  |

---

## 🏗️ Tech Stack

| Layer        | Technology              | Why                                           |
| ------------ | ----------------------- | --------------------------------------------- |
| Runtime      | Node.js 20              | Fast, async-first, huge ecosystem             |
| Framework    | Express 4               | Lightweight, flexible REST APIs               |
| Database     | PostgreSQL 15           | Reliable relational data for tasks & users    |
| ORM          | Prisma                  | Type-safe DB queries with easy migrations     |
| Queue        | BullMQ + Redis          | Async proof verification job queue            |
| File Storage | IPFS (via Web3.Storage) | Decentralised, permanent proof storage        |
| Blockchain   | Stellar SDK (JS)        | Submit transactions to reward-engine contract |
| Auth         | JWT + Stellar keypair   | Wallet-based authentication                   |
| Validation   | Zod                     | Runtime schema validation                     |
| Testing      | Jest + Supertest        | Unit & integration tests                      |
| Docs         | Swagger / OpenAPI       | Auto-generated API documentation              |

---

## 📁 Folder Structure

```
ecotask-backend/
├── src/
│   ├── routes/                   # Express route definitions
│   │   ├── tasks.ts                  # GET/POST /tasks
│   │   ├── proofs.ts                 # POST /proofs
│   │   ├── users.ts                  # GET/PUT /users
│   │   ├── auth.ts                   # POST /auth/login, /auth/verify
│   │   ├── notifications.ts          # GET /notifications
│   │   └── analytics.ts              # GET /analytics
│   │
│   ├── controllers/              # Route handler logic
│   │   ├── taskController.ts
│   │   ├── proofController.ts
│   │   ├── userController.ts
│   │   ├── authController.ts
│   │   └── analyticsController.ts
│   │
│   ├── services/                 # Core business logic
│   │   ├── verificationService.ts    # Proof review & scoring
│   │   ├── stellarService.ts         # Stellar SDK + oracle calls
│   │   ├── ipfsService.ts            # Upload proofs to IPFS
│   │   ├── notificationService.ts    # Push notification dispatch
│   │   └── geoService.ts             # Location validation & distance
│   │
│   ├── middleware/               # Express middleware
│   │   ├── auth.ts                   # JWT verification
│   │   ├── rateLimit.ts              # Request throttling
│   │   ├── upload.ts                 # Multer file upload config
│   │   └── errorHandler.ts           # Global error handling
│   │
│   ├── models/                   # Prisma schema types & helpers
│   │   ├── task.ts
│   │   ├── proof.ts
│   │   └── user.ts
│   │
│   ├── workers/                  # BullMQ background jobs
│   │   ├── verificationWorker.ts     # Process proof verification queue
│   │   └── rewardWorker.ts           # Trigger Stellar reward payouts
│   │
│   ├── utils/                    # Shared helpers
│   │   ├── logger.ts                 # Structured logging
│   │   ├── stellarUtils.ts           # Key formatting & signing helpers
│   │   └── ipfsUtils.ts              # CID formatting & gateway URLs
│   │
│   └── app.ts                    # Express app setup
│
├── prisma/
│   ├── schema.prisma             # Database schema
│   └── migrations/               # DB migration history
│
├── tests/
│   ├── routes/                   # Route integration tests
│   └── services/                 # Service unit tests
│
├── config/
│   ├── default.ts                # Default config values
│   └── production.ts             # Production overrides
│
├── .env.example
├── Dockerfile
├── docker-compose.yml
└── package.json
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js >= 20
- PostgreSQL 15
- Redis (for BullMQ job queue)
- A Stellar testnet account (funded via [Friendbot](https://laboratory.stellar.org/#account-creator))

### Installation

```bash
# 1. Clone the repo
git clone https://github.com/ecotask-network/ecotask-backend.git
cd ecotask-backend

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# Fill in your database URL, Stellar keys, IPFS token, etc.

# 4. Run database migrations
npx prisma migrate dev

# 5. Seed the database with sample tasks
npm run db:seed

# 6. Start the development server
npm run dev
```

### Or with Docker (infrastructure only)

`docker-compose.yml` runs just the supporting services — PostgreSQL and Redis.
The API itself runs on your host:

```bash
# 1. Start Postgres and Redis in the background
docker-compose up -d

# 2. Install, configure, migrate and run the API
npm install
cp .env.example .env     # fill in DATABASE_URL, JWT_SECRET, Stellar keys, etc.
npx prisma migrate dev
npm run dev
# API available at http://localhost:3000
```

### Environment Variables

```env
# Server
PORT=3000
NODE_ENV=development
CORS_ORIGIN=*
LOG_LEVEL=info

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/ecotask
DATABASE_CONNECTION_LIMIT=5
DATABASE_POOL_TIMEOUT_SECONDS=10
DATABASE_PROCESS_COUNT=1
# DATABASE_MAX_CONNECTIONS=90

# Redis
REDIS_URL=redis://localhost:6379

# Queue retention
PROOF_VERIFICATION_QUEUE_COMPLETED_RETENTION_COUNT=1000
PROOF_VERIFICATION_QUEUE_FAILED_RETENTION_SECONDS=604800
REWARD_PAYOUT_QUEUE_COMPLETED_RETENTION_COUNT=1000
REWARD_PAYOUT_QUEUE_FAILED_RETENTION_SECONDS=604800
NOTIFICATION_DISPATCH_QUEUE_COMPLETED_RETENTION_COUNT=1000
NOTIFICATION_DISPATCH_QUEUE_FAILED_RETENTION_SECONDS=604800

# Background jobs
EXPIRY_SWEEP_INTERVAL_MS=900000

# Stellar
STELLAR_NETWORK=testnet
STELLAR_ORACLE_SECRET_KEY=YOUR_ORACLE_SECRET_KEY
REWARD_ENGINE_CONTRACT_ID=YOUR_CONTRACT_ID

# IPFS
WEB3_STORAGE_TOKEN=YOUR_WEB3_STORAGE_TOKEN

# Auth
JWT_SECRET=your_jwt_secret_here
JWT_EXPIRES_IN=7d

# Rate limits (per-user)
PROOF_RATE_LIMIT_WINDOW_MS=3600000
PROOF_RATE_LIMIT_MAX=20
CLAIM_RATE_LIMIT_WINDOW_MS=3600000
CLAIM_RATE_LIMIT_MAX=50

# Notifications
NOTIFICATION_WEBHOOK_TIMEOUT_MS=5000
NOTIFICATION_EMAIL_FROM=EcoTask <no-reply@ecotask.network>

# Community validation
VALIDATOR_ASSIGNMENT_COUNT=3
VALIDATOR_QUORUM_REQUIRED=2
```

### Database connection pool sizing

The API and BullMQ workers in a process share one Prisma client
(`src/utils/prisma.ts`), including raw `$queryRaw` callers. Each process opens
at most `DATABASE_CONNECTION_LIMIT` Postgres connections (default 5), waiting at
most `DATABASE_POOL_TIMEOUT_SECONDS` (default 10) for a free connection. Size
the deployment so the global total stays under Postgres `max_connections`,
leaving headroom for migrations and admin sessions:

```text
DATABASE_PROCESS_COUNT x DATABASE_CONNECTION_LIMIT <= DATABASE_MAX_CONNECTIONS < max_connections
```

For example, 6 processes against a Postgres with `max_connections=100`:
`DATABASE_PROCESS_COUNT=6`, `DATABASE_MAX_CONNECTIONS=90` clamps each process
to 15 connections (6 x 15 = 90). When in-flight operations exceed the
per-process limit, a throttled `Prisma connection pool saturated` warning is
logged with the in-flight count and limit.

To verify the ceiling against a real Postgres, run the opt-in load test
(fires 10x the connection limit in concurrent queries and samples
`pg_stat_activity`):

```bash
RUN_PRISMA_POOL_LOAD_TEST=1 DATABASE_URL=postgresql://... \
  npx jest tests/integration/prisma-pool-load.test.ts --runInBand
```

Completed jobs are capped independently for each BullMQ queue. Failed jobs remain
available for investigation for the configured number of seconds and are then
removed as newer failed jobs finish.

To apply the same policy to jobs accumulated before retention was enabled:

```bash
npm run build
npm run queues:cleanup
```

To run the isolated Redis load check and confirm queue keys and memory remain
bounded:

```bash
npm run build
npm run queues:verify-retention
```

Production startup rejects missing JWT secrets and all development or
documentation placeholders stored in this repository. This denial list does not
measure secret strength; generate a fresh random secret for every deployment.

---

## 📡 API Overview

The endpoint reference below is the authoritative API documentation for the
current version. The API is versionless for now; once stable, breaking changes
will be gated behind `/v1` and `/v2` prefixes.

### Tasks

```
GET    /api/tasks              # List tasks (filter by type, location, status, reward)
GET    /api/tasks/:id          # Get single task details
POST   /api/tasks              # Create a task (admin/sponsor only)
PUT    /api/tasks/:id          # Update task (admin only)
DELETE /api/tasks/:id          # Delete/expire a task
POST   /api/tasks/:id/claim    # Claim a task (24h claim window)
DELETE /api/tasks/:id/claim    # Release a claim
GET    /api/tasks/:id/claims   # List active claims for a task
```

Tasks accept an optional `maxCompletions` capacity; once that many proofs are
approved the task is auto-marked `COMPLETED`. Overdue `ACTIVE` tasks are
flipped to `EXPIRED` by a background sweeper (`EXPIRY_SWEEP_INTERVAL_MS`).

**Claims are enforced.** Submitting a proof requires a valid, unexpired claim
on the task: `POST /api/proofs` returns `403` when the submitter holds no
active claim, and a claim whose `expiresAt` has passed is rejected at submit
time even before the background sweeper marks it expired. Each proof is
stored with the `claimId` of the claim it was submitted under. (Proofs
created before this rule was introduced are grandfathered: their `claimId`
is `NULL` and they remain valid.)

### Proofs

```
POST   /api/proofs             # Submit proof (photo + GPS + task_id)
GET    /api/proofs/:id         # Get proof status
GET    /api/proofs/user/:id    # Get all proofs by a user
GET    /api/proofs/review      # List pending proofs; ?reviewReason=no_validators filters escalations (admin)
POST   /api/proofs/:id/review  # Approve/reject an inconclusive proof (admin)
```

Proofs that the auto-verifier cannot decide are left for an admin to review via
`POST /api/proofs/:id/review`, which resolves the verdict, notifies the user,
and enqueues the reward payout when approved. If no community validator can be
assigned, the verification worker immediately moves the proof back to the existing
`PENDING` admin-reviewable state and records a manual-review marker. Admins can
list only those proofs with
`GET /api/proofs/review?reviewReason=no_validators`.

### Photo analysis

Every uploaded photo is hashed (SHA-256) and its EXIF metadata is extracted on
submission. The auto-verifier uses this data for real checks instead of the old
placeholder `photo_quality` scoring:

- `photo_quality` — at least one photo meets the minimum resolution (480×480)
- `photo_recency` — at least one photo carries an EXIF capture timestamp within
  the last 7 days (blocks stale/stock images)
- `photo_not_duplicate` — no photo may reuse a hash already submitted on another
  proof; reuse is treated as fraud and **immediately rejects** the proof

These checks complement the existing GPS-radius and task-expiry checks.

### Rate limiting & abuse controls

Beyond the global `express-rate-limit` throttles, sensitive endpoints apply
per-user (or per-IP for anonymous callers) limits backed by Redis:

| Endpoint                 | Default limit | Env vars                                             |
| ------------------------ | ------------- | ---------------------------------------------------- |
| `POST /api/proofs`       | 20 / hour     | `PROOF_RATE_LIMIT_WINDOW_MS`, `PROOF_RATE_LIMIT_MAX` |
| `POST/DELETE /:id/claim` | 50 / hour     | `CLAIM_RATE_LIMIT_WINDOW_MS`, `CLAIM_RATE_LIMIT_MAX` |

The limiter reports `RateLimit-*` headers and `Retry-After` on 429s, and
fails open if Redis is unreachable so infrastructure hiccups never block
legitimate traffic.

### Users

```
POST   /api/auth/login         # Authenticate with Stellar wallet signature
GET    /api/users/:id          # Get user profile & stats
PUT    /api/users/:id          # Update profile
GET    /api/users/:id/impact   # Get impact history (trees, plastic, CO₂)
```

### Notifications

```
GET    /api/notifications             # Paginated inbox for the logged-in user
GET    /api/notifications/unread-count
POST   /api/notifications/preferences # Set email + webhook delivery channels
POST   /api/notifications/:id/read    # Mark one notification as read
POST   /api/notifications/read-all    # Mark all as read
```

Beyond the in-app inbox, notifications are pushed to outbound channels. Set
`email` and/or `webhookUrl` via `POST /api/notifications/preferences` and a
background worker dispatches each new notification to the configured channels:

- **Webhook** — a JSON payload is POSTed to the user's `webhookUrl`
  (`NOTIFICATION_WEBHOOK_TIMEOUT_MS` guards the request)
- **Email** — dispatched through a mock transport that logs the message; swap in
  an SMTP provider to go live

Each notification tracks which channel it went through (`channel`), whether it
was delivered (`deliveredAt`) and any delivery failure (`deliveryError`).

### Analytics

```
GET    /api/analytics/platform   # Global platform impact stats
GET    /api/analytics/trends     # Daily approved proofs & rewards series
GET    /api/leaderboard          # Top contributors (proofs + total reward)
```

### Audit (admin)

```
GET    /api/audit                # Query audit logs (user, resource, paginated)
```

### Community validation

Proofs that the auto-checks can't resolve are routed to community validators
instead of always landing in the admin queue. Every submission is coordinated by
`validatorService`:

```
Auto-check inconclusive
       │
       ▼
assignValidators(): picks `VALIDATOR_ASSIGNMENT_COUNT` least-loaded
validators (lowest reviewCount), excluding the proof's submitter
       │
       ▼
Validators cast verdicts via POST /api/validator/reviews/:proofId
       │
       ▼
resolveQuorum(): first verdict to reach `VALIDATOR_QUORUM_REQUIRED`
votes finalizes the proof — then notifies, completes the task and pays
       │
       ▼
Split votes with no quorum → escalated to admin review
```

Validator reputation is rewarded: agreeing with the final quorum verdict earns
`+1` `validatorReputation`, dissenting costs `-1`. Admin endpoints manage the
roster:

```
GET    /api/validators                     # List validators by reputation (admin)
POST   /api/validators/:userId/activate    # Promote a user to validator (admin)
POST   /api/validators/:userId/deactivate  # Demote back to user (admin)
GET    /api/validator/reviews              # My assigned, undecided reviews (validator)
POST   /api/validator/reviews/:proofId     # Cast verdict: approved | rejected
```

---

## 🔍 Verification Flow

```
User submits proof
       │
       ▼
Proof saved to DB (status: pending)
       │
       ▼
Photo + GPS pinned to IPFS
       │
       ▼
Job added to BullMQ verification queue
       │
       ▼
verificationWorker picks up job
       │
       ├── Auto-checks (GPS in task zone? Photo contains relevant content?)
       │
       └── Community validator review (if auto-check inconclusive)
              │
              ▼
        Proof approved / rejected
              │
       ┌──────┴──────┐
       ▼             ▼
   Rejected       Approved
   (notify)          │
                     ▼
            rewardWorker triggers
            Stellar oracle call
                     │
                     ▼
            ECO tokens / USDC sent
            to user's Stellar wallet
                     │
                     ▼
            User notified ✅
```

> Inconclusive proofs are routed to community validators for quorum review (see
> [Community validation](#community-validation)); only split votes with no quorum
> fall through to the admin review queue (`GET /api/proofs/review`, resolved via
> `POST /api/proofs/:id/review`), which re-enters the flow at "Proof approved /
> rejected".

---

## 🧪 Testing

```bash
# Run all tests
npm test

# Run with coverage report
npm run test:coverage

# Run integration tests only
npm run test:integration
```

---

## 🗺️ Roadmap

Where the project is today and where it's headed. Priorities may shift based on
contributor and community feedback — see the [discussions](https://github.com/ecotask-network/EcoTask-backend/discussions)
and [issues](https://github.com/ecotask-network/EcoTask-backend/issues) for the
lively plan.

### Shipped (v0.1)

- Stellar wallet-based auth (challenge → signature → JWT)
- Task CRUD, geo-bounded listing, claims, capacity limits (`maxCompletions`),
  and automatic expiry
- Proof intake: photo upload, EXIF GPS extraction, IPFS pinning
- Verification pipeline: auto-checks (GPS radius, photos, task expiry) with
  confidence scoring, plus admin review for inconclusive proofs
- Reward payouts via the Stellar SDK (mock mode for local dev)
- DB-backed notification inbox with read/unread tracking
- Notification delivery: webhook + email channels with delivery tracking
- Per-user Redis-backed rate limits on proof submissions and task claims
- Photo analysis: SHA-256 hashing, resolution/recency checks, duplicate detection
- Community validator program: quorum voting, reputation, and fair assignment
- Platform analytics, daily trends, and a rewards-enriched leaderboard
- Audit logging of mutating admin/API actions

### In progress

- Integrating the `reward-engine` Soroban contract (the oracle secret and
  contract ID are configured, but payouts currently use a direct payment op)
- Swap the mock email transport for a real SMTP provider

### Planned

- API versioning, pagination hypermedia, and generated OpenAPI docs
- Impact reporting standardization (trees, plastic, CO₂) with exportable
  verifiable claims

---

## 🤝 Contributing

Backend developers, DevOps engineers, and database architects especially welcome!
See [CONTRIBUTING.md](./CONTRIBUTING.md) to get started.

---

## 💬 Contact & Community

Questions, ideas, or feedback? Reach the team and fellow contributors here:

| Channel                                                                              | What it's for                                  |
| ------------------------------------------------------------------------------------ | ---------------------------------------------- |
| [GitHub Discussions](https://github.com/ecotask-network/EcoTask-backend/discussions) | General questions, feature ideas, project chat |
| [GitHub Issues](https://github.com/ecotask-network/EcoTask-backend/issues)           | Bug reports and trackable feature requests     |
| [EcoTask docs hub](https://github.com/ecotask-network/EcoTask-docs)                  | Project-wide documentation and announcements   |

Please follow our [Code of Conduct](./CODE_OF_CONDUCT.md) in all interactions.
Security issues should be reported privately — see [SECURITY.md](./SECURITY.md).

---

## 📄 License

MIT — see [LICENSE](./LICENSE) for details.

---

## Ecosystem

This is part of the [EcoTask Network](https://github.com/ecotask-network):

| Repo                                                                     | Description                       |
| ------------------------------------------------------------------------ | --------------------------------- |
| [EcoTask-app](https://github.com/ecotask-network/EcoTask-app)            | Mobile dApp                       |
| [EcoTask-backend](https://github.com/ecotask-network/EcoTask-backend)    | Node.js API & verification engine |
| [EcoTask-contracts](https://github.com/ecotask-network/EcoTask-contract) | Stellar Soroban smart contracts   |
| [EcoTask-docs](https://github.com/ecotask-network/EcoTask-docs)          | Documentation hub                 |

---

<div align="center">

_Part of the [EcoTask Network](https://github.com/ecotask-network) — Because the environment deserves an economy._

</div>
