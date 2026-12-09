"use client";

import { useRef, useState, type ReactNode } from "react";
import { BarList, Button, Card, Checkbox, DropdownMenu, Popover, SelectMenu, Switch, Tabs, Tooltip, CardHeader, ColumnChart, DonutChart, Drawer, EmptyState, ErrorState, IconButton, Input, Modal, Select, Skeleton, StatTile, StatusPill, Textarea, TrendChart, UiIcon, formatNumber, type StatusTone } from "@/components/ui";

const NAVY = [
  ["50", "bg-navy-50", "#F2F6FB", "Canvas"],
  ["100", "bg-navy-100", "#E1E8F0", "Hover, chips"],
  ["200", "bg-navy-200", "#C4D2E1", "Borders"],
  ["300", "bg-navy-300", "#A1B2C4", "Dividers"],
  ["400", "bg-navy-400", "#7A8CA6", "Icons, disabled"],
  ["500", "bg-navy-500", "#557392", "Muted text"],
  ["600", "bg-navy-600", "#34506D", "Body text"],
  ["700", "bg-navy-700", "#1B3B5A", "Hover on navy"],
  ["800", "bg-navy-800", "#112A46", "Sidebar, headings"],
  ["900", "bg-navy-900", "#0A1B2E", "Deepest"],
] as const;

const BRAND = [
  ["50", "bg-brand-50", "#EAF6F0", "Tint"],
  ["100", "bg-brand-100", "#CDE9DB", "Selected"],
  ["300", "bg-brand-300", "#34D399", "On navy"],
  ["600", "bg-brand-600", "#0E7A4F", "Action"],
  ["700", "bg-brand-700", "#0B6641", "Hover"],
  ["800", "bg-brand-800", "#094F33", "Pressed"],
] as const;

const TONES: Array<[StatusTone, string]> = [
  ["info", "New"],
  ["warning", "Contacted"],
  ["success", "Won"],
  ["danger", "Overdue"],
  ["brand", "Assigned"],
  ["neutral", "Not sent"],
];

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-t border-navy-200 pt-8">
      <h2 className="text-[17px] font-semibold tracking-[-0.011em] text-navy-900">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-sm leading-5 text-navy-500">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Swatches({ items }: { items: ReadonlyArray<readonly [string, string, string, string]> }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {items.map(([step, cls, hex, use]) => (
        <div key={step}>
          <div className={`h-12 rounded-control border border-navy-900/10 ${cls}`} />
          <p className="mt-1.5 text-[13px] font-medium text-navy-800">{step}</p>
          <p className="text-xs tabular-nums text-navy-500">{hex}</p>
          <p className="text-xs text-navy-500">{use}</p>
        </div>
      ))}
    </div>
  );
}

const LEADS = [
  { name: "Ajeesh Kannampallil", phone: "+91 98765 43210", tone: "info" as const, status: "New", value: "12,400" },
  { name: "Shaiju Master", phone: "+91 90471 22018", tone: "warning" as const, status: "Contacted", value: "8,900" },
  { name: "Nabeel Basheer", phone: "+91 81189 14209", tone: "success" as const, status: "Won", value: "1,11,111" },
];

const DAYS = Array.from({ length: 30 }, (_, i) => {
  const wave = Math.round(8 + 6 * Math.sin(i / 3) + (i % 5));
  return { label: `${i + 1} Nov`, values: { created: wave, converted: Math.max(0, Math.round(wave / 4 - (i % 3))) } };
});
const REVENUE = DAYS.map((d, i) => ({ label: d.label, values: { revenue: 40000 + i * 2500 + (i % 4) * 6000 } }));
const STATUS = [
  { key: "new", label: "New", count: 210 },
  { key: "contacted", label: "Contacted", count: 64 },
  { key: "attempt", label: "Attempt to contact", count: 31 },
  { key: "quoted", label: "Quotation sent", count: 12 },
  { key: "won", label: "Won", count: 5 },
];

