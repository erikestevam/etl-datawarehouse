"use client";

import React from "react";
import { Maximize2, Minimize2 } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  accent?: "blue" | "navy" | "emerald" | "amber" | "rose";
  icon?: React.ReactNode;
}

const ACCENT_MAP: Record<NonNullable<KpiCardProps["accent"]>, string> = {
  blue: "border-t-[#0066FF] text-[#0066FF] bg-[#EAF3FF]",
  navy: "border-t-[#0A1E46] text-[#0A1E46] bg-[#E8EDF5]",
  emerald: "border-t-[#059669] text-[#059669] bg-[#ECFDF5]",
  amber: "border-t-[#D97706] text-[#D97706] bg-[#FFFBEB]",
  rose: "border-t-[#E11D48] text-[#E11D48] bg-[#FFF1F2]",
};

export function KpiCard({
  title,
  value,
  subtitle,
  accent = "blue",
  icon,
}: KpiCardProps) {
  const styles = ACCENT_MAP[accent];
  const [borderClass, textClass, badgeBg] = styles.split(" ");

  return (
    <div
      className={`rounded-xl bg-white border border-slate-200/80 border-t-4 ${borderClass} p-3 shadow-xs transition-shadow hover:shadow-sm`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
            {title}
          </p>
          <p className="mt-1 text-xl font-bold tracking-tight text-[#0A1E46] truncate">
            {value}
          </p>
          {subtitle && (
            <p className="mt-0.5 text-[11px] text-slate-500 leading-tight truncate">
              {subtitle}
            </p>
          )}
        </div>
        {icon && (
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${badgeBg} ${textClass}`}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

interface ChartCardProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  children: React.ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  rightSlot,
  isExpanded = false,
  onToggleExpand,
  children,
  className = "",
}: ChartCardProps) {
  return (
    <section
      className={`rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-xs flex flex-col min-h-0 ${className}`}
    >
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2 shrink-0">
        <div className="min-w-0 flex-1">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#0A1E46] truncate">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-[11px] text-slate-500 truncate">
              {subtitle}
            </p>
          )}
        </div>
        {(rightSlot || onToggleExpand) && (
          <div className="flex items-center gap-1.5 shrink-0">
            {rightSlot}
            {onToggleExpand && (
              <button
                type="button"
                onClick={onToggleExpand}
                title={
                  isExpanded
                    ? "Restaurar visualização em grade"
                    : "Expandir gráfico (80%)"
                }
                aria-label={
                  isExpanded ? "Restaurar grade" : "Expandir gráfico"
                }
                className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                  isExpanded
                    ? "border-blue-200 bg-blue-50 text-[#0066FF] hover:bg-blue-100"
                    : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-[#0A1E46]"
                }`}
              >
                {isExpanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        )}
      </div>
      <div className="flex-1 min-h-0 w-full">{children}</div>
    </section>
  );
}

export interface FocusChartItem {
  id: string;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  content: React.ReactNode;
}

interface ChartFocusContainerProps {
  expandedId: string | null;
  onSelect: (id: string | null) => void;
  items: FocusChartItem[];
  children: React.ReactNode;
}

export function ChartFocusContainer({
  expandedId,
  onSelect,
  items,
  children,
}: ChartFocusContainerProps) {
  if (!expandedId) {
    return <>{children}</>;
  }

  const active = items.find((item) => item.id === expandedId);
  if (!active) {
    return <>{children}</>;
  }

  const others = items.filter((item) => item.id !== expandedId);

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
      <div className="w-full lg:w-[80%] min-w-0 min-h-0 flex-1 flex flex-col">
        <ChartCard
          title={active.title}
          subtitle={active.subtitle}
          rightSlot={active.rightSlot}
          isExpanded
          onToggleExpand={() => onSelect(null)}
          className="h-full flex-1"
        >
          {active.content}
        </ChartCard>
      </div>

      <aside className="w-full lg:w-[20%] lg:min-w-[200px] shrink-0 flex lg:flex-col gap-2 overflow-auto">
        <div className="flex items-center justify-between gap-2 px-1 shrink-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Minimizados ({others.length})
          </span>
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-[#0066FF] hover:text-[#0066FF] transition"
          >
            <Minimize2 className="h-3 w-3" />
            Restaurar
          </button>
        </div>

        <div className="flex lg:flex-col gap-2 min-w-0 flex-1">
          {others.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="min-w-[180px] lg:min-w-0 flex-1 lg:flex-none rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xs hover:border-[#0066FF] hover:bg-blue-50/30 transition flex flex-col justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#0A1E46] line-clamp-2">
                  {item.title}
                </p>
                {item.subtitle && (
                  <p className="mt-1 text-[10px] text-slate-500 line-clamp-2">
                    {item.subtitle}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between text-[10px] font-semibold text-[#0066FF]">
                <span>Expandir (80%)</span>
                <Maximize2 className="h-3 w-3 shrink-0" />
              </div>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: string }>;
  allLabel?: string;
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = "Todos",
}: FilterSelectProps) {
  return (
    <label className="flex flex-col gap-0.5 min-w-[125px] flex-1">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2 text-xs font-medium text-[#0A1E46] outline-none transition focus:border-[#0066FF] focus:bg-white focus:ring-2 focus:ring-[#0066FF]/15"
      >
        <option value="ALL">{allLabel}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
