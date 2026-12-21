# Ogera CRM — web

The web app of **Ogera CRM**, a multi-tenant sales CRM. Each company signs in to its own data: contacts, leads, a sales pipeline, quotations and sales, tasks, tickets, expenses, attendance, a live field map, performance figures and a WhatsApp inbox with broadcasts.

It is a browser-only client. **All data comes from the FastAPI backend** ([ogera_crm_backend](https://github.com/OgeraVentures/ogera_crm_backend)). This repo has no database.

![Dashboard](docs/screenshots/ui-redesign/01-dashboard.jpg)

## What is inside

| Area | What it does |
| --- | --- |
| Contacts and leads | Lists, import, tags, assignment, follow-ups, a timeline for each lead |
| Pipeline | Board and filters for deals |
| Quotations and sales | Quotes, sale bills, record payment |
| Tasks and follow-ups | Overdue first, reminders |
| Tickets and expenses | Support tickets, expense claims and approvals |
| Attendance and field map | Check-in and out, staff journeys drawn along the roads |
| Performance and reports | Team and employee figures |
| **WhatsApp** | Inbox by conversation, photos and files, saved replies, private notes, broadcasts, templates, and connecting a number with Meta's Embedded Signup |
| Settings and roles | Roles, permissions, WhatsApp connection, pipeline and fields |

The server decides who may see what. The screens only hide what a person cannot do.

### WhatsApp

| Inbox | Connect a number |
| --- | --- |
| ![Inbox](docs/screenshots/whatsapp/01-inbox-template-text-and-closed-window.webp) | ![Connect guide](docs/screenshots/whatsapp/04-connect-guide-english.jpg) |

The connect guide is in English and Malayalam. Settings warns before the Meta access ends, and when Meta flags the number.

## Tech

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Redux Toolkit, Leaflet, Recharts, Vitest and Playwright. It works as an installable app (PWA) and supports web push.

## Run it

You need Node.js 20 or newer and a running backend.

```bash
npm install
npm run dev          # http://localhost:3000
```

Create `.env.local` (never commit it):

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Backend address only, without `/api/v1`. Example: `http://127.0.0.1:8000`. If it is empty, the app talks to the **production** API, so set it when you test locally. |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | Where uploaded media is served from (optional) |
| `NEXT_PUBLIC_UPLOAD_BASE_URL` | Where uploads go (optional) |

To open the dev server from a phone, add the phone's LAN address to `allowedDevOrigins` in `next.config.ts`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm test` | Unit and component tests (Vitest) |
| `npm run test:integration` | Integration tests |
| `npm run test:e2e` | Playwright end-to-end tests (the backend is stubbed) |

Before you open a pull request, run `npx tsc --noEmit`, `npm run lint` and `npm test`.

## Project layout

```
src/
  app/          Routes only: thin pages that render a feature view
  features/     One folder per module: view, hooks, API client, components
  components/   Shared UI (sidebar, pickers, modals, the UI kit)
  lib/api/      API client (apiCall, ApiError) and cross-module clients
  context/      Auth: token, user, permissions
  store/        Redux: cached lookups
tests/          Unit and component tests
e2e/            Playwright tests
docs/           Change notes (docs/changes), guides and screenshots
```

Design rules and colours: [README_DESIGN_SYSTEM.md](README_DESIGN_SYSTEM.md) and `tokens.json`. Every screen must work from 280 px wide up.

## Branches and pull requests

| Branch | Use |
| --- | --- |
| `main` | Stable. Not used for daily work |
| `develop` | Where finished work is collected. **Open pull requests into `develop`** |
| `feat/<name>`, `fix/<name>`, `docs/<name>` | Short branches cut from `develop` |

Commit messages look like `feat(web/whatsapp): short sentence`. Add screenshots to the pull request when a screen changes.

## More

- Change notes for each feature: [docs/changes](docs/changes)
- Backend and API: [ogera_crm_backend](https://github.com/OgeraVentures/ogera_crm_backend). Its `docs/` folder has the WhatsApp server guide and the mobile app guide.
