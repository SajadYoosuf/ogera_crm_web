# WhatsApp Templates — Web Module Guide

> Covers the full frontend lifecycle: list → create draft → submit to Meta → edit → delete.
> Read this before touching any file in `src/features/whatsapp/api/templates.ts`,
> `src/components/settings/TemplatesTab.tsx`, or `src/components/settings/TemplateEditor.tsx`.
>
> For the backend counterpart see `ogera_crm_backend-leads/docs/modules/whatsapp-templates.md`.

---

## 1. Where it lives in the app

**Route:** Settings (`/dashboard/settings`) → WhatsApp tab → Templates sub-tab

**Component tree:**

```
SettingsView
  └─ WhatsAppTab (credentials, send config)
  └─ TemplatesTab          ← list, filter, sync, delete, opens editor
       └─ TemplateEditor   ← full-screen form + live preview
```

**Permission gate:** `isLeadHead(user)` controls whether edit/create/delete buttons are shown.
Read-only view is available to all authenticated staff. The backend enforces its own permission
checks (`settings.wa_templates: read / create / update / delete`) independently.

---

## 2. File map

```
src/features/whatsapp/api/templates.ts    Types, API functions, utility helpers
src/components/settings/TemplatesTab.tsx  List view + actions (sync, delete, open editor)
src/components/settings/TemplateEditor.tsx  Full-screen form + live preview
src/components/settings/waControls.ts    Shared Tailwind class strings for WhatsApp UI
src/components/settings/ui.tsx           Shared Panel, Toast, Spinner, ErrorBlock
```

---

## 3. Types (templates.ts)

### `WhatsAppTemplate` — what the backend returns

```ts
type WhatsAppTemplate = {
  id: number;
  name: string;             // e.g. "order_confirmation"
  language: string;         // BCP-47, e.g. "en_US", "ml"
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  header_type: "text" | "image" | "video" | "document" | null;
  header_content: string | null;      // text header value
  header_media_url: string | null;    // URL on our server
  header_handle: string | null;       // Meta Resumable Upload handle
  body_text: string;
  footer_text: string | null;
  buttons: TemplateButton[] | null;
  sample_values: { body: string[]; header: string[] } | null;
  status: TemplateStatus;
  meta_template_id: string | null;    // null = DRAFT (not yet at Meta)
  rejection_reason: string | null;
  quality_score: "GREEN" | "YELLOW" | "RED" | null;
  submission_error: string | null;
  last_submitted_at: string | null;
  created_at: string;
  updated_at: string | null;
  // computed by backend
  body_variable_count: number;
  header_variable_count: number;
  can_edit: boolean;    // false while PENDING / DISABLED / IN_APPEAL / PENDING_DELETION
  can_submit: boolean;  // true only for DRAFTs (meta_template_id is null)
};
```

### `WhatsAppTemplateInput` — what the form sends

Same shape minus the computed/server-set fields (`id`, `status`, `meta_template_id`, etc.).

### `TemplateStatus` — all 8 values

```ts
"DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "PAUSED" | "DISABLED" | "IN_APPEAL" | "PENDING_DELETION"
```

See §4 for what each means in the UI.

### Constants

| Export | Value | Use |
|---|---|---|
| `TEMPLATE_LIMITS` | `{ body: 1024, footer: 60, headerText: 60, buttonText: 25, buttons: 10, urlButtons: 2 }` | Live counters and maxLength attributes |
| `LANGUAGES` | 32-entry array `{ code, label }` | Language picker; Indian languages listed first |

---

## 4. Status display (TemplatesTab)

| Status | Badge label | Badge colour | `can_edit` | `can_submit` | What to show the user |
|---|---|---|---|---|---|
| DRAFT | "Draft" | Grey | ✓ | ✓ | "Send to Meta" button is active |
| PENDING | "In review" | Amber | ✗ | ✗ | No edit/submit; Meta is reviewing |
| APPROVED | "Approved" | Green | ✓ | ✗ | Edit button available; saving re-submits |
| REJECTED | "Rejected" | Red | ✓ | ✗ | Show `rejection_reason`, hint to edit and resubmit |
| PAUSED | "Paused" | Orange | ✓ | ✗ | Edit available |
| DISABLED | "Disabled" | Red | ✗ | ✗ | Read-only |
| IN_APPEAL | "In appeal" | Amber | ✗ | ✗ | Read-only |
| PENDING_DELETION | "Being deleted" | Grey | ✗ | ✗ | Read-only |

