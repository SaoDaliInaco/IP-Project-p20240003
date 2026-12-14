# Petal: handmade flower shop frontend (M3: on the real API)

Vue 3 + TypeScript (strict) + Vite + Vue Router + Pinia, running against the NestJS + Prisma + PostgreSQL API in `../api` (the json-server mock of M1 is gone).

## How to run
Node 22.18+ or 24 LTS (an old npm gives `edgesOut` errors: update Node/npm).

```bash
cd web
npm install
npm run dev   # the app on http://localhost:5173 (start the API first: cd ../api && npm run start:dev)
npm test      # unit tests (they fake fetch; the API need not run)
npm run check # type-check + ESLint
```
The API address is `http://localhost:3000`; change it with `VITE_API_URL` in `web/.env.local`.
Reset the data with `npx prisma db seed` in `../api`.

Demo accounts (seed): `customer@flower.test` / `customer123`, `mey@flower.test` / `customer456`, `admin@flower.test` / `admin123`.

## Login and roles (M3)
- `stores/session.ts` logs in with `POST /auth/login` and keeps the JWT in `localStorage` (`petal-token`), so a reload
  keeps you logged in; on load it asks `GET /auth/me` who the token belongs to. Logout or any 401 forgets it.
- `api/http.ts` is the only place that sends `Authorization: Bearer <token>`.
- The router guards send logged-out users to `/login?redirect=…`, customers away from `/admin/orders`, and the admin
  away from the cart. The header only shows the links a role can use. These are for the user: the API checks again.
- Why `localStorage` and what it risks: [`../docs/m3-explain.md`](../docs/m3-explain.md).

## Routes
| Path | Page | Guard |
|---|---|---|
| `/` | Home | – |
| `/products` | Catalog with search + category | – |
| `/products/:id(\d+)` | Product detail (route param, custom options, note) | – |
| `/login` | Sign in / register (validated form) | – |
| `/cart` | Cart + checkout form | login, CUSTOMER |
| `/my-orders` | Customer order history, cancel a pending order | login, CUSTOMER |
| `/admin/orders` | Admin order status | ADMIN |
| `/:pathMatch(.*)*` | 404 | – |

## See the four states of a page (Products page)
- **Loading:** DevTools → Network → throttle to Slow 3G → reload.
- **Error:** stop the API, reload, restart it, click *Try again*.
- **Empty:** type a search with no match (for example `zzz`).
- **Success:** normal run.

## Design
Palette: Blush Petal `#F7C8D3`, pale pink background `#FDF4F7`, navy `#2B3A78` for primary buttons. Fonts: DM Sans (body), Playfair Display italic (display headings). Tokens are CSS variables at the top of `src/assets/main.css`.

## Docs
`../docs/wireframes/` (SVG wireframes), `../docs/components.md` (component tree + state ownership), `../docs/m1-explain.md` (store vs component).

## Not yet
Admin catalogue pages (the API already has `POST/PATCH/DELETE /products` for the admin), the cron stretch feature.
