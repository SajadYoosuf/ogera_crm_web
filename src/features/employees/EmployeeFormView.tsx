"use client";

/**
 * /dashboard/employees/new and /dashboard/employees/[id]/edit — create a login or change one, on its own page.
 * The dark panel shows the person as they will appear while the form is filled in.
 */

import { useMarkFormSaved } from "@/components/FreshForm";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Copy, Eye, EyeOff, Sparkles } from "lucide-react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, EmptyState, Input, Modal, Select, Skeleton, Switch, buttonClass, cn, initialsOf, toast } from "@/components/ui";
import { RECORD_BAND } from "@/components/ui/Record";
import { ApiError } from "@/lib/api/auth";
import { createEmployee, updateEmployee, type Employee } from "@/lib/api/employees";
import { isHiddenFromViewer } from "@/lib/shared/roles";
import { changes, copyText, generatePassword, initialValues, toIndianLocal, validate, type FormValues } from "./form";
import { roleLabel, useTeam } from "./shared";
import { TeamError } from "./TeamError";

const CARD = "rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5";
const HEADING = "mb-3 text-sm font-semibold text-navy-900";

/** id null = add a new employee. */
export default function EmployeeFormView({ id }: { id: number | null }) {
  const team = useTeam();
  const employee = id === null ? undefined : team.employees.find((e) => e.id === id);
  const back = id === null ? "/dashboard/employees" : `/dashboard/employees/${id}`;

  let body: ReactNode;
  if (team.status === "loading") body = <div className="space-y-4" role="status" aria-label="Loading"><Skeleton className="h-52 w-full" /><Skeleton className="h-40 w-full" /></div>;
  else if (team.error) body = <TeamError error={team.error} onRetry={team.reload} />;
  else if (id !== null && !employee) body = <EmptyState icon="inbox" title="That employee isn't here" description="They may have been removed, or your role can't see them." action={<Link href="/dashboard/employees" className={buttonClass("secondary")}>See the team</Link>} />;
  else body = <Fields key={employee?.id ?? "new"} team={team} employee={employee} back={back} />;

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">{id === null ? "New employee" : "Edit employee"}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>
      <BackLink sticky href={back} label={id === null ? "Back to employees" : "Back to employee"} />
      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">{body}</main>
    </div>
  );
}