export function DesignSystemView() {
  const [owner, setOwner] = useState<string | undefined>();
  const [notify, setNotify] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const nameError = submitted && name.trim() === "" ? "Enter a name for this lead." : undefined;

  function save() {
    setSubmitted(true);
    if (name.trim() === "") return;
    setSaving(true);
    window.setTimeout(() => {
      setSaving(false);
      setModal(false);
      setSubmitted(false);
      setName("");
    }, 1200);
  }

  return (
    <main className="min-h-dvh bg-navy-50 px-5 py-10 text-navy-600 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-10">
        <header>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-navy-900">Design system</h1>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-navy-500">Tokens and shared components for the Ogera CRM redesign. This page exists in development only.</p>
        </header>

        <Section title="Colour" note="Navy carries structure: text, borders, canvas and the sidebar. Green is only for actions, active states and success.">
          <div className="space-y-6">
            <Swatches items={NAVY} />
            <Swatches items={BRAND} />
          </div>
        </Section>

        <Section title="Type" note="Inter for everything, with Noto Sans Malayalam for Malayalam text. Weight and size build the hierarchy.">
          <Card>
            <div className="space-y-4">
              <p className="text-2xl font-semibold tracking-[-0.02em] text-navy-900">Leads this month</p>
              <p className="text-[17px] font-semibold tracking-[-0.011em] text-navy-900">Follow-ups needing attention</p>
              <p className="max-w-xl text-sm leading-5">Ajeesh asked for a quotation on Tuesday. Call him back before the offer expires on 25 December.</p>
              <p className="text-[13px] leading-5 text-navy-500">Created by Irshad, assigned to Shaiju</p>
              <p className="text-3xl font-semibold tabular-nums tracking-[-0.02em] text-navy-900">₹5,84,200</p>
              <p className="text-sm text-navy-800">ലീഡുകൾ, ഇന്നത്തെ ഫോളോ-അപ്പ്, വിൽപ്പന</p>
            </div>
          </Card>
        </Section>

        <Section title="Buttons" note="One green button per view. Everything else is secondary or ghost. Loading keeps the width and blocks clicks.">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">Add lead</Button>
              <Button>Export</Button>
              <Button variant="ghost">Cancel</Button>
              <Button variant="danger">Delete lead</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" loading>Saving</Button>
              <Button variant="primary" disabled>Add lead</Button>
              <Button disabled>Export</Button>
              <Button size="sm">Small</Button>
              <Button variant="primary" size="sm">Small</Button>
              <IconButton label="Refresh" icon="refresh" />
              <IconButton label="Search" icon="search" variant="secondary" />
            </div>
          </div>
        </Section>

        <Section title="Fields" note="A visible label above every field, a hint when it helps, and an error that says what to do. Errors never rely on colour alone.">
          <Card>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Full name" placeholder="Mujeeb Rahman" />
              <Input label="Phone number" required hint="India numbers have 10 digits." placeholder="98765 43210" leading="+91" inputMode="tel" />
              <Input label="Email" error="Enter an email like name@company.com." defaultValue="ajeesh@" />
              <Input label="Branch" disabled defaultValue="Perinthalmanna" />
              <Select label="Source" defaultValue="walk-in">
                <option value="walk-in">Walk-in</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="field">Field visit</option>
              </Select>
              <Input label="Search" placeholder="Name or phone" leading={<UiIcon name="search" />} />
              <Textarea label="Notes" wrapperClassName="sm:col-span-2" placeholder="Anything useful for the next person who calls." />
            </div>
          </Card>
        </Section>

        <Section title="Status" note="Each meaning has one tone on every screen. The label is always text.">
          <div className="flex flex-wrap items-center gap-3">
            {TONES.map(([tone, label]) => (
              <StatusPill key={tone} tone={tone}>{label}</StatusPill>
            ))}
            <StatusPill tone="success" size="sm" dot={false}>Paid</StatusPill>
          </div>
        </Section>

        <Section title="In context" note="How the pieces sit together. Numbers use tabular figures so columns line up.">
          <Card padded={false}>
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <CardHeader title="Leads" description="211 new this month" />
              <Button variant="primary" onClick={() => setModal(true)}>Add lead</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead>
                  <tr className="border-y border-navy-100 bg-navy-50/70 text-[13px] text-navy-500">
                    <th className="px-5 py-2.5 font-medium">Name</th>
                    <th className="px-3 py-2.5 font-medium">Phone</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 text-right font-medium">Value (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {LEADS.map((lead) => (
                    <tr key={lead.name} onClick={() => setDrawer(true)} className="cursor-pointer border-b border-navy-100 last:border-0 hover:bg-navy-50/70">
                      <td className="px-5 py-3 font-medium text-navy-800">{lead.name}</td>
                      <td className="px-3 py-3 tabular-nums text-navy-500">{lead.phone}</td>
                      <td className="px-3 py-3"><StatusPill tone={lead.tone}>{lead.status}</StatusPill></td>
                      <td className="px-5 py-3 text-right tabular-nums text-navy-800">{lead.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </Section>

        <Section title="Menus and controls" note="Radix underneath, our styling on top. All of these handle keyboard, focus and screen readers.">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <div className="space-y-5">
                <SelectMenu
                  label="Assign to"
                  value={owner}
                  onValueChange={setOwner}
                  placeholder="Choose an employee"
                  hint="Rich rows and type-ahead; use the plain Select for short lists on phones."
                  options={[
                    { value: "irshad", label: "Irshad", description: "Perinthalmanna" },
                    { value: "shaiju", label: "Shaiju Master", description: "Kottakkal" },
                    { value: "shamil", label: "Shamil A", description: "Perinthalmanna" },
                    { value: "ajmal", label: "Ajmal", description: "Unavailable", disabled: true },
                  ]}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <DropdownMenu
                    label="Lead actions"
                    trigger={<Button leadingIcon={<UiIcon name="dots" />}>Actions</Button>}
                    items={[
                      { key: "edit", label: "Edit lead", onSelect: () => undefined },
                      { key: "assign", label: "Assign", onSelect: () => undefined },
                      { key: "sep", separator: true },
                      { key: "delete", label: "Delete lead", danger: true, onSelect: () => undefined },
                    ]}
                  />
                  <Popover
                    width="sm"
                    trigger={<Button leadingIcon={<UiIcon name="filter" />}>Filter</Button>}
                  >
                    <p className="mb-3 text-sm font-medium text-navy-900">Filter leads</p>
                    <Select label="Source" defaultValue="all"><option value="all">All sources</option><option>WhatsApp</option></Select>
                    <div className="mt-4 flex justify-end gap-2"><Button size="sm" variant="primary">Apply</Button></div>
                  </Popover>
                  <Tooltip label="Refresh the list"><IconButton label="Refresh" icon="refresh" /></Tooltip>
                </div>
                <Switch label="Email me about new leads" description="Takes effect immediately." checked={notify} onCheckedChange={setNotify} />
                <Checkbox label="I have called this customer" description="Needed before you can mark the lead as contacted." checked={agreed} onCheckedChange={setAgreed} />
              </div>
            </Card>
            <Card>
              <Tabs
                items={[
                  { value: "overview", label: "Overview", content: <p className="text-sm">Summary of the lead and its latest activity.</p> },
                  { value: "activity", label: "Activity", count: 12, content: <p className="text-sm">Calls, WhatsApp messages and notes in order.</p> },
                  { value: "quotes", label: "Quotations", count: 2, content: <p className="text-sm">Quotations sent to this customer.</p> },
                ]}
              />
            </Card>
          </div>
        </Section>

        <Section title="Charts" note="Recharts under one wrapper: green first, navy second, light gridlines, tabular numbers, a tooltip in the Card style, and a table of the numbers for screen readers.">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatTile label="New leads" value="211" hint="Created in these dates" change={{ text: "12%", direction: "up" }} trend={DAYS.map((d) => d.values.created)} />
              <StatTile label="Not contacted" value="212" hint="No activity logged" tone="warning" />
              <StatTile label="Overdue follow-ups" value="1" hint="Past their due time" tone="danger" change={{ text: "1", direction: "up", good: false }} />
              <StatTile label="Revenue" value="₹5,84,200" hint="This month" change={{ text: "8%", direction: "up" }} trend={REVENUE.map((d) => d.values.revenue)} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Leads created and converted" description="By day" />
                <ColumnChart title="Leads created and converted by day" series={[{ key: "created", label: "Created" }, { key: "converted", label: "Converted" }]} points={DAYS} />
              </Card>
              <Card>
                <CardHeader title="Revenue" description="Daily, in rupees" />
                <TrendChart title="Daily revenue" series={[{ key: "revenue", label: "Revenue" }]} points={REVENUE} format={(v) => `₹${formatNumber(v)}`} />
              </Card>
              <Card>
                <CardHeader title="Leads by status" description="All leads as they stand now" />
                <BarList items={STATUS} />
              </Card>
              <Card>
                <CardHeader title="Lead sources" />
                <DonutChart title="Lead sources" centerLabel="leads" slices={[{ key: "wa", label: "WhatsApp", value: 148 }, { key: "field", label: "Field visit", value: 41 }, { key: "walk", label: "Walk-in", value: 17 }, { key: "ref", label: "Referral", value: 5 }]} />
              </Card>
            </div>
          </div>
        </Section>

        <Section title="Empty, error and loading">
          <div className="grid gap-4 md:grid-cols-3">
            <Card padded={false}>
              <EmptyState title="No tasks due today" description="Follow-ups you schedule will show up here." action={<Button variant="primary">Schedule follow-up</Button>} />
            </Card>
            <ErrorState description="The server didn't respond. Your data is safe." onRetry={() => undefined} />
            <Card>
              <div className="space-y-3">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-9 w-28" />
              </div>
            </Card>
          </div>
        </Section>

        <Section title="Dialog and drawer" note="Dialog for a short task. Drawer when the list should stay in view. Both trap focus, close on Escape and give focus back.">
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setModal(true)}>Open dialog</Button>
            <Button onClick={() => setDrawer(true)}>Open drawer</Button>
          </div>
        </Section>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        busy={saving}
        initialFocus={nameRef}
        title="New lead"
        description="Save a new lead to the pipeline."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal(false)} disabled={saving}>Cancel</Button>
            <Button variant="primary" loading={saving} onClick={save}>{saving ? "Saving" : "Add lead"}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input ref={nameRef} label="Full name" required value={name} onChange={(event) => setName(event.target.value)} error={nameError} placeholder="Mujeeb Rahman" />
          <Input label="Phone number" leading="+91" inputMode="tel" placeholder="98765 43210" hint="India numbers have 10 digits." />
          <Select label="Branch" defaultValue="">
            <option value="" disabled>Select a branch</option>
            <option>Perinthalmanna</option>
            <option>Kottakkal</option>
          </Select>
        </div>
      </Modal>

      <Drawer
        open={drawer}
        onClose={() => setDrawer(false)}
        title="Ajeesh Kannampallil"
        description="Lead since 24 November"
        footer={<Button variant="primary" onClick={() => setDrawer(false)}>Done</Button>}
      >
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <StatusPill tone="info">New</StatusPill>
            <StatusPill tone="neutral">WhatsApp</StatusPill>
          </div>
          <dl className="grid grid-cols-[7rem_1fr] gap-y-3 text-sm">
            <dt className="text-navy-500">Phone</dt>
            <dd className="tabular-nums text-navy-800">+91 98765 43210</dd>
            <dt className="text-navy-500">Branch</dt>
            <dd className="text-navy-800">Perinthalmanna</dd>
            <dt className="text-navy-500">Assigned to</dt>
            <dd className="text-navy-800">Shaiju Master</dd>
          </dl>
        </div>
      </Drawer>
    </main>
  );
}
