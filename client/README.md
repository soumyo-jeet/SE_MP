# Helpdesk client

Angular 21 front end for the IT help desk server. The app lives in [`main-app`](./main-app).

## Run it

1. Start the Spring Boot server on `http://localhost:8080`.
2. In this folder:

   ```sh
   cd main-app
   npm install      # first time only
   ng serve         # or: npm start
   ```
3. Open <http://localhost:4200>.

`ng serve` uses `proxy.conf.json` to forward `/api/*` to `http://localhost:8080`, so there are no CORS problems and no settings to change.
For a production build, set the server URL in `src/environments/environment.prod.ts`.

## What's in it

| Area | Pages | Server endpoints used |
| --- | --- | --- |
| Public | Sign in, Create account (email code), Register administrator (`/admin/register`) | `POST /auth/login`, `POST /auth/signup`, `POST /auth/admin/signup`, `GET /auth/otp`, `GET /auth/verify` |
| Requester (`/user`) | Overview, My tickets, New ticket, Ticket detail | `GET/POST /user/ticket(s)`, `GET/DELETE /user/ticket/{id}` |
| Staff (`/staff`) | Overview, Assigned tickets, Ticket detail with status update + email | `GET /staff/tickets`, `GET/PUT /staff/ticket/{id}` |
| Admin (`/admin`) | Overview, All tickets, Ticket detail, Assign / reassign, Staff directory, Add staff, Add administrator | `GET /admin/tickets`, `GET/DELETE /admin/ticket/{id}`, `PUT /admin/ticket/assign`, `PUT /admin/ticket/reassign`, `GET /admin/staffs`, `GET /admin/staffs/{department}`, `POST /admin/staff` |

`GET /api/ticket` and `GET /api/ticket/{id}` are wrapped in `TicketApi` (`src/app/core/api.ts`) but not shown in the UI: the server lets any signed-in role read any ticket through them.

## Structure

```
src/app
  core/        models, API services, session, interceptors, guards, error handling
  shared/      icon, badges, ticket list, pipeline, modal, toasts, empty/error states
  layout/      sidebar shell
  features/    auth, tickets, dashboards, admin
src/styles.css  design tokens + components (light and dark themes)
```

## Server behaviour the UI works around

- Ticket responses spell the category `catagory`; the API layer maps it to `category`.
- `GET` and `DELETE /user/ticket/{id}` declare their path variable wrongly on the server and fail. The detail page falls back to the requester's ticket list, and a failed delete shows a clear message.
- OTP codes are six characters, case-sensitive, valid for 10 minutes, and can't be re-requested until they expire. The sign-up page shows the countdown.
- A staff member can hold three tickets; the assign dialog shows each person's load and disables anyone who is full.
- Title and description are limited to 255 characters, matching the default database column size.
- Some endpoints answer with plain text rather than JSON; those calls are handled accordingly.
