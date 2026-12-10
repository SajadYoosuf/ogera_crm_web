"use client";

/** Podium for the first three places, a ranked list after them, and a quiet group for everyone without a figure. */

import Link from "next/link";
import { describeDelta, formatValue } from "../kpi";
import { type Entry, type Placed, standings } from "../leaderboard";
import type { Better, Kind } from "../types";
import { Avatar, Card, Delta, Note } from "./ui";

type Props = { entries: Entry[]; kind: Kind; better: Better; href: (id: number) => string };

const NUMBER = "font-['Sora',system-ui,sans-serif] font-bold tabular-nums";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]";
const detail = (e: Entry) => [e.role_name, e.branch].filter(Boolean).join(", ");

/** Only a real change is shown. */
function Change({ e, kind, better }: { e: Entry; kind: Kind; better: Better }) {
  const d = describeDelta(e, kind, better);
  return d && d.tone !== "flat" ? <Delta cell={e} kind={kind} better={better} /> : null;
}

function Podium({ people, kind, better, href }: { people: Placed[] } & Omit<Props, "entries">) {
  const columns = people.length === 1 ? "" : people.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-[1fr_1.2fr_1fr]";
  // On a wide screen first place stands in the middle; on a phone it is simply on top.
  const order = people.length === 3 ? ["sm:order-2", "sm:order-1", "sm:order-3"] : [];
  return (
    <ol aria-label="Top places" className={`grid min-w-0 gap-3 sm:items-end ${columns}`}>
      {people.map((e, i) => {
        const first = e.place === 1;
        return (
          <li key={e.id} className={`min-w-0 ${order[i] ?? ""}`}>
            <Link href={href(e.id)} className={`flex min-w-0 items-center gap-4 rounded-[20px] border p-4 sm:flex-col sm:gap-3 sm:text-center ${FOCUS} ${first ? "border-[#0E4D3A] bg-[#0E4D3A] sm:py-7" : "border-[#E6EBE8] bg-white hover:bg-[#F7F9F8] sm:py-5"}`}>
              <span className="relative shrink-0">
                <Avatar name={e.name} size={first ? 60 : 48} />
                <span aria-label={`Place ${e.place}`} className={`${NUMBER} absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 text-[12px] ${first ? "border-[#0E4D3A] bg-[#E59A1A] text-[#1A1C21]" : "border-white bg-[#0E4D3A] text-white"}`}>{e.place}</span>
              </span>
              <span className="min-w-0 flex-1 sm:w-full sm:flex-none">
                <span className={`block truncate text-sm font-semibold ${first ? "text-white" : "text-[#1A1C21]"}`}>{e.name}</span>
                <span className={`block truncate text-xs ${first ? "text-[#CDE7DA]" : "text-[#8A8F9C]"}`}>{detail(e)}</span>
                <span className={`${NUMBER} mt-2 block truncate leading-none ${first ? "text-[30px] text-white" : "text-[22px] text-[#1A1C21]"}`}>{formatValue(e.value, kind)}</span>
                <span className="mt-2 flex flex-wrap items-center gap-2 sm:justify-center">
                  {e.share !== null ? <span className={`text-[11.5px] ${first ? "text-[#CDE7DA]" : "text-[#8A8F9C]"}`}>{e.share}% of team</span> : null}
                  <Change e={e} kind={kind} better={better} />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export function Board({ entries, kind, better, href }: Props) {
  if (entries.length === 0) return <Card><Note>No employees to rank yet.</Note></Card>;
  const { podium, rest, unplaced } = standings(entries, better);
  // A rate is read against 100, everything else against the largest figure on the board.
  const max = kind === "rate" ? 100 : Math.max(0, ...[...podium, ...rest].map((e) => Number(e.value)));

  return (
    <>
      {podium.length === 0 && rest.length === 0 ? <Card><Note>Nobody has a figure for this in the period, so there is no ranking yet.</Note></Card> : null}
      {podium.length > 0 ? <Podium people={podium} kind={kind} better={better} href={href} /> : null}

      {rest.length > 0 ? (
        <Card>
          <ol aria-label="Ranking" className="divide-y divide-[#EEF1EF]">
            {rest.map((e) => (
              <li key={e.id}>
                <Link href={href(e.id)} className={`flex min-h-16 min-w-0 items-center gap-3 rounded-lg py-2.5 hover:bg-[#F7F9F8] ${FOCUS}`}>
                  <span className={`${NUMBER} w-6 shrink-0 text-center text-[15px] text-[#0E4D3A]`}>{e.place}</span>
                  <Avatar name={e.name} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#1A1C21]">{e.name}</span>
                    <span className="mt-1.5 block h-2 rounded-r bg-[#F0F3F1]"><i className="block h-2 rounded-r bg-[#0E7A4F]" style={{ width: max && Number(e.value) > 0 ? `${Math.max(2, (Number(e.value) * 100) / max)}%` : 0 }} /></span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-sm font-semibold tabular-nums text-[#1A1C21]">{formatValue(e.value, kind)}</span>
                    {e.share !== null ? <span className="text-[11.5px] text-[#8A8F9C]">{e.share}% of team</span> : null}
                    <Change e={e} kind={kind} better={better} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      {unplaced.length > 0 ? (
        <Card title="Not ranked" hint={`${unplaced.length} ${unplaced.length === 1 ? "person has" : "people have"} nothing recorded for this in the period.`}>
          <ul aria-label="Not ranked" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {unplaced.map((e) => (
              <li key={e.id} className="min-w-0">
                <Link href={href(e.id)} className={`flex min-h-14 min-w-0 items-center gap-3 rounded-xl bg-[#F7F9F8] px-3 py-2 hover:bg-[#EEF3F0] ${FOCUS}`}>
                  <Avatar name={e.name} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-[#3A3E4A]">{e.name}</span>
                    <span className="block truncate text-[11.5px] text-[#8A8F9C]">{detail(e)}</span>
                  </span>
                  <Change e={e} kind={kind} better={better} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
