import type { UptimeHour } from "../shared/api.ts";
import { HOUR_MS } from "../shared/history.ts";

export type Tick = {
  at: number;
  label: string;
};

/** Dollars per hour in one ledger hour; the hour still open is scaled by the part of it that was read. */
export function hourRate(hour: UptimeHour, until: number): number {
  const read = Math.min(HOUR_MS, until - hour.start);
  return read > 0 ? (hour.dollars * HOUR_MS) / read : 0;
}

/** The filled steps of one box, in a 1 × 1 space: x is the time from `from` to `until`, y is the rate against `top`. */
export function uptimePath(hours: UptimeHour[], from: number, until: number, top: number): string {
  const x = (at: number) => ((at - from) / (until - from)).toFixed(5);
  return hours
    .filter((hour) => hour.start < until && hour.dollars > 0)
    .map((hour) => {
      const height = Math.min(1, Math.max(0.06, hourRate(hour, until) / top));
      return `M${x(hour.start)} 1V${(1 - height).toFixed(4)}H${x(Math.min(hour.start + HOUR_MS, until))}V1Z`;
    })
    .join("");
}

export function hourAt(share: number, from: number, until: number): number {
  const last = Math.floor((until - 1) / HOUR_MS) * HOUR_MS;
  return Math.min(last, Math.max(from, Math.floor((from + share * (until - from)) / HOUR_MS) * HOUR_MS));
}

export function uptimeTicks(from: number, until: number): Tick[] {
  const hours = (until - from) / HOUR_MS;
  const step = hours <= 8 ? 1 : hours <= 30 ? 4 : 24;
  const ticks: Tick[] = [];
  for (let at = from; at < until; at += HOUR_MS) {
    const date = new Date(at);
    const hour = date.getHours();
    if (hour % step !== 0) continue;
    ticks.push({ at, label: hour === 0 ? date.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : date.toLocaleTimeString("en-US", { hour: "numeric" }) });
  }
  return ticks;
}
