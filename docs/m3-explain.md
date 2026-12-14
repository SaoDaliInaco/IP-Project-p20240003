# M3: Where is the token stored in the browser, and what attack does that choice protect against or expose?

**Where.** After `POST /auth/login` the Vue app keeps the JWT in **`localStorage`** (key `petal-token`),
through the auth store. The store is the only code that reads or writes it, and `web/src/api/http.ts` is the
only place that sends it, as the header `Authorization: Bearer <token>`. It is kept in `localStorage` (not only
in Pinia memory) so a page reload does not log the user out. It is removed on logout and whenever the API
answers 401 (for example after the 1-hour expiry).

**What it protects against: CSRF.** The browser never adds an `Authorization` header by itself. If a
customer is logged in and visits `evil.example`, a form or `fetch` from that page to our API arrives
**without** the token, so the API answers 401: another site cannot place or cancel an order in the user's
name. A cookie would be the opposite: the browser attaches cookies automatically to every request to our
API, even one started by another site, which is exactly what CSRF abuses.

**What it exposes: XSS.** `localStorage` can be read by **any** JavaScript running on our page. If an
attacker manages to run a script there (for example a bouquet `customNote` or a product description shown
with `v-html`), one line, `localStorage.getItem('petal-token')`, sends the token to the attacker, who can then
act as that user until the token expires. So the defence is to make XSS impossible: the app shows user text
only with `{{ }}` (escaped, never `v-html`), the token lives only 1 hour (and in production the server that hosts the Vue app should send a
Content-Security-Policy too).

**The alternative.** An `httpOnly` cookie cannot be read by JavaScript, so XSS could no longer *steal* the
token (it could still send requests from the open page). But then CSRF comes back, so the cookie would need
`SameSite=Lax` or `Strict`, `Secure`, and a CSRF token on every request that changes data. For this app,
`localStorage` + `Authorization` header + no `v-html` is the simpler choice we can defend.

## The 3-minute demo (practice session)

1. **Register** a new customer in the app; show in Prisma Studio that `passwordHash` starts with `$argon2`.
2. **Log in** with a wrong password ("Invalid email or password"), then the right one. Network tab: the
   `Authorization: Bearer …` header; Application tab: the token in Local Storage.
3. **Protected action**: place an order (cart → checkout). It appears in *My orders*.
4. **The UI hides what a role cannot do**: as a customer there is no *Manage orders* link; typing `/admin/orders`
   in the address bar sends you back. Log in as `admin@flower.test`: *Manage orders* appears and the cart
   disappears; move an order to PREPARING. A customer can only *Cancel* their own pending order.
5. **A 403 for the wrong user**: in `api/requests.http`, Sokha asks for `GET /orders/3` (Mey's order) → 403;
   Sokha sends `POST /products` → 403. The API checks again even though the UI hides the buttons.
6. Run `npm run test:e2e` (68 tests) if there is time.
