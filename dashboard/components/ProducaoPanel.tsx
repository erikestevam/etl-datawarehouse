"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarRange,
  ClipboardList,
  Factory,
  Layers,
  RotateCcw,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type BiProducaoMensal,
  MESES_PT,
  formatAnoMes,
  formatDecimal,
  formatInt,
} from "@/lib/supabase";
import { ChartCard, FilterSelect, KpiCard } from "./KpiCard";

interface ProducaoPanelProps {
  rows: BiProducaoMensal[];
}

const YEAR_COLORS: Record<number, string> = {
  2024: "#94A3B8",
  2025: "#0066FF",
  2026: "#059669",
};

export function ProducaoPanel({ rows }: ProducaoPanelProps) {
  const yearsAvailable = useMemo(() => {
    const set = new Set<number>();
    for (const r of rows) set.add(r.ano);
    return Array.from(set).sort((a, b) => a - b);
  }, [rows]);

  const [selectedYears, setSelectedYears] = useState<number[]>([]);
  const [colecao, setColecao] = useState("ALL");
  const [grupo, setGrupo] = useState("ALL");
  const [compareMode, setCompareMode] = useState<"SERIES" | "YOY">("SERIES");

  const activeYears =
    selectedYears.length > 0 ? selectedYears : yearsAvailable;

  const colecaoOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) set.add(r.colecao_nome ?? "Sem Coleção");
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((v) => ({ label: v, value: v }));
  }, [rows]);

  const grupoOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) set.add(r.grupo_nome ?? "Sem Grupo");
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((v) => ({ label: v, value: v }));
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (!activeYears.includes(r.ano)) return false;
      const col = r.colecao_nome ?? "Sem Coleção";
      const grp = r.grupo_nome ?? "Sem Grupo";
      if (colecao !== "ALL" && col !== colecao) return false;
      if (grupo !== "ALL" && grp !== grupo) return false;
      return true;
    });
  }, [rows, activeYears, colecao, grupo]);

  const kpis = useMemo(() => {
    let pecas = 0;
    let ordens = 0;
    const meses = new Set<string>();
    const colecoes = new Set<string>();
    for (const r of filteredRows) {
      pecas += Number(r.quantidade_produzida);
      ordens += r.total_ordens;
      meses.add(r.ano_mes);
      if (r.colecao_nome) colecoes.add(r.colecao_nome);
    }
    const mediaMensal = meses.size > 0 ? pecas / meses.size : 0;
    return {
      pecas,
      ordens,
      meses: meses.size,
      colecoes: colecoes.size,
      mediaMensal,
    };
  }, [filteredRows]);

  const seriesData = useMemo(() => {
    const map = new Map<
      string,
      { anoMes: string; label: string; pecas: number; ordens: number }
    >();
    for (const r of filteredRows) {
      const entry = map.get(r.ano_mes) ?? {
        anoMes: r.ano_mes,
        label: formatAnoMes(r.ano_mes),
        pecas: 0,
        ordens: 0,
      };
      entry.pecas += Number(r.quantidade_produzida);
      entry.ordens += r.total_ordens;
      map.set(r.ano_mes, entry);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.anoMes.localeCompare(b.anoMes)
    );
  }, [filteredRows]);

  const yoyData = useMemo(() => {
    const base = MESES_PT.map((mesLabel, idx) => {
      const obj: Record<string, string | number | null> = {
        mes: mesLabel,
        mesNum: idx + 1,
      };
      for (const y of activeYears) obj[String(y)] = null;
      return obj;
    });

    for (const r of filteredRows) {
      const idx = r.mes - 1;
      if (idx < 0 || idx > 11) continue;
      const key = String(r.ano);
      const current = Number(base[idx][key] ?? 0);
      base[idx][key] = current + Number(r.quantidade_produzida);
    }
    return base;
  }, [filteredRows, activeYears]);

  const topColecoes = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of filteredRows) {
      const col = r.colecao_nome ?? "Sem Coleção";
      map.set(col, (map.get(col) ?? 0) + Number(r.quantidade_produzida));
    }
    return Array.from(map.entries())
      .map(([nome, pecas]) => ({ nome, pecas }))
      .sort((a, b) => b.pecas - a.pecas)
      .slice(0, 10);
  }, [filteredRows]);

  const topGrupos = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of filteredRows) {
      const grp = r.grupo_nome ?? "Sem Grupo";
      map.set(grp, (map.get(grp) ?? 0) + Number(r.quantidade_produzida));
    }
    return Array.from(map.entries())
      .map(([nome, pecas]) => ({ nome, pecas }))
      .sort((a, b) => b.pecas - a.pecas)
      .slice(0, 10);
  }, [filteredRows]);

  const toggleYear = (yr: number) => {
    setSelectedYears((prev) => {
      if (prev.length === 0) {
        return [yr];
      }
      if (prev.includes(yr)) {
        const next = prev.filter((x) => x !== yr);
        return next;
      }
      return [...prev, yr].sort((a, b) => a - b);
    });
  };

  const resetFilters = () => {
    setSelectedYears([]);
    setColecao("ALL");
    setGrupo("ALL");
    setCompareMode("SERIES");
  };

  return (
    <div className="space-y-5">
      {/* Filtros + Seletor de Comparação Anual */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Anos (Multiseleção)
            </span>
            <div className="flex items-center gap-1.5 h-9">
              <button
                type="button"
                onClick={() => setSelectedYears([])}
                className={`h-9 rounded-lg px-3 text-xs font-semibold border transition ${
                  selectedYears.length === 0
                    ? "border-[#0066FF] bg-[#EAF3FF] text-[#0066FF]"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Todos
              </button>
              {yearsAvailable.map((yr) => {
                const isSelected =
                  selectedYears.length === 0 || selectedYears.includes(yr);
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => toggleYear(yr)}
                    className={`h-9 rounded-lg px-3 text-xs font-semibold border transition ${
                      selectedYears.includes(yr)
                        ? "border-[#0066FF] bg-[#0066FF] text-white shadow-xs"
                        : isSelected
                          ? "border-slate-200 bg-slate-50 text-[#0A1E46] hover:border-[#0066FF]/50"
                          : "border-slate-200 bg-white text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    {yr}
                  </button>
                );
              })}
            </div>
          </div>

          <FilterSelect
            label="Coleção"
            value={colecao}
            onChange={setColecao}
            options={colecaoOptions}
            allLabel="Todas as coleções"
          />
          <FilterSelect
            label="Grupo de Produto"
            value={grupo}
            onChange={setGrupo}
            options={grupoOptions}
            allLabel="Todos os grupos"
          />

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Visualização Temporal
            </span>
            <div className="inline-flex h-9 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setCompareMode("SERIES")}
                className={`rounded-md px-3 text-xs font-semibold transition ${
                  compareMode === "SERIES"
                    ? "bg-white text-[#0066FF] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                Série Contínua
              </button>
              <button
                type="button"
                onClick={() => setCompareMode("YOY")}
                className={`rounded-md px-3 text-xs font-semibold transition ${
                  compareMode === "YOY"
                    ? "bg-white text-[#0066FF] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                Comparar Anos (Jan–Dez)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0066FF]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Limpar
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Volume Produzido"
          value={`${formatInt(kpis.pecas)} pçs`}
          subtitle="Itens apontados em ordens de produção (Matriz)"
          accent="blue"
          icon={<Factory className="h-4 w-4" />}
        />
        <KpiCard
          title="Média Mensal Produzida"
          value={`${formatDecimal(kpis.mediaMensal, 0)} pçs/mês`}
          subtitle={`Considerando ${kpis.meses} meses com produção`}
          accent="emerald"
          icon={<CalendarRange className="h-4 w-4" />}
        />
        <KpiCard
          title="Apontamentos / Ordens"
          value={formatInt(kpis.ordens)}
          subtitle="Soma agregada por coleção × grupo × mês"
          accent="navy"
          icon={<ClipboardList className="h-4 w-4" />}
        />
        <KpiCard
          title="Coleções Produzidas"
          value={formatInt(kpis.colecoes)}
          subtitle="Sazonais, Verão e Fitness no recorte ativo"
          accent="amber"
          icon={<Layers className="h-4 w-4" />}
        />
      </div>

      {/* Evolução temporal / Comparação anual */}
      <ChartCard
        title={
          compareMode === "SERIES"
            ? "Evolução Mensal da Produção Industrial (Abr/2024 – Set/2026)"
            : "Comparação Sazonal Ano contra Ano (Janeiro a Dezembro)"
        }
        subtitle={
          compareMode === "SERIES"
            ? "Volume total de peças produzidas mês a mês conforme filtros selecionados"
            : "Sobreposição mensal para comparar o pico produtivo de 2024, 2025 e 2026"
        }
      >
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {compareMode === "SERIES" ? (
              <AreaChart
                data={seriesData}
                margin={{ top: 10, right: 20, left: 0, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="prodBlueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0066FF" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0066FF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#475569" }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${formatInt(Number(value ?? 0))} pçs`,
                    String(name ?? ""),
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="pecas"
                  name="Peças Produzidas"
                  stroke="#0066FF"
                  strokeWidth={2.5}
                  fill="url(#prodBlueGrad)"
                />
              </AreaChart>
            ) : (
              <LineChart
                data={yoyData}
                margin={{ top: 10, right: 20, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${formatInt(Number(value ?? 0))} pçs`,
                    `Ano ${String(name ?? "")}`,
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {activeYears.map((yr) => (
                  <Line
                    key={yr}
                    type="monotone"
                    dataKey={String(yr)}
                    name={String(yr)}
                    stroke={YEAR_COLORS[yr] ?? "#0A1E46"}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                    connectNulls={false}
                  />
                ))}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Top Coleções & Top Grupos (com Cross-Filtering ao clicar) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard
          title="Top 10 Coleções Produzidas"
          subtitle="Clique em uma coleção para filtrar os demais gráficos"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topColecoes}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="nome"
                  width={150}
                  tick={{ fontSize: 11, fill: "#0A1E46" }}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    `${formatInt(Number(value ?? 0))} pçs`,
                    "Produção",
                  ]}
                />
                <Bar
                  dataKey="pecas"
                  name="Peças Produzidas"
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as
                      | { nome?: string }
                      | undefined;
                    const clicked = String(payload?.nome ?? "");
                    if (!clicked) return;
                    setColecao((prev) => (prev === clicked ? "ALL" : clicked));
                  }}
                >
                  {topColecoes.map((row) => (
                    <Cell
                      key={row.nome}
                      fill={
                        colecao === "ALL" || colecao === row.nome
                          ? "#0066FF"
                          : "#BFDBFE"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Top 10 Grupos de Produto"
          subtitle="Clique em um grupo para cruzar com a evolução mensal e coleções"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topGrupos}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="nome"
                  width={150}
                  tick={{ fontSize: 11, fill: "#0A1E46" }}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    `${formatInt(Number(value ?? 0))} pçs`,
                    "Produção",
                  ]}
                />
                <Bar
                  dataKey="pecas"
                  name="Peças Produzidas"
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as
                      | { nome?: string }
                      | undefined;
                    const clicked = String(payload?.nome ?? "");
                    if (!clicked) return;
                    setGrupo((prev) => (prev === clicked ? "ALL" : clicked));
                  }}
                >
                  {topGrupos.map((row) => (
                    <Cell
                      key={row.nome}
                      fill={
                        grupo === "ALL" || grupo === row.nome
                          ? "#0A1E46"
                          : "#CBD5E1"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
