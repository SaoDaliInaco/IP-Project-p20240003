# api/: Petal backend (M2 + M3 login and roles)

NestJS + Prisma + PostgreSQL. One module per resource (`users`, `products`, `orders`), each with a controller,
a service and DTOs. The design is in [`../docs/erd.md`](../docs/erd.md) and the endpoints are in
[`../docs/api-contract.md`](../docs/api-contract.md).

Requires Node 24 LTS (npm 11) and PostgreSQL (Docker is the easy way).

```bash
cd ..                          # the repository root: docker-compose.yml is there
docker compose up -d           # PostgreSQL on port 5432 (stop other course databases first)
cd api
cp .env.example .env           # do this BEFORE npm install: it needs DATABASE_URL
# then set JWT_SECRET in .env (32+ characters, the API will not start without it):
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm install
npx prisma migrate dev --name init   # creates the tables (first time only)
npx prisma db seed                   # 3 users, 10 products, 4 orders
npm run start:dev                    # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run start:dev` | Runs the API and restarts it when you save a file |
| `npm test` | Unit tests: pricing rules and the JWT secret check (no database needed) |
| `npm run test:e2e` | 68 HTTP tests against the `flower_shop_test` database: CRUD (38), auth/roles/ownership (19), security (11) |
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

Passwords are stored as Argon2 hashes. Log in with `POST /auth/login` and send `Authorization: Bearer <accessToken>`.

## Who may do what (M3)

| | Public | Customer | Admin |
| --- | --- | --- | --- |
| Browse products | ✓ | ✓ | ✓ |
| Register, log in | ✓ | | |
| Place an order, see *my* orders, cancel *my* order | | ✓ | ✓ |
| Read or edit *my* account | | ✓ | ✓ (any account) |
| Create, edit, delete products | | 403 | ✓ |
| See all orders, move them forward, delete them | | 403 | ✓ |
| List, create, delete users | | 403 | ✓ |

401 = no valid token, 403 = wrong role or not yours. Login and register are limited to 5 requests a minute (429).
The full list is in [`../docs/api-contract.md`](../docs/api-contract.md); the security audit is in [`../docs/AUDIT.md`](../docs/AUDIT.md).

## Structure

```
prisma/        schema.prisma, migrations/, seed.ts and seed-data.ts
src/
  auth/                      login, register, JwtAuthGuard, RolesGuard + assertOwnerOrAdmin, jwt-options
  users/ products/ orders/   controller, service, dto/ (one module per resource)
  prisma/                    PrismaService (one database client for the whole app)
  common/                    enums.ts (lists for the DTOs), prisma-exception.filter.ts
  setup.ts                   helmet, validation pipe, error filter, CORS (shared by main.ts and the tests)
test/          api.e2e-spec.ts, auth.e2e-spec.ts, security.e2e-spec.ts and the test database setup
```
