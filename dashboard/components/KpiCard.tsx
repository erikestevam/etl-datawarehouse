"use client";

import React from "react";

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
  children: React.ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  rightSlot,
  children,
  className = "",
}: ChartCardProps) {
  return (
    <section
      className={`rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-xs flex flex-col min-h-0 ${className}`}
    >
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#0A1E46] truncate">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-[11px] text-slate-500 truncate">
              {subtitle}
            </p>
          )}
        </div>
        {rightSlot}
      </div>
      <div className="flex-1 min-h-0 w-full">{children}</div>
    </section>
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
