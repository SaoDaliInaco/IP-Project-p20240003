# Milestones

| Milestone | Scope | Status |
|---|---|---|
| M0 | Project proposal ([PROPOSAL.md](PROPOSAL.md)) | Done |
| M1 | Frontend prototype (week 5), tag `m1` | Done |
| M2 | Backend API (week 7), tag `m2` | Done |
| M3 | Integrated app (week 9), tag `m3` | In progress |

## M1 checklist
- [x] Wireframes of the main screens in `docs/wireframes/`
- [x] Vue 3 + TypeScript app created with Vite, strict mode, ESLint passes (`web/`)
- [x] At least 4 routes, including a detail page with a route parameter
- [x] At least one form with client-side validation
- [x] A Pinia store and a service layer calling a mock API (json-server)
- [x] Loading, empty and error states visible
- [x] Explain: what state lives in the store and what stays in a component ([docs/m1-explain.md](docs/m1-explain.md))

## M2 checklist
- [ ] API contract and ERD in `docs/` ([api-contract.md](docs/api-contract.md), [erd.md](docs/erd.md))
- [ ] NestJS API with one module per resource (controller, service, DTOs) (`api/src/users`, `products`, `orders`)
- [ ] Prisma schema, migrations and a seed script; PostgreSQL runs in Docker (`api/prisma/`, `docker-compose.yml`)
- [ ] CRUD endpoints for at least 3 entities (users, products, orders), with server-side validation
- [ ] Correct status codes (200, 201, 204, 400, 404) and consistent error JSON
- [ ] Explain: why did you choose this relation (1-N or N-N) between two of your entities? ([docs/m2-explain.md](docs/m2-explain.md))

## M3 checklist
- [x] Frontend calls the real API; the mock is gone (`web/src/api/`, `json-server` and `db.json` removed)
- [x] Registration, login, logout; passwords hashed with Argon2 (`POST /auth/register`, `POST /auth/login`, `GET /auth/me`)
- [x] Guards on the API for authentication, roles and ownership (`JwtAuthGuard`, `RolesGuard`, `assertOwnerOrAdmin`; [api-contract.md](docs/api-contract.md) has an Access column)
- [x] Route guards in Vue; the UI hides what a role cannot do (`web/src/router/index.ts`, `web/src/components/AppHeader.vue`)
- [x] Security checklist from week 9 run on the app; findings fixed or listed ([docs/AUDIT.md](docs/AUDIT.md); api `npm run test:e2e`: 68 tests, web `npm test`: 29 tests)
- [ ] 3-minute demo in the practice session (script in [docs/m3-explain.md](docs/m3-explain.md))
- [x] Explain: where is the token stored in the browser, and what attack does that choice protect against or expose? ([docs/m3-explain.md](docs/m3-explain.md))

Later milestones: add them here as the course announces them.
