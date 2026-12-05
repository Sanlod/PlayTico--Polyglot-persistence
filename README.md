# PlayTico

PlayTico is a web platform for organizing and joining sports and recreational activities. Users can discover activities on a map, sign up for them, follow other people, chat, and compete on leaderboards.

The project was built for a **Databases II** course and its main goal is **polyglot persistence**: five different database engines work together behind a single API, and each one is used for the kind of data it handles best.


## Features

- **Accounts and sessions:** registration and login with salted `scrypt` password hashing; sessions stored in Valkey and delivered through an `httpOnly` cookie.
- **Activities:** create, clone, search (text, category, and distance from a location) and join or leave activities, with remaining spots updated in real time. Maps use Leaflet.
- **Social:** follow users, activity feed, user and activity suggestions based on followed users and liked categories, comments and reviews.
- **Messaging and notifications:** direct messages between users, in-app notifications, and reminders for activities starting within the next hour.
- **Leaderboards:** monthly and all-time rankings per category.
- **Organizer panel:** attendee list and check-in for the activities you organize.
- **Admin panel:** manage users (suspend, activate, promote), manage activities, and review an audit log of administrative actions.

## Architecture

```mermaid
flowchart LR
  FE["Frontend<br/>HTML / CSS / JS + Vite"] --> API["REST API<br/>Node.js + Express"]
  API --> M[("MongoDB")]
  API --> V[("Valkey")]
  API --> G[("Memgraph")]
  API --> C[("Cassandra")]
  API --> O[("OpenSearch")]
```

The frontend only talks to the API; it never connects to a database directly.

### Which engine does what

| Engine | Type | Role in PlayTico |
|---|---|---|
| **MongoDB** | Document | Source of truth: users, categories, activities, enrollments, reviews and audit logs. Geospatial (`2dsphere`) indexes on activity locations. |
| **Valkey** (Redis-compatible) | Key-value | Login sessions with expiration, live spot counters per activity, and leaderboards (sorted sets). Runs as primary + replica; reads fall back to the replica if the primary is unavailable. |
| **Memgraph** | Graph | Social graph of `User`, `Activity` and `Category` nodes, with `FOLLOWS`, `LIKES_CATEGORY` and `IN_CATEGORY` relationships. Powers user and activity suggestions. Runs as main + replica with synchronous replication. |
| **Cassandra** | Wide-column | Write-heavy, time-ordered data: notifications, direct messages, conversations, social feed events and audit logs. Tables are modeled around the queries they serve (partitioned by user or conversation, clustered by time). 2-node cluster. |
| **OpenSearch** | Search engine | Full-text search over activities (name weighted higher), category filtering and geo-distance queries, plus user search. 2-node cluster with OpenSearch Dashboards. |

## Tech stack

- **Backend:** Node.js, Express 5, `mongodb`, `ioredis`, `neo4j-driver` (Bolt protocol for Memgraph), `cassandra-driver`, `@opensearch-project/opensearch`
- **Frontend:** vanilla HTML, CSS and JavaScript (multi-page), Vite, Leaflet
- **Infrastructure:** Docker and Docker Compose for the database clusters, deployed on Oracle Cloud Infrastructure

## Project structure

```text
.
├── backend/
│   ├── src/
│   │   ├── config/        # one connection module per database engine
│   │   ├── routes/        # REST endpoints (auth, activities, social, messages, admin, ...)
│   │   ├── middleware/    # authentication, authorization and error handling
│   │   └── utils/         # password hashing, cookies, notifications, reminders
│   └── scripts/           # schema/index initialization, admin seeding, connection tests
├── dbs/                   # Docker Compose files for Valkey, Memgraph, Cassandra and OpenSearch
├── frontend/              # pages, JS modules and styles
├── setup-dbs.sh           # starts all database containers and initializes the Cassandra schema
├── setup-dbs-local.sh     # lighter version for low-resource machines (Valkey + Cassandra only)
└── down.sh                # stops all database containers
```

## Running it locally

**Requirements:** Node.js, npm, Docker with Docker Compose, and a MongoDB database (we used MongoDB Atlas).

