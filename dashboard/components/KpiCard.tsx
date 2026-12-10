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
      className={`rounded-xl bg-white border border-slate-200/80 border-t-4 ${borderClass} p-4 shadow-sm transition-shadow hover:shadow-md`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
            {title}
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#0A1E46] sm:text-[26px]">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-500 leading-snug">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${badgeBg} ${textClass}`}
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
      className={`rounded-xl bg-white border border-slate-200/80 p-5 shadow-sm ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0A1E46]">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        {rightSlot}
      </div>
      {children}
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
    <label className="flex flex-col gap-1 min-w-[140px] flex-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-medium text-[#0A1E46] outline-none transition focus:border-[#0066FF] focus:bg-white focus:ring-2 focus:ring-[#0066FF]/15"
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