function Fields({ team, employee, back }: { team: ReturnType<typeof useTeam>; employee: Employee | undefined; back: string }) {
  const router = useRouter();
  const markSaved = useMarkFormSaved();
  const { token, viewer, roles, branches, all, branchName } = team;
  const isSelf = !!employee && employee.id === viewer?.id;

  // Managers cannot assign the admin role. An inactive role is offered only to someone who already holds it.
  const roleOptions = roles
    .filter((r) => (r.is_active || r.slug === employee?.role) && !isHiddenFromViewer(viewer?.role, r.slug))
    .map(({ slug, name }) => ({ slug, name }));
  if (employee?.role && !roleOptions.some((r) => r.slug === employee.role)) roleOptions.unshift({ slug: employee.role, name: roleLabel(employee.role) });

  const [start] = useState(() => initialValues(employee, roleOptions.find((r) => r.slug === "sales_executive")?.slug ?? roleOptions[0]?.slug ?? ""));
  const [values, setValues] = useState<FormValues>(start);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const dirty = JSON.stringify(values) !== JSON.stringify(start);
  const errors = validate(values, employee);
  const shown = (key: keyof FormValues) => (tried ? errors[key] : undefined);

  // Warn before a reload or tab close throws away unsaved work.
  useEffect(() => {
    if (!dirty || saving) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  const cancel = () => (dirty ? setLeaving(true) : router.push(back));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setTried(true);
    setServerError("");
    if (Object.keys(errors).length > 0) { setServerError("Fix the marked fields, then save."); return; }
    if (!token) { setServerError("Sign in again before saving."); return; }
    setSaving(true);
    try {
      if (employee) {
        const patch = changes(employee, values);
        if (Object.keys(patch).length > 0) await updateEmployee(token, employee.id, patch);
        toast.success(Object.keys(patch).length > 0 ? `${values.name.trim()} was updated.` : "No changes to save.");
        markSaved();
        router.push(back);
      } else {
        const created = await createEmployee(token, {
          name: values.name.trim(), email: values.email.trim(), role: values.role, password: values.password,
          ...(values.phone ? { phone: `+91${values.phone}` } : {}),
          ...(values.branch ? { branch: values.branch } : {}),
          ...(values.manager ? { manager_id: Number(values.manager) } : {}),
        });
        toast.success(`${values.name.trim()} was added to the team.`);
        markSaved();
        router.push(`/dashboard/employees/${created.id}`);
      }
    } catch (error) {
      if (error instanceof ApiError && error.kind === "invalid_credentials") { router.push("/"); return; }
      setServerError(error instanceof ApiError ? error.message : "Employee could not be saved. Please try again.");
      setSaving(false);
    }
  }

  const saveLabel = saving ? "Saving…" : employee ? "Save changes" : "Add employee";
  const errorBox = serverError && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-600">{serverError}</p>;
  const managerName = all.find((e) => String(e.id) === values.manager)?.name;

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          <section aria-labelledby="employee-person" className={CARD}>
            <h2 id="employee-person" className={HEADING}>Person</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input wrapperClassName="sm:col-span-2" label="Full name" required autoFocus={!employee} maxLength={120} value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Anu Raj" error={shown("name")} />
              <Input label="Email" required type="email" value={values.email} onChange={(e) => set("email", e.target.value)} placeholder="anu@ogera.com" error={shown("email")} />
              <Input label="Phone" type="tel" inputMode="numeric" autoComplete="tel-national" leading="+91" className="pl-11" value={values.phone} onChange={(e) => set("phone", toIndianLocal(e.target.value))} placeholder="98765 43210" error={shown("phone")} />
            </div>
          </section>

          <section aria-labelledby="employee-work" className={CARD}>
            <h2 id="employee-work" className={HEADING}>Work</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Select label="Role" value={values.role} disabled={isSelf} hint={isSelf ? "You can't change your own role." : undefined} onChange={(e) => set("role", e.target.value)} className="capitalize">
                {roleOptions.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
              </Select>
              <Select label="Branch" value={values.branch} onChange={(e) => set("branch", e.target.value)}>
                <option value="">No branch</option>
                {branches.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
              </Select>
              <Select label="Reports to" value={values.manager} onChange={(e) => set("manager", e.target.value)}>
                <option value="">No manager</option>
                {all.filter((e) => e.is_active && e.id !== employee?.id).map((e) => <option key={e.id} value={String(e.id)}>{`${e.name} (${roleLabel(e.role)})`}</option>)}
              </Select>
            </div>
          </section>

          <section aria-labelledby="employee-signin" className={CARD}>
            <h2 id="employee-signin" className={HEADING}>Sign-in</h2>
            <div className="flex flex-wrap items-start gap-2">
              <Input wrapperClassName="min-w-56 flex-1" label={employee ? "New password" : "Password"} type={showPassword ? "text" : "password"} autoComplete="new-password" value={values.password} onChange={(e) => set("password", e.target.value)} placeholder={employee ? "Leave blank to keep the current one" : "8+ characters, a letter and a digit"} error={shown("password")} />
              <div className="flex gap-2 sm:pt-[26px]">
                <Button variant="ghost" aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Button>
                <Button variant="ghost" aria-label="Copy password" title="Copy password" disabled={!values.password} onClick={() => void copyText(values.password).then((ok) => (ok ? toast.success("Password copied.") : toast.error("Couldn't copy. Select the password and copy it yourself.")))}><Copy className="size-4" /></Button>
                <Button onClick={() => { set("password", generatePassword()); setShowPassword(true); }} leadingIcon={<Sparkles className="size-4" aria-hidden="true" />}>Generate</Button>
              </div>
            </div>
            {!employee && <p className="mt-2 text-xs text-navy-500">Copy the password and share it with them before saving. It can’t be read back later.</p>}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[140px]">
          <section aria-label="Preview" className={cn("relative isolate overflow-clip rounded-card p-5 text-white shadow-lg", RECORD_BAND)}>
            <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 -z-10 size-64 rounded-full bg-brand-600/25 blur-3xl" />
            <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-brand-300 text-lg font-semibold text-navy-900">{initialsOf(values.name.trim() || "?")}</span>
            <p className="mt-3 break-words text-xl font-semibold">{values.name.trim() || "New team member"}</p>
            <p className="text-sm text-white/70">
              <span className="capitalize">{roleOptions.find((r) => r.slug === values.role)?.name ?? roleLabel(values.role)}</span>
              {values.branch && <>, {branchName(values.branch)}</>}
            </p>
            <p className="mt-2 text-sm text-white/60">{managerName ? `Reports to ${managerName}` : "No manager"}</p>
            <div className="mt-4 hidden space-y-2 lg:block">
              {errorBox}
              <Button type="submit" variant="primary" className="w-full" loading={saving}>{saveLabel}</Button>
              <Button variant="ghost" className="w-full text-white/75 hover:bg-white/10 hover:text-white" disabled={saving} onClick={cancel}>Cancel</Button>
            </div>
          </section>
          {employee && (
            <section aria-label="Access" className={CARD}>
              <Switch label="Account active" description={isSelf ? "You can't deactivate your own account." : "Inactive employees can't sign in."} checked={values.is_active} disabled={isSelf} onCheckedChange={(v) => set("is_active", v)} />
            </section>
          )}
        </aside>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 mt-4 space-y-2 border-t border-navy-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-7 sm:px-7 lg:hidden">
        {errorBox}
        <div className="flex justify-end gap-3">
          <Button disabled={saving} onClick={cancel}>Cancel</Button>
          <Button type="submit" variant="primary" loading={saving}>{saveLabel}</Button>
        </div>
      </div>

      <Modal
        open={leaving}
        onClose={() => setLeaving(false)}
        size="sm"
        title="Discard your changes?"
        description="What you typed will be lost."
        footer={
          <>
            <Button onClick={() => setLeaving(false)}>Keep editing</Button>
            <Button variant="destructive" onClick={() => router.push(back)}>Discard</Button>
          </>
        }
      >
        <p className="text-sm text-navy-700">{values.name.trim() || "New team member"}</p>
      </Modal>
    </form>
  );
}
