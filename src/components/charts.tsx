"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FlowBucket, TrendPoint } from "@/lib/finance";
import { compactAxis, formatIDR, formatSignedIDR } from "@/lib/finance";
import styles from "./charts.module.css";

function useChartWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setWidth(Math.round(node.getBoundingClientRect().width));
    const frame = requestAnimationFrame(update);
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return [ref, width] as const;
}

function smoothLine(points: Array<[number, number]>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  let path = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    path += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return path;
}

function labelIndices(count: number, plotWidth: number, minGap: number): Set<number> {
  const indices = new Set<number>();
  if (count === 0) return indices;
  const maxLabels = Math.max(2, Math.floor(plotWidth / minGap));
  const step = Math.max(1, Math.ceil(count / maxLabels));
  for (let index = 0; index < count; index += step) indices.add(index);
  if (!indices.has(count - 1) && count > 1) {
    const lastShown = Math.max(...indices);
    if ((count - 1 - lastShown) * (plotWidth / Math.max(1, count - 1)) >= minGap * 0.9) indices.add(count - 1);
  }
  return indices;
}

export function BalanceAreaChart({
  points,
  height = 200,
  tone = "dark",
  ariaLabel,
}: {
  points: TrendPoint[];
  height?: number;
  tone?: "dark" | "light";
  ariaLabel?: string;
}) {
  const [ref, width] = useChartWidth();
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId().replace(/:/g, "");
  const toneClass = tone === "dark" ? styles.chartDark : styles.chartLight;

  const padding = { top: 16, right: 10, bottom: 26, left: 42 };
  const plotWidth = Math.max(10, width - padding.left - padding.right);
  const plotHeight = Math.max(10, height - padding.top - padding.bottom);

  const values = points.map((point) => point.balance);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 0;
  const rawRange = rawMax - rawMin;
  const pad = rawRange === 0 ? Math.max(1000, Math.abs(rawMax) * 0.05) : rawRange * 0.16;
  const minValue = rawRange === 0 && rawMax === 0 ? 0 : rawMin - pad;
  const maxValue = rawMax + pad;
  const valueSpan = Math.max(1, maxValue - minValue);
  const xFor = (index: number) => padding.left + (points.length <= 1 ? plotWidth / 2 : (plotWidth * index) / (points.length - 1));
  const yFor = (value: number) => padding.top + plotHeight * (1 - (value - minValue) / valueSpan);

  const coords: Array<[number, number]> = points.map((point, index) => [xFor(index), yFor(point.balance)]);
  const linePath = smoothLine(coords);
  const bottomY = padding.top + plotHeight;
  const areaPath = linePath ? `${linePath} L ${coords[coords.length - 1][0].toFixed(2)} ${bottomY} L ${coords[0][0].toFixed(2)} ${bottomY} Z` : "";
  const ticks = [0, 1, 2, 3].map((step) => minValue + (valueSpan * step) / 3);
  const tickIndices = labelIndices(points.length, plotWidth, 42);

  function handlePointer(event: React.PointerEvent<SVGSVGElement>) {
    if (points.length === 0 || width === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const ratio = Math.min(1, Math.max(0, (x - padding.left) / plotWidth));
    setActive(Math.round(ratio * (points.length - 1)));
  }

  const summary = points.length
    ? `Grafik tren saldo dari ${points[0].label} sebesar ${formatIDR(points[0].balance)} hingga ${points[points.length - 1].label} sebesar ${formatIDR(points[points.length - 1].balance)}.`
    : "Belum ada data tren saldo.";

  const activePoint = active !== null ? points[active] : null;
  const activeX = active !== null ? xFor(active) : 0;
  const activeY = active !== null ? yFor(points[active].balance) : 0;

  return (
    <div ref={ref} className={`${styles.chartWrap} ${toneClass}`} style={{ height }}>
      {width > 0 && points.length > 0 && (
        <svg
          className={styles.svg}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel ?? summary}
          onPointerMove={handlePointer}
          onPointerDown={handlePointer}
          onPointerLeave={() => setActive(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--fill-start)" />
              <stop offset="100%" stopColor="var(--fill-end)" />
            </linearGradient>
          </defs>
          {ticks.map((tickValue) => {
            const y = yFor(tickValue);
            return (
              <g key={tickValue}>
                <line className={styles.gridLine} x1={padding.left} x2={width - padding.right} y1={y} y2={y} />
                <text className={styles.axisText} x={padding.left - 8} y={y + 3} textAnchor="end">
                  {compactAxis(Math.round(tickValue))}
                </text>
              </g>
            );
          })}
          {points.map((point, index) =>
            tickIndices.has(index) ? (
              <text key={`${point.date}-${index}`} className={styles.axisText} x={xFor(index)} y={height - 7} textAnchor="middle">
                {point.label}
              </text>
            ) : null,
          )}
          <path d={areaPath} fill={`url(#${gradientId})`} />
          <path className={styles.trendLine} d={linePath} />
          {active !== null && (
            <line className={styles.guideLine} x1={activeX} x2={activeX} y1={padding.top} y2={bottomY} />
          )}
          <circle className={styles.dot} cx={coords[coords.length - 1][0]} cy={coords[coords.length - 1][1]} r={4} />
          {active !== null && active !== points.length - 1 && (
            <circle className={styles.dot} cx={activeX} cy={activeY} r={4.5} />
          )}
        </svg>
      )}
      {activePoint && width > 0 && (
        <div
          className={styles.tooltip}
          style={{
            left: Math.min(width - 64, Math.max(64, activeX)),
            top: Math.max(52, activeY),
          }}
        >
          <span className={styles.tooltipLabel}>{activePoint.label}</span>
          <strong>{formatIDR(activePoint.balance)}</strong>
        </div>
      )}
    </div>
  );
}

export function CashflowBars({
  buckets,
  height = 240,
  tone = "light",
}: {
  buckets: FlowBucket[];
  height?: number;
  tone?: "dark" | "light";
}) {
  const [ref, width] = useChartWidth();
  const [active, setActive] = useState<number | null>(null);
  const toneClass = tone === "dark" ? styles.chartDark : styles.chartLight;

  const padding = { top: 16, right: 8, bottom: 28, left: 44 };
  const plotWidth = Math.max(10, width - padding.left - padding.right);
  const plotHeight = Math.max(10, height - padding.top - padding.bottom);
  const bottomY = padding.top + plotHeight;
  const maxValue = Math.max(1, ...buckets.map((bucket) => Math.max(bucket.income, bucket.expense)));
  const topValue = maxValue * 1.16;
  const yFor = (value: number) => padding.top + plotHeight * (1 - value / topValue);
  const groupWidth = buckets.length ? plotWidth / buckets.length : plotWidth;
  const gap = Math.min(7, Math.max(2, groupWidth * 0.16));
  const barWidth = Math.max(3, Math.min(16, (groupWidth - gap * 2.4) / 2));
  const ticks = [0, 1, 2, 3].map((step) => (topValue * step) / 3);
  const tickIndices = labelIndices(buckets.length, plotWidth, 34);

  function handlePointer(event: React.PointerEvent<SVGSVGElement>) {
    if (!buckets.length || width === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const index = Math.floor((x - padding.left) / groupWidth);
    setActive(Math.min(buckets.length - 1, Math.max(0, index)));
  }

  const activeBucket = active !== null ? buckets[active] : null;
  const activeX = active !== null ? padding.left + groupWidth * (active + 0.5) : 0;
  const totalIncome = buckets.reduce((sum, bucket) => sum + bucket.income, 0);
  const totalExpense = buckets.reduce((sum, bucket) => sum + bucket.expense, 0);

  return (
    <div ref={ref} className={`${styles.chartWrap} ${toneClass}`} style={{ height }}>
      {width > 0 && buckets.length > 0 && (
        <svg
          className={styles.svg}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Grafik arus kas: total pemasukan ${formatIDR(totalIncome)} dan total pengeluaran ${formatIDR(totalExpense)}.`}
          onPointerMove={handlePointer}
          onPointerDown={handlePointer}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((tickValue) => {
            const y = yFor(tickValue);
            return (
              <g key={tickValue}>
                <line className={styles.gridLine} x1={padding.left} x2={width - padding.right} y1={y} y2={y} />
                <text className={styles.axisText} x={padding.left - 8} y={y + 3} textAnchor="end">
                  {compactAxis(Math.round(tickValue))}
                </text>
              </g>
            );
          })}
          {buckets.map((bucket, index) => {
            const groupX = padding.left + groupWidth * index;
            const center = groupX + groupWidth / 2;
            const incomeHeight = Math.max(bucket.income > 0 ? 2 : 0, bottomY - yFor(bucket.income));
            const expenseHeight = Math.max(bucket.expense > 0 ? 2 : 0, bottomY - yFor(bucket.expense));
            const dim = active !== null && active !== index;
            const incomeX = center - gap / 2 - barWidth;
            const expenseX = center + gap / 2;
            return (
              <g key={`${bucket.label}-${index}`}>
                {active === index && (
                  <rect className={styles.colHover} x={groupX + 1} y={padding.top} width={Math.max(1, groupWidth - 2)} height={plotHeight} rx={5} />
                )}
                {bucket.income > 0 && (
                  <rect
                    className={`${styles.barIncome} ${dim ? styles.barDim : ""}`}
                    x={incomeX}
                    y={bottomY - incomeHeight}
                    width={barWidth}
                    height={incomeHeight}
                    rx={Math.min(3, barWidth / 2)}
                  />
                )}
                {bucket.expense > 0 && (
                  <rect
                    className={`${styles.barExpense} ${dim ? styles.barDim : ""}`}
                    x={expenseX}
                    y={bottomY - expenseHeight}
                    width={barWidth}
                    height={expenseHeight}
                    rx={Math.min(3, barWidth / 2)}
                  />
                )}
                {tickIndices.has(index) && (
                  <text className={styles.axisText} x={center} y={height - 8} textAnchor="middle">
                    {bucket.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {activeBucket && width > 0 && (
        <div
          className={styles.tooltip}
          style={{
            left: Math.min(width - 72, Math.max(72, activeX)),
            top: Math.max(60, yFor(Math.max(activeBucket.income, activeBucket.expense))),
          }}
        >
          <span className={styles.tooltipLabel}>{activeBucket.label}</span>
          <div className={styles.tooltipRow}>
            <span>Pemasukan</span>
            <b>{formatIDR(activeBucket.income)}</b>
          </div>
          <div className={styles.tooltipRow}>
            <span>Pengeluaran</span>
            <b>{formatIDR(activeBucket.expense)}</b>
          </div>
          <div className={styles.tooltipDivider} />
          <div className={styles.tooltipRow}>
            <span>Arus kas</span>
            <b>{formatSignedIDR(activeBucket.income - activeBucket.expense)}</b>
          </div>
        </div>
      )}
    </div>
  );
}

export type DonutSegment = {
  id: string;
  label: string;
  value: number;
  percentage: number;
  color: string;
};

export function DonutChart({
  segments,
  total,
  centerCaption,
  highlightId,
  onHover,
  onSelect,
  size = 196,
}: {
  segments: DonutSegment[];
  total: number;
  centerCaption: string;
  highlightId?: string | null;
  onHover?: (id: string | null) => void;
  onSelect?: (id: string) => void;
  size?: number;
}) {
  const highlighted = segments.find((segment) => segment.id === highlightId) ?? null;
  const gapPercent = segments.length > 1 ? 1.2 : 0;
  const radius = 41;
  const prepared = segments.map((segment, index) => {
    const percent = total > 0 ? (segment.value / total) * 100 : 0;
    const offset = segments.slice(0, index).reduce((sum, previous) => sum + (total > 0 ? (previous.value / total) * 100 : 0), 0);
    return { segment, percent, draw: Math.max(0.4, percent - gapPercent), dashOffset: -offset };
  });

  return (
    <div className={styles.donutWrap} style={{ width: size, height: size }}>
      <svg className={styles.donutSvg} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Komposisi ${centerCaption.toLowerCase()}: ${segments.map((segment) => `${segment.label} ${segment.percentage}%`).join(", ")}.`}>
        <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--track)" strokeWidth="12.5" />
        {prepared.map(({ segment, draw, dashOffset }) => {
          const dim = highlightId ? highlightId !== segment.id : false;
          return (
            <circle
              key={segment.id}
              className={`${styles.donutSegment} ${dim ? styles.donutDim : ""}`}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={highlightId === segment.id ? 14.5 : 12.5}
              strokeDasharray={`${draw} ${100 - draw}`}
              strokeDashoffset={dashOffset}
              pathLength={100}
              transform="rotate(-90 50 50)"
              onPointerEnter={() => onHover?.(segment.id)}
              onPointerLeave={() => onHover?.(null)}
              onClick={() => onSelect?.(segment.id)}
            />
          );
        })}
        <circle cx="50" cy="50" r={30.5} fill="var(--surface)" stroke="transparent" />
      </svg>
      <div className={styles.donutCenter}>
        <span className={styles.donutCaption}>{highlighted ? highlighted.label : centerCaption}</span>
        <strong className={styles.donutValue}>{highlighted ? `${highlighted.percentage}%` : formatIDR(total)}</strong>
        {highlighted && <span className={styles.donutSub}>{formatIDR(highlighted.value)}</span>}
      </div>
    </div>
  );
}