**Quality dot** (GREEN / YELLOW / RED): a small coloured circle beside the template name, shown
only when `quality_score` is set. Title attribute shows "Quality: GREEN" etc.

**Rejection reason display:**
```tsx
{t.rejection_reason && t.status === "REJECTED" && (
  <p className="text-xs text-rose-700">Meta's reason: {t.rejection_reason}</p>
)}
{t.status === "REJECTED" && t.can_edit && !t.can_submit && canEdit && (
  <p className="text-xs text-[#6B7080]">
    Edit the template to address the issue, then submit it again for review.
  </p>
)}
```

**Submission error** (last Meta API error): shown in red below the status when `submission_error`
is set. This persists until the next successful save or submit.

---

## 5. API functions (templates.ts)

All functions call `apiCall<T>(token, method, path, body?, timeoutMs?)` from `src/lib/api/auth`.
`uploadTemplateMedia` uses raw `fetch` because it sends `multipart/form-data`.

| Function | Method | Path | Timeout | Notes |
|---|---|---|---|---|
| `listTemplates(token, { status?, search? })` | GET | `/whatsapp/templates` | default | Returns `{ items, total }` |
| `createTemplate(token, input)` | POST | `/whatsapp/templates` | default | Saves a local draft; no Meta call |
| `updateTemplate(token, id, input)` | PUT | `/whatsapp/templates/:id` | **120 s** | Triggers Resumable Upload + Meta edit if already submitted |
| `submitTemplate(token, id)` | POST | `/whatsapp/templates/:id/submit` | **120 s** | Triggers Resumable Upload + Meta submit |
| `syncTemplates(token)` | POST | `/whatsapp/templates/sync` | 60 s | Pulls all templates from Meta |
| `deleteTemplate(token, id)` | DELETE | `/whatsapp/templates/:id` | 30 s | Deletes locally and on Meta |
| `uploadTemplateMedia(token, file, baseUrl)` | POST | `/whatsapp/templates/media` | 60 s | Sends `multipart/form-data`; returns `{ url, kind }` |

**Why 120 s for update and submit:** The backend Resumable Upload to Meta for video files can take
up to 120 seconds (`UPLOAD_TIMEOUT = 120.0`). The frontend timeout must exceed this.

---

## 6. TemplatesTab — list view

### State

| State | Type | Purpose |
|---|---|---|
| `items` | `WhatsAppTemplate[] \| null` | Full list from API; null while loading |
| `filter` | string | Status filter (`""` = all) |
| `search` | string | Name search (client-side, filters `items`) |
| `editing` | `WhatsAppTemplate \| "new" \| null` | Drives editor open/closed |
| `confirmId` | `number \| null` | Which template is in delete-confirm state |
| `busy` | boolean | Disables buttons during any async op |
| `notice` | `{ text, tone }` | Toast shown after save / sync / delete |
| `formError` | string | Error from the last save attempt, forwarded to editor |

### Filtering

Filtering is done client-side on the already-loaded `items` array using `useMemo`:
- `filter` matches `t.status` exactly
- `search` matches `t.name` with `includes(needle)` (case-insensitive)

The API also accepts `?status=` and `?search=` params but the tab loads the full list once
and filters locally to avoid extra round-trips.

### Save flow

```
onSave(input, thenSubmit)
  1. editing === "new"  → createTemplate     (POST)
     editing is a template → updateTemplate  (PUT)
  2. if thenSubmit → submitTemplate          (POST /:id/submit)
  3. setEditing(null)
  4. show Toast: "Sent to Meta for review." or "Draft saved."
  5. reload full list
```

If save succeeds but submit fails, the draft is now in the list (step 5 runs even on submit error).

### Delete confirm flow

```
Click Delete  → setConfirmId(t.id)      (shows inline confirm)
Click Cancel  → setConfirmId(null)
Click Delete  → deleteTemplate(token, id)
              → show Toast
              → reload list
```

Confirm text: `"Delete here and on Meta?"` for submitted templates; `"Delete this draft?"` for DRAFTs.

---

## 7. TemplateEditor — form

### Form state (`Form` type)