1. **Configure the environment.**

   ```bash
   cp .env.example backend/.env
   ```

   Then edit `backend/.env`: set `MONGODB_URI`, the `ADMIN_*` values, and the Valkey and OpenSearch passwords. The Docker Compose files in `dbs/` ship with development-only passwords, and the values in your `.env` must match them. Use different, private credentials for any real deployment.

2. **Install backend dependencies** (the database setup script needs them):

   ```bash
   cd backend && npm install && cd ..
   ```

3. **Start the databases.** This runs Valkey, Memgraph, Cassandra and OpenSearch in Docker and creates the Cassandra schema. It uses `sudo` once to raise `vm.max_map_count`, which OpenSearch requires.

   ```bash
   ./setup-dbs.sh
   ```

4. **Initialize MongoDB and create the first administrator:**

   ```bash
   cd backend
   npm run init:mongodb
   npm run seed:admin
   ```

5. **Start the API** (listens on `http://localhost:3000`):

   ```bash
   npm run dev
   ```

6. **Start the frontend** in another terminal (served at `http://localhost:5173`):

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

To stop the database containers, run `./down.sh`.

To check that every engine is reachable:

```bash
curl http://localhost:3000/api/health
```

The response reports each engine as `connected` or `unavailable` and returns HTTP `503` if any of them is down.

### Environment variables

| Variable | Description | Default |
|---|---|---|
| `NODE_ENV` | `development` or `production` (secure cookies are enabled in production) | |
| `PORT` | API port | `3000` |
| `FRONTEND_ORIGIN` | Allowed CORS origin | `http://localhost:5173` |
| `MONGODB_URI`, `MONGODB_DB` | MongoDB connection string and database name | database: `playtico` |
| `VALKEY_HOST`, `VALKEY_PORT`, `VALKEY_REPLICAR_PORT`, `VALKEY_PASSWORD` | Valkey primary and replica | `127.0.0.1`, `6379`, `6380` |
| `MEMGRAPH_URI`, `MEMGRAPH_USER`, `MEMGRAPH_PASSWORD` | Memgraph (Bolt) | `bolt://localhost:7687` |
| `CASSANDRA_CONTACT_POINTS`, `CASSANDRA_LOCAL_DC`, `CASSANDRA_KEYSPACE` | Cassandra cluster | `127.0.0.1`, `dc1`, `playtico` |
| `OPENSEARCH_NODES`, `OPENSEARCH_USER`, `OPENSEARCH_PASSWORD` | OpenSearch | `https://localhost:9200` |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME` | Used only by `npm run seed:admin` (password of at least 8 characters) | |

The frontend reads the API address from `VITE_API_URL` (default `http://localhost:3000/api`).

## API overview

| Base path | Purpose |
|---|---|
| `/api/auth` | Register, log in, log out |
| `/api/profile` | View and update the user profile |
| `/api/actividades` | Create, clone, search, view, join/leave activities, and comment |
| `/api/leaderboard/:tipo` | Monthly and all-time leaderboards |
| `/api/social` | Follow/unfollow, feed, suggestions, liked categories, user search |
| `/api/messages` | Conversations and direct messages |
| `/api/notifications` | List and mark notifications as read |
| `/api/history` | Activity history of the current user |
| `/api/organizer` | Attendees and check-in for the organizer's activities |
| `/api/admin` | User, activity and audit-log management (admin role required) |
| `/api/health` | Status of all five database engines |


## Disclaimer

This is a research project focused on exploring DuckDB for analytical workloads. It was not designed or hardened for production or for security. In particular:

The app has no authentication or authorization.
Some SQL queries are built with string interpolation instead of parameterized queries, so they are not protected against SQL injection.

It is intended to run locally with the synthetic sample data included in the seed scripts. Do not expose it to the internet or load real student data into it.

## Team

Built by a team of four for the Databases II course:

- Josué Herrera Zúñiga
- Santiago Ramírez Herrera
- Alejandro Herrera Gutiérrez
- Morelia Ramírez Torres

> This repository is a copy of the original project, which lives in a private repository.
