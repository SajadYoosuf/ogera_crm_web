# WhatsApp template languages tab, and WhatsApp connection hidden from company users (web)

Date: 2026-12-10
Backend counterpart: [docs/changes/2026-12-10-whatsapp-languages-and-send-config.md](../../../ogera_crm_backend-leads/docs/changes/2026-12-10-whatsapp-languages-and-send-config.md) (in `ogera_crm_backend-leads/`)

## What changed

- **`src/components/settings/WhatsAppLanguagesTab.tsx`** (new): Settings → "WhatsApp languages". Lists the template languages and their on/off state. Admins and managers can add a language from a dropdown of 12 Meta codes (en_US, en_GB, en, ml, hi, ta, kn, ar, fr, de, es, pt_BR) and turn one on or off. Read-only for other roles.
- **`src/lib/api/settings.ts`**: adds `whatsapp_language` to `ENUM_CATEGORIES`, and a `createLanguage(token, code, label)` call that sends the Meta code as the value.
- **`src/components/settings/SettingsView.tsx`**:
  - Adds the "WhatsApp languages" section (lead heads only, like the other head-only sections).
  - **Removes the "WhatsApp" connection section** from the Settings list, so company users no longer see it. The `whatsapp` tab key, its render line and `WhatsAppTab.tsx` are still in the code, so the screen can be restored by adding the section back.

## Access / data impact

- Company users no longer see the WhatsApp connection screen (phone number ID, WABA ID, token, app secret). Nothing in the app currently lets Ogera staff enter those values for a company. They must be set directly in the database or by a script until a platform screen exists.
- Language list: visible to lead heads (admin and manager) and editable by them. Other roles don't see the section.
- No data migration. The language rows are created by the backend at startup.

## Verification

- `npx tsc --noEmit`: passes.
- `npx eslint` on `SettingsView.tsx`, `WhatsAppLanguagesTab.tsx` and `settings.ts`: passes.
- Not done: the tab and the hidden section were not checked in the browser. No signed-in session was run against the backend. No unit test was added for the language tab.

## Known issues or not done yet

- The dropdown has 12 codes hard-coded in the tab file. Check the list against Meta's supported language codes before release, and add the codes your templates need.
- Renaming a language isn't in the tab (only add and on/off).
- Template creation and the template picker don't use the language list yet. Each template needs a language field that saves one of these codes.
- The WhatsApp templates section is still visible to company leads. Decide whether it should be hidden with the connection screen.
- Hidden WhatsApp connection screen: the replacement (a staff-only screen or script) isn't built.