```ts
type Form = {
  name: string;
  language: string;
  category: TemplateCategory;
  headerType: "" | TemplateHeaderType;
  headerContent: string;       // text header
  headerMediaUrl: string;      // URL after upload, or manual URL
  body: string;
  footer: string;
  buttons: TemplateButton[];
  bodySamples: string[];       // one per {{N}} variable in body
  headerSample: string;        // one value if header text has {{1}}
};
```

`formFrom(template)` initialises the form from an existing `WhatsAppTemplate` or empty strings for
a new one. `inputFromForm(f)` converts it back to `WhatsAppTemplateInput` for the API call, counting
variables and building the `sample_values` object.

### Field locking after first submit

Once a template is at Meta (`!can_submit`, i.e. `meta_template_id` is not null):

- **Name** — `disabled` (input is read-only)
- **Language** — replaced with a locked display badge
- **Category** — replaced with a locked display badge
- **Save button** — label changes to "Save and resubmit to Meta"
- **"Save and send to Meta" button** — hidden (not shown for already-submitted templates)
- An amber warning banner: "This template is already with Meta. Saving sends your changes for a new review…"

### Header section

| `headerType` | UI shown |
|---|---|
| `""` (None) | Nothing extra |
| `"text"` | Text input, `maxLength=60`, variable hint |
| `"image"` | File picker + URL input + image preview tag |
| `"video"` | File picker + URL input (no preview) |
| `"document"` | File picker (PDF only) + URL input |

**File accept attributes:**
```ts
{ image: "image/jpeg,image/png", video: "video/mp4,video/3gpp", document: "application/pdf" }
```
Document is **PDF only** — Meta Cloud API rejects Word, Excel, and PowerPoint for template headers.

**Media URL handling:**
1. User clicks "Upload file" → hidden `<input type="file">` triggers
2. `handleMediaFile(file)` → `uploadTemplateMedia(token, file, UPLOAD_API_BASE_URL)`
3. Backend saves to `{UPLOAD_DIR}/{tenant}/wa-templates/wa-{kind}-{uuid12}.{ext}`
4. Returns `{ url: "/uploads/ventino/wa-templates/wa-image-abc.jpg", kind: "image" }`
5. If `url` starts with `/`, prefix with `MEDIA_ORIGIN` (= `NEXT_PUBLIC_MEDIA_BASE_URL`) so the
   stored link is an absolute URL Meta can fetch
6. URL is stored in `form.headerMediaUrl`

**Image preview:** shown immediately after upload as an `<img>` tag using `headerMediaUrl` (absolute).
Video and document do not show a preview.

**URL/handle priority (at submit time — backend):** `header_handle` is preferred if set.
`header_media_url` is the fallback. The frontend always stores `header_media_url` after upload;
the backend does the Resumable Upload and stores the resulting `header_handle` in the DB.

### Body variables

- "Add variable" button appends `{{N+1}}` to the body (N = last existing variable number)
- `variableIndices(text)` returns sorted unique `{{N}}` numbers from any string
- When body has variables, a "Sample values" fieldset appears with one input per variable
- Sample values are required by Meta for review — the backend validates they are non-empty

### Live preview (right panel, sticky on desktop)

```
┌─────────────────────────┐
│ [header text in bold]   │
│ [media placeholder box] │  (image/video/document)
│ Message body text       │
│ Footer text             │
└─────────────────────────┘
  [ Button 1 ]
  [ Button 2 ]
```

`fillSamples(text, samples)` replaces `{{N}}` with the Nth sample value (or leaves the placeholder
if no sample is set). Preview updates live as the user types.

### Bottom action bar

| Button | Visible when | Action |
|---|---|---|
| "Save draft" / "Save and resubmit to Meta" | Always | `onSave(input, false)` |
| "Save and send to Meta" | DRAFT only (`!submitted`) | `onSave(input, true)` |
| "Cancel" | Always | `onCancel()` |

`canSave` guard: name and body must both be non-empty, and `busy` must be false.

---

## 8. URL resolution for media

Three environment variables control media URL handling:

| Variable | Used in | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `API_BASE_URL` in `src/lib/api/auth.ts` | Backend base URL for all API calls |
| `NEXT_PUBLIC_UPLOAD_BASE_URL` | `UPLOAD_API_BASE_URL` | Base URL for the media upload endpoint (defaults to `API_BASE_URL`) |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | `MEDIA_ORIGIN` | Host prefix added to relative `/uploads/…` URLs for display and Meta fetch |

