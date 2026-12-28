import { memo, useState } from "react";
import type { CostRow, CostWindow, UptimeHour } from "../shared/api.ts";
import { HOUR_MS } from "../shared/history.ts";
import { dollars, duration } from "./live.ts";
import { hourAt, hourRate, uptimePath, uptimeTicks, type Tick } from "./timeline.ts";

const NAME_TAIL = 10;
const clock = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const day = (at: number) => new Date(at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

type RowProps = {
  row: CostRow;
  hours: UptimeHour[];
  from: number;
  until: number;
  top: number;
  ticks: Tick[];
};

function UptimeRow({ row, hours, from, until, top, ticks }: RowProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const share = (at: number) => (at - from) / (until - from);
  const percent = (at: number) => `${(share(at) * 100).toFixed(3)}%`;
  const start = picked === null ? null : hourAt(share(picked), from, until);
  const end = start === null ? 0 : Math.min(start + HOUR_MS, until);
  const hour = hours.find((entry) => entry.start === start);
  const middle = start === null ? 0 : share((start + end) / 2);
  const total = `${dollars(row.dollars)}, up ${duration(row.hours * HOUR_MS)}`;
  return (
    <div className="uptime-row">
      <div className="uptime-name" title={`${row.name} · ${row.id} · ${row.state}`}>
        <span>{row.name.slice(0, -NAME_TAIL)}</span>
        <span>{row.name.slice(-NAME_TAIL)}</span>
      </div>
      <div
        className="uptime-plot"
        role="img"
        tabIndex={0}
        aria-label={`${row.name}: ${total}. Use the arrow keys to read each hour.`}
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          setPicked(hourAt((event.clientX - bounds.left) / bounds.width, from, until));
        }}
        onPointerLeave={() => setPicked(null)}
        onFocus={(event) => event.currentTarget.matches(":focus-visible") && setPicked(until - 1)}
        onBlur={() => setPicked(null)}
        onKeyDown={(event) => {
          const move = event.key === "ArrowLeft" ? -HOUR_MS : event.key === "ArrowRight" ? HOUR_MS : 0;
          if (!move) return;
          event.preventDefault();
          setPicked(Math.min(until - 1, Math.max(from, (start ?? until) + move)));
        }}
      >
        {ticks.map((tick) => (
          <i key={tick.at} className="uptime-line" style={{ left: percent(tick.at) }} />
        ))}
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
          <path d={uptimePath(hours, from, until, top)} />
        </svg>
        {start !== null && (
          <>
            <i className="uptime-picked" style={{ left: percent(start), width: `${(share(end) - share(start)) * 100}%` }} />
            <div className="uptime-tip" role="status" style={middle > 0.5 ? { right: `${(1 - middle) * 100}%` } : { left: `${middle * 100}%` }}>
              <strong>{hour ? `$${hour.dollars.toFixed(3)} · up ${hour.upMs < 60_000 ? "<1m" : duration(hour.upMs)}` : "Down"}</strong>
              <span>{`${day(start)}, ${clock(start)} – ${end < start + HOUR_MS ? "now" : clock(end)}`}</span>
            </div>
          </>
        )}
      </div>
      <div className="uptime-cost">{dollars(row.dollars)}</div>
      <div className="uptime-up">{duration(row.hours * HOUR_MS)}</div>
    </div>
  );
}

export const Uptime = memo(function Uptime({ window }: { window: CostWindow }) {
  const { from, until } = window;
  if (until <= from) return <div className="empty">Reading usage from Boat…</div>;
  const rows = new Map(window.rows.map((row) => [row.id, row]));
  const top = Math.max(...window.uptime.flatMap((box) => box.hours.map((hour) => hourRate(hour, until))), 0.001);
  const ticks = uptimeTicks(from, until);
  return (
    <div className="uptime">
      <div className="uptime-row uptime-head">
        <div>Box</div>
        <div>{`Bar height is cost per hour, up to $${top.toFixed(3)}/h. Gaps: the box was down.`}</div>
        <div className="uptime-cost">Cost</div>
        <div className="uptime-up">Up</div>
      </div>
      {window.uptime.map((box) => {
        const row = rows.get(box.id);
        return row && <UptimeRow key={box.id} row={row} hours={box.hours} from={from} until={until} top={top} ticks={ticks} />;
      })}
      <div className="uptime-row uptime-axis" aria-hidden="true">
        <div />
        <div className="uptime-ticks">
          {ticks.map((tick) => (
            <span key={tick.at} style={{ left: `${((tick.at - from) / (until - from)) * 100}%` }}>
              {tick.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
});
