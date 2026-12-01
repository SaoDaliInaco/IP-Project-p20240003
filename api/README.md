# api/: Petal backend (M2)

NestJS + Prisma + PostgreSQL. One module per resource (`users`, `products`, `orders`), each with a controller,
a service and DTOs. The design is in [`../docs/erd.md`](../docs/erd.md) and the endpoints are in
[`../docs/api-contract.md`](../docs/api-contract.md).

Requires Node 24 LTS (npm 11) and PostgreSQL (Docker is the easy way).

```bash
cd ..                          # the repository root: docker-compose.yml is there
docker compose up -d           # PostgreSQL on port 5432 (stop other course databases first)
cd api
cp .env.example .env           # do this BEFORE npm install: it needs DATABASE_URL
npm install
npx prisma migrate dev --name init   # creates the tables (first time only)
npx prisma db seed                   # 3 users, 10 products, 4 orders
npm run start:dev                    # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run start:dev` | Runs the API and restarts it when you save a file |
| `npm test` | Unit tests of the pricing rules (no database needed) |
| `npm run test:e2e` | 38 HTTP tests against the `flower_shop_test` database |
| `npm run build` | Compiles to `dist/` |
| `npm run lint` | oxlint |
| `npx prisma studio` | Browse the data in the browser |
| `npx prisma db seed` | Resets the data to the seed |

Open `requests.http` in VS Code (REST Client extension) to try every endpoint.

## Demo accounts (seed)

| Email | Password | Role |
|---|---|---|
| admin@flower.test | admin123 | ADMIN |
| customer@flower.test | customer123 | CUSTOMER (has orders) |
| mey@flower.test | customer456 | CUSTOMER (one order) |

Passwords are stored as Argon2 hashes. There is no login endpoint yet: login and JWT come in week 8.

## Structure

```
prisma/        schema.prisma, migrations/, seed.ts and seed-data.ts
src/
  users/ products/ orders/   controller, service, dto/ (one module per resource)
  prisma/                    PrismaService (one database client for the whole app)
  common/                    enums.ts (lists for the DTOs), prisma-exception.filter.ts
  setup.ts                   validation pipe, error filter, CORS (shared by main.ts and the tests)
test/          api.e2e-spec.ts and the test database setup
```
