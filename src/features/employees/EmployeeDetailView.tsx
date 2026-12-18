"use client";

/** /dashboard/employees/[id] — one person: how to reach them, where they sit in the team, and their account. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Phone } from "lucide-react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, EmptyState, Modal, Skeleton, UiIcon, buttonClass, cn, toast } from "@/components/ui";
import { ON_DARK_BUTTON, RECORD_BAND, RecordFacts, RecordPanel } from "@/components/ui/Record";
import { ApiError } from "@/lib/api/auth";
import { deleteEmployee, type Employee } from "@/lib/api/employees";
import { Avatar, formatDate, formatPhone, roleLabel, useTeam } from "./shared";
import { TeamError } from "./TeamError";

function Person({ employee }: { employee: Employee }) {
  return (
    <Link href={`/dashboard/employees/${employee.id}`} className="group flex items-center gap-3 rounded-control py-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
      <Avatar employee={employee} className="!size-9 !text-xs" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-navy-900 group-hover:text-brand-700">{employee.name}</span>
        <span className="block truncate text-xs capitalize text-navy-500">{roleLabel(employee.role)}</span>
      </span>
    </Link>
  );
}

export default function EmployeeDetailView({ id }: { id: number }) {
  const router = useRouter();
  const team = useTeam();
  const { token, viewer, employees, branchName } = team;
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const employee = employees.find((e) => e.id === id);
  const manager = employee?.manager_id ? employees.find((e) => e.id === employee.manager_id) : undefined;
  const reports = employee ? employees.filter((e) => e.manager_id === employee.id) : [];
  const isSelf = employee?.id === viewer?.id;

  async function remove() {
    if (!employee || !token) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteEmployee(token, employee.id);
      toast.success(`${employee.name} was removed.`);
      router.push("/dashboard/employees");
    } catch (error) {
      setDeleteError(error instanceof ApiError ? error.message : "Employee could not be deleted. Please try again.");
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Employee</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>
      <BackLink sticky href="/dashboard/employees" label="Back to employees" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        {team.status === "loading" ? (
          <div className="space-y-4" role="status" aria-label="Loading employee"><Skeleton className="h-44 w-full" /><Skeleton className="h-40 w-full" /></div>
        ) : team.error ? (
          <TeamError error={team.error} onRetry={team.reload} />
        ) : !employee ? (
          <EmptyState icon="inbox" title="That employee isn't here" description="They may have been removed, or your role can't see them." action={<Link href="/dashboard/employees" className={buttonClass("secondary")}>See the team</Link>} />
        ) : (
          <div className="space-y-4 sm:space-y-5">
            <section aria-label="Employee summary" className={cn("relative isolate overflow-clip rounded-card p-4 text-white shadow-lg sm:p-6", RECORD_BAND)}>
              <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-brand-600/25 blur-3xl" />
              <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <Avatar employee={employee} className={cn("!size-16 !text-xl", employee.is_active && "!bg-brand-300 !text-navy-900")} />
                  <div className="min-w-0">
                    <h2 className="break-words text-2xl font-semibold tracking-[-0.015em] sm:text-[28px]">{employee.name}{isSelf && <span className="ml-2 align-middle text-sm font-normal text-white/60">(you)</span>}</h2>
                    <p className="mt-1 text-sm text-white/70">
                      <span className="capitalize">{roleLabel(employee.role)}</span>
                      {employee.branch && <>, {branchName(employee.branch)}</>}
                    </p>
                    <span className={cn("mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-medium", employee.is_active ? "bg-brand-300 text-navy-900" : "bg-white/15 text-white")}>{employee.is_active ? "Active" : "Inactive, can't sign in"}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 lg:justify-end">
                  {employee.phone && <a href={`tel:${employee.phone}`} className={buttonClass("secondary", "md", ON_DARK_BUTTON)}><Phone className="size-4" aria-hidden="true" /> Call</a>}
                  <a href={`mailto:${employee.email}`} className={buttonClass("secondary", "md", ON_DARK_BUTTON)}>Email</a>
                  <Link href={`/dashboard/employees/${employee.id}/edit`} className={buttonClass("secondary", "md", ON_DARK_BUTTON)}><UiIcon name="pencil" /> Edit</Link>
                  {!isSelf && <Button variant="secondary" className={ON_DARK_BUTTON} onClick={() => { setDeleteError(""); setConfirming(true); }}><UiIcon name="trash" /> Delete</Button>}
                </div>
              </div>
            </section>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0 space-y-4">
                <RecordPanel title="Contact and account">
                  <RecordFacts items={[
                    { label: "Email", value: employee.email },
                    { label: "Phone", value: formatPhone(employee.phone) },
                    { label: "Branch", value: branchName(employee.branch) },
                    { label: "Member since", value: formatDate(employee.created_at) },
                    { label: "Last updated", value: formatDate(employee.updated_at) },
                  ]} />
                </RecordPanel>
                {reports.length > 0 && (
                  <RecordPanel title={`Reports to ${employee.name.split(" ")[0]} (${reports.length})`}>
                    <div className="grid gap-x-4 sm:grid-cols-2">{reports.map((person) => <Person key={person.id} employee={person} />)}</div>
                  </RecordPanel>
                )}
              </div>
              <RecordPanel title="Reports to">
                {manager ? <Person employee={manager} /> : <p className="text-sm text-navy-400">No manager set.</p>}
              </RecordPanel>
            </div>
          </div>
        )}
      </main>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        busy={deleting}
        size="sm"
        title="Delete employee?"
        description="They will no longer be able to sign in. Their email stays reserved and their records are kept."
        footer={
          <>
            <Button disabled={deleting} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button variant="destructive" loading={deleting} onClick={() => void remove()}>Delete employee</Button>
          </>
        }
      >
        <p className="text-sm font-medium text-navy-900">{employee?.name}</p>
        {deleteError && <p role="alert" className="mt-3 rounded-control border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-600">{deleteError}</p>}
      </Modal>
    </div>
  );
}
