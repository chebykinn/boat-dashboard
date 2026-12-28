import { useEffect, useRef, useState } from "react";
import uPlot from "uplot";
import { HOUR_MS } from "../shared/history.ts";
import { onThemeChange } from "./theme.ts";

/** A color of styles.css, by its variable's name, so that charts follow the theme. */
export type Color = "--data-1" | "--data-2" | "--fg-3";

export type Series = {
  label: string;
  color: Color;
  dash?: number[];
  bars?: boolean;
  step?: boolean;
  format: (value: number) => string;
};

export type ChartProps = {
  label: string;
  data: uPlot.AlignedData;
  series: Series[];
  range?: [number, number];
  yFit?: boolean;
};

type Hover = {
  index: number;
  left: number;
  width: number;
};

const HEIGHT = 180;
const FONT = "11px 'IBM Plex Mono', ui-monospace, monospace";
const DAY_SECONDS = 24 * 3600;

const color = (name: string) => () => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const bars = uPlot.paths.bars!({ size: [0.8, 48], gap: 1 });
const stepped = uPlot.paths.stepped!({ align: 1 });

const day = (date: Date) => date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const clock = (date: Date) => date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function timeLabel(at: number, stepSeconds: number): string {
  const date = new Date(at * 1000);
  if (stepSeconds >= DAY_SECONDS || (date.getHours() === 0 && date.getMinutes() === 0)) return day(date);
  return stepSeconds >= 3600 ? date.toLocaleTimeString("en-US", { hour: "numeric" }) : clock(date);
}

function whenOf(at: number, hourly: boolean): string {
  if (!hourly) return `${day(new Date(at * 1000))}, ${clock(new Date(at * 1000))}`;
  const start = new Date(at * 1000 - HOUR_MS / 2);
  return `${day(start)}, ${clock(start)} – ${clock(new Date(start.getTime() + HOUR_MS))}`;
}

function optionsOf(read: () => ChartProps, width: number, onHover: (hover: Hover | null) => void): uPlot.Options {
  const props = read();
  return {
    width,
    height: HEIGHT,
    padding: [8, 0, 0, 0],
    cursor: {
      y: false,
      points: { size: 5, width: 0, fill: color("--fg") },
      drag: { x: false, y: false },
    },
    legend: { show: false },
    hooks: {
      setCursor: [
        (self) => {
          const { idx, left } = self.cursor;
          onHover(idx == null || left === undefined || left < 0 ? null : { index: idx, left: self.over.offsetLeft + left, width: self.width });
        },
      ],
    },
    scales: {
      x: {
        time: true,
        range: (_self, min, max) => read().range ?? [min, max],
      },
      y: {
        range: (_self, min, max) => (read().yFit && max > 0 ? [Math.max(0, min - Math.max(1, (max - min) * 0.2)), max + Math.max(1, (max - min) * 0.2)] : [0, max > 0 ? max * 1.15 : 1]),
      },
    },
    axes: [
      {
        stroke: color("--fg-3"),
        font: FONT,
        size: 28,
        gap: 6,
        space: 72,
        grid: { show: false },
        ticks: { stroke: color("--line"), width: 1, size: 4 },
        border: { show: true, stroke: color("--line"), width: 1 },
        values: (_self, ticks, _axis, _space, step) => ticks.map((tick) => timeLabel(tick, step)),
      },
      {
        stroke: color("--fg-3"),
        font: FONT,
        size: 56,
        gap: 8,
        space: 44,
        grid: { stroke: color("--line"), width: 1 },
        ticks: { show: false },
        values: (_self, ticks) => ticks.map((tick) => props.series[0]!.format(tick)),
      },
    ],
    series: [
      {},
      ...props.series.map(
        (series): uPlot.Series => ({
          label: series.label,
          stroke: color(series.color),
          width: series.bars ? 0 : 1.25,
          fill: series.bars ? color(series.color) : undefined,
          dash: series.dash,
          paths: series.bars ? bars : series.step ? stepped : undefined,
          points: { show: false },
          spanGaps: false,
        }),
      ),
    ],
  };
}

function Tip({ hover, data, series }: { hover: Hover; data: uPlot.AlignedData; series: Series[] }) {
  const at = data[0][hover.index];
  if (at === undefined) return null;
  const place = (element: HTMLDivElement | null) => {
    if (element) element.style.left = `${Math.max(0, Math.min(hover.width - element.offsetWidth, hover.left - element.offsetWidth / 2))}px`;
  };
  return (
    <div className="tip" ref={place} aria-hidden="true">
      {series.map((entry, index) => {
        const value = data[index + 1]?.[hover.index];
        const shown = value == null ? "—" : entry.format(value) || String(value);
        return <strong key={entry.label}>{series.length > 1 ? `${entry.label}: ${shown}` : shown}</strong>;
      })}
      <span>{whenOf(at, series.some((entry) => entry.bars))}</span>
    </div>
  );
}

export function Chart(props: ChartProps) {
  const holder = useRef<HTMLDivElement>(null);
  const plot = useRef<uPlot | null>(null);
  const latest = useRef(props);
  const [hover, setHover] = useState<Hover | null>(null);
  latest.current = props;

  useEffect(() => {
    const element = holder.current!;
    const made = new uPlot(optionsOf(() => latest.current, Math.max(100, element.clientWidth), setHover), latest.current.data, element);
    plot.current = made;
    const observer = new ResizeObserver(() => made.setSize({ width: Math.max(100, element.clientWidth), height: HEIGHT }));
    observer.observe(element);
    const redraw = () => made.redraw(false, true);
    const stopWatching = onThemeChange(redraw);
    void document.fonts.load(FONT).then(() => plot.current === made && redraw());
    return () => {
      stopWatching();
      observer.disconnect();
      made.destroy();
      plot.current = null;
    };
  }, [props.series.length]);

  useEffect(() => {
    plot.current?.setData(props.data, true);
  }, [props.data, props.range]);

  return (
    <div className="chart" role="img" aria-label={props.label}>
      <div ref={holder} />
      {hover && <Tip hover={hover} data={props.data} series={props.series} />}
    </div>
  );
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <span className="legend">
      {series.map((entry) => (
        <span key={entry.label}>
          <i style={{ background: `var(${entry.color})` }} />
          {entry.label}
        </span>
      ))}
    </span>
  );
}

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="muted">—</span>;
  const width = 120;
  const height = 22;
  const top = Math.max(...values, 0.05) * 1.2;
  const step = width / (values.length - 1);
  const line = values.map((value, index) => `${(index * step).toFixed(1)},${(height - 1 - (value / top) * (height - 2)).toFixed(1)}`).join(" ");
  return (
    <svg className="sparkline" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <line x1="0" x2={width} y1={height - 0.5} y2={height - 0.5} />
      <polyline points={line} />
    </svg>
  );
}
