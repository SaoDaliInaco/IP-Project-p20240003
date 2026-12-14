# Security audit of Petal (week 9 checklist, M3)

The ten checks from the week 9 security lab, run on this project. Every row that could be attacked
with a request has an e2e test; the tests are in `api/test/security.e2e-spec.ts` (security) and
`api/test/auth.e2e-spec.ts` (login, roles, ownership).

Result: **9 problems found and fixed, 4 checks were already fine, some `npm audit` findings listed (not fixed).**

## Findings

| # | OWASP | Problem | Where | Attack (before the fix) | Fix | Test |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | A01 Broken access control | Every route was public: anyone could create, change or delete products, users and orders | all controllers (M2 had no login) | `DELETE /products/7` with no token → 204 | `JwtAuthGuard` + `RolesGuard`; writing the catalogue, listing users/orders and deleting are `@Roles(['ADMIN'])` | `roles: … the catalogue is public to read; only the ADMIN may change it`, `only the ADMIN may list every user or every order`, `only the ADMIN may delete orders and users` |
| 2 | A01 Broken access control (IDOR) | Any client could read any order or account by changing the id in the URL | `OrdersService.findOne`, `UsersService.findOne` | Logged in as Sokha: `GET /orders/3` (Mey's order) → 200 with Mey's address | `findOneFor()` loads the record (404 first) then `assertOwnerOrAdmin()` → 403 | `IDOR: Sokha cannot read Mey's order…`, `IDOR: a customer cannot read or change another user's account` |
| 3 | A01 Broken access control (mass assignment) | The client chose who owns a new order (`userId` in the body) | `CreateOrderDto.userId` | `POST /orders` with `"userId": 3` → an order charged to Mey | `userId` removed from the DTO, it comes from the token (`@CurrentUser()`); `forbidNonWhitelisted` now refuses it with 400 | `a new order always belongs to the caller, whatever the body says` |
| 4 | A01 Broken access control | `GET /orders?userId=` let anyone list any customer's orders | `OrdersController.findAll` | `GET /orders?userId=3` → Mey's orders | `GET /orders` is ADMIN only; customers use `GET /orders/my-orders`, which takes the id from the token and refuses a `userId` (400) | `GET /orders/my-orders returns only the caller's orders`, `my-orders cannot be pointed at another user` |
| 5 | A01 Broken access control | A customer could move their own order to READY / COMPLETED | `OrdersService.update` | `PATCH /orders/4 {"status":"COMPLETED"}` | Customers may only send `CANCELLED`, and only for their own order (403); the status rules still apply (409) | `a customer may cancel their own order, but not move it forward…` |
| 6 | A02 Secrets | No `JWT_SECRET` check: a missing or short secret would let anyone sign an ADMIN token | `src/auth/jwt-options.ts` (new) | `JWT_SECRET=secret` → a token signed with "secret" is accepted | The app refuses to start without a secret of at least 32 characters; HS256 only; tokens expire after 1 h. `.env` is in `.gitignore`, `.env.example` has no value | unit `jwt-options.spec.ts`; e2e `a token signed with another secret is refused`, `an expired token is refused`, `a customer who edits the payload to ADMIN is refused` |
| 7 | A05 Misconfiguration | No security headers; `X-Powered-By: Express` told attackers what we run | `src/setup.ts` | `curl -I /products` → `X-Powered-By: Express`, no CSP, no nosniff | `app.use(helmet())` | `sends security headers and hides the framework` |
| 9 | A02 Secrets / A07 | The M1 mock kept plain passwords in `web/db.json` (in Git), and the login was checked **in the browser** (`found.password !== password`), so anyone could read every password with `GET /users` | `web/db.json`, `web/src/stores/session.ts` (M1) | `curl localhost:3000/users` on the mock → every email and password | Mock and `db.json` deleted; login is `POST /auth/login` (Argon2 on the server) and the client only keeps the JWT. **The old file is still in the Git history**: any real password that was ever in it must be changed | `web/src/__tests__/auth.test.ts`; api `POST /auth/login` tests |
| 8 | A07 Authentication failures | Nothing stopped password guessing or mass registration | `POST /auth/login`, `POST /auth/register` | 20 wrong logins for Sokha in a row → 20 × 401, never blocked | `@nestjs/throttler`: 5 requests a minute per client on login and register (429). Login also gives the same message and the same Argon2 work for an unknown email and a wrong password | `the 6th login attempt in a minute gets 429`, `register is limited too`, `a wrong password and an unknown email get the same 401 message` |

## Checks that were already fine

| Check | Result | Test |
| --- | --- | --- |
| 1. `$queryRawUnsafe` / `$executeRawUnsafe` with user input | None. The product search uses Prisma `contains` with `mode: 'insensitive'` (a parameter, never SQL text). The only raw SQL is the tagged `$executeRaw` TRUNCATE in the seed, with no input | `a product search for "' OR '1'='1" is just text`, `the tables are still there afterwards` |
| 2. Can a client choose its own role? | No, since M2: `CreateUserDto` / `UpdateUserDto` have no `role`, and `forbidNonWhitelisted` answers 400 | `a client cannot choose its own role (400)` |
| 4. Password hash or private field in a response | No: every user leaves through the `publicUser` select (no `passwordHash`), including login and `/auth/me` | `no response contains a password hash` |
| 7. CORS and stack traces | CORS was already limited to `WEB_ORIGIN` (now a list, still never `*`). Unexpected errors are a plain 500 with no message or stack (`PrismaExceptionFilter` default + Nest's default) | `CORS: only our Vue app may read responses`, `an unexpected error returns a plain 500…` |

## Other checks

| Check | Result |
| --- | --- |
| 5. `v-html` with data users wrote | None. `grep -rn "v-html" web/src` finds nothing; notes, addresses and descriptions are shown with `{{ }}` (escaped). A note `<img src=x onerror=…>` appears as text | `web/src/__tests__/xss.test.ts` |
| 6. Secrets in the code or in Git history | `grep -rn "JWT_SECRET\|password" api/src` finds only the variable name and DTO fields. Run `git log -p \| grep -i -E "jwt_secret=.{8}\|secret"` before handing in: if a real secret was ever committed, change it (a new value in `.env`), because the history keeps it. The seed passwords (`admin123`…) are demo accounts for the course only. |
| 8. `npm audit` | `api/`: 3 high, all in **tooling**: `tmp` (via `@nestjs/mau`) and `minimatch` (via `@nestjs/cli`) are dev tools; `effect` is a ReDoS in the Prisma CLI's config loader (`@prisma/config`), which `npm audit --omit=dev` still lists because the Prisma packages pull it in. It is used when the CLI reads `prisma.config.ts`, not on requests to the API. The only fix offered is a downgrade to `prisma@6`, which would break the project, so these are **listed, not fixed**; update Prisma when a patched version is out. `web/`: `npm audit fix` fixed a critical `cross-spawn`; 5 moderate remain (`glob`, `minimatch` via `@vue/test-utils` and `editorconfig`), test tools only, fix is a breaking downgrade: listed. |

## Not fixed, and why

- **Token in `localStorage`** (see [m3-explain.md](m3-explain.md)): readable by any script on the page, so an XSS
  would steal it. Accepted for the course, with these limits: no `v-html` (tested), a 1-hour expiry, and the
  token is cleared on logout or on any 401. The CSP header from helmet protects API responses; the Vue page
  itself gets a CSP only from the server that hosts it (for example nginx in production).
- **Logout does not revoke the token on the server**: a stolen token still works until it expires (1 h).
  A deny-list or short tokens + refresh tokens would fix it; out of scope for M3.
- **Rate limit behind nginx**: in production all requests come from the proxy. Set `TRUST_PROXY=1` in `.env`
  and `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` in nginx, otherwise every user shares one limit.