**Local dev:** Only `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` is needed. Media URLs stay
relative (`/uploads/...`) or use `http://localhost:8000` as the host — Meta cannot fetch these,
but the backend dry-run mode works without an actual Meta fetch.

**Production:** Set `NEXT_PUBLIC_MEDIA_BASE_URL=https://api.crm.ogera.biz` (or wherever uploads
are served). This makes the stored URL absolute so Meta can fetch the sample image/video/PDF when
reviewing the template.

If `UPLOAD_API_BASE_URL` is not set, uploads go to the same host as `API_BASE_URL`.

---

## 9. End-to-end flow — new template with image header

```
1. User clicks "New template" → setEditing("new")

2. TemplateEditor mounts with formFrom(null) → empty form

3. User fills in name, language (en_US), category (MARKETING), headerType (image)

4. User clicks "Upload file" → file picker → picks logo.png
   handleMediaFile(logo.png)
     POST /whatsapp/templates/media  (multipart, 60 s timeout)
     ← { url: "/uploads/ventino/wa-templates/wa-image-abc123def.png", kind: "image" }
   form.headerMediaUrl = "https://api.crm.ogera.biz/uploads/ventino/wa-templates/wa-image-abc.png"
   Image preview appears immediately

5. User writes body: "Hi {{1}}, your order is ready!"
   "Sample values" fieldset appears with one input for {{1}}
   User types "Sajad" as the sample

6. User adds a Quick Reply button "Track order"

7. User clicks "Save and send to Meta"
   onSave(inputFromForm(f), thenSubmit=true)
     POST /whatsapp/templates          (create draft)
     ← { id: 42, status: "DRAFT", can_submit: true, ... }
     POST /whatsapp/templates/42/submit  (120 s timeout)
       Backend: reads wa-image-abc.png from disk
              → Resumable Upload to Meta (120 s)
              → POST /{waba_id}/message_templates with header_handle
       ← { id: 42, status: "PENDING", meta_template_id: "meta_123", can_submit: false }
   setEditing(null)
   Toast: "Sent to Meta for review."
   List reloads → template shows "In review" badge

8. Meta reviews (minutes to days)
   → Webhook fires message_template_status_update: APPROVED
     (or user clicks "Sync from Meta")
   → status = "APPROVED"
   List shows green "Approved" badge

9. User edits the template (body change)
   PUT /whatsapp/templates/42  (120 s timeout)
   Backend: calls POST /{meta_template_id} with new components
   status → PENDING again, amber "In review" badge

10. User wants to delete
    Click Delete → confirm dialog "Delete here and on Meta?"
    Click Delete again
    DELETE /whatsapp/templates/42
    Backend: DELETE /{waba_id}/message_templates?name=...&hsm_id=...
    Template removed from list
```

---

## 10. Sync from Meta

"Sync from Meta" button (top-right of list, only for `canEdit` users):

```
POST /whatsapp/templates/sync  (60 s timeout)
← { fetched: 12, created: 0, updated: 12 }
Toast: "Synced 12 templates from Meta (0 new, 12 updated)."
List reloads
```

Use this when:
- Webhook is not set up and statuses are stale
- Templates were created directly in Meta Business Manager
- After an appeal resolves

---

## 11. Error handling

| Error source | Where it appears |
|---|---|
| Load failure | `ErrorBlock` with retry button (replaces the whole tab) |
| Save / submit failure | `formError` prop on `TemplateEditor` → red alert banner inside the form |
| Upload failure | `uploadError` state → red text below the upload button in the editor |
| Sync / delete failure | `notice` state → `Toast` above the list |

Validation errors from the backend are single sentences (e.g. "Button 2 needs a URL"). The
form does not duplicate server-side validation; it only prevents blank name/body from being sent.

---

## 12. Accessibility notes

- Status badge has `data-testid="tpl-status-{id}"` for integration tests
- Body preview has `data-testid="tpl-preview-body"`
- File input is hidden; upload button has visible label text
- Edit and Delete buttons have `aria-label="{action} {template.name}"` for screen readers
- Filter select has `aria-label="Filter by status"`, search input has `aria-label="Search templates"`
