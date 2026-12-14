# Petal: handmade flower shop

Internet Programming course project (Sao Dali Inaco, p20240003). Customers browse and customise handmade bouquets and choose pickup or delivery; the shop admin manages orders.

```
.
├── web/                  Vue 3 + TypeScript app (Vite, Router, Pinia) on the real API (M3)
├── api/                  NestJS + Prisma + PostgreSQL backend (M2), login and roles (M3)
├── docs/                 wireframes, components, ERD, API contract, explanations
├── docker-compose.yml    PostgreSQL for the API
├── .github/workflows/    CI (type-check, lint, tests, build for web/)
├── PROPOSAL.md
└── MILESTONES.md
```

## Run the app (M3)
Terminal 1, the API:
```bash
docker compose up -d          # PostgreSQL (from the repository root)
cd api
cp .env.example .env
# put a JWT_SECRET (32+ characters) in .env:
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run start:dev             # API on http://localhost:3000
npm run test:e2e              # 68 HTTP tests (CRUD, auth/roles/ownership, security)
```
Terminal 2, the Vue app:
```bash
cd web
npm install
npm run dev                   # http://localhost:5173
npm test                      # 29 unit tests
```
More detail: [web/README.md](web/README.md).

Demo accounts: `admin@flower.test` / `admin123` (ADMIN), `customer@flower.test` / `customer123`, `mey@flower.test` / `customer456`.
Security audit: [docs/AUDIT.md](docs/AUDIT.md). Token storage: [docs/m3-explain.md](docs/m3-explain.md).
More detail (commands, demo accounts, structure): [api/README.md](api/README.md). Endpoints: [docs/api-contract.md](docs/api-contract.md).
