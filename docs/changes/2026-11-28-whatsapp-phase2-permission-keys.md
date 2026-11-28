# WhatsApp Phase 2: Settings tabs follow the `whatsapp_settings` permission

Date: 2026-11-28. Branch: `feat/multi-tenant-frontend-support`. Backend side:
`ogera_crm_backend-leads/docs/changes/2026-11-28-whatsapp-phase2-permission-keys.md` (the backend checks the same key).

## What changed

- `src/components/settings/SettingsView.tsx`: the **WhatsApp** and **WhatsApp Templates** tabs are shown by the
  role's `whatsapp_settings` permission (read), no longer by `integrations`. **Integrations** (API keys) is unchanged.
- `src/components/settings/WhatsAppTab.tsx`: editing needs `whatsapp_settings` update; the **Disconnect** button
  needs delete.
- `src/components/settings/TemplatesTab.tsx`: each action needs its own letter: **New template** = create,
  **Sync from Meta**, **Edit** and **Send to Meta** = update, **Delete** = delete. The "view but not change" notice
  shows only when none of these is allowed.
- `src/components/settings/TeamTab.tsx`: the role permissions grid has a **WhatsApp settings** row.

## Access / data impact

- ventino **managers can now edit WhatsApp settings and templates on the web**. Their role has `integrations: ru`,
  which showed both tabs read-only, while the backend already allowed them.
- A role without the `whatsapp_settings` key no longer sees the two WhatsApp tabs. In nexus_demo that is every
  role until the SQL in the backend note is run.

## Verification

- `tests/components/lead-settings-tabs.test.tsx`: new test that the WhatsApp tabs follow `whatsapp_settings`, not
  `integrations`. The admin tab list also had a stale expectation from before the Contact Fields and Pipeline
  Stages tabs (added in `a76ddc4`, gated by `team`); it now lists all ten.
- `whatsapp-tab.test.tsx`: read-only with `r` even when `integrations` is `crud`; no Disconnect with `ru`.
- `whatsapp-templates-tab.test.tsx`: read-only with `r`; with `ru`, Sync shows but New template and Delete do not.
- Three files: 43 passed. Full unit suite (`npx vitest run`): 25 files, 209 tests passed. `npx tsc --noEmit`:
  no errors. ESLint on the changed files: no findings. Tests ran with `NEXT_PUBLIC_API_BASE_URL` pointed at a
  dead local address. Playwright e2e not run.
- Not done: not checked in a browser against a running backend.

## Known issues or not done yet

- The WhatsApp form still calls the app secret optional (see the backend note of 2026-11-28 on the Callback URL).
