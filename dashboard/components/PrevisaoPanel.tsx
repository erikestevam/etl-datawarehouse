"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  BrainCircuit,
  CalendarRange,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type BiPrevisaoMensal,
  type BiPrevisaoMetrica,
  type BiPrevisaoShap,
  formatAnoMes,
  formatDecimal,
  formatInt,
  formatPercent,
} from "@/lib/supabase";
import {
  ChartCard,
  ChartFocusContainer,
  FilterSelect,
  KpiCard,
} from "./KpiCard";

interface PrevisaoPanelProps {
  previsaoMensal: BiPrevisaoMensal[];
  previsaoMetricas: BiPrevisaoMetrica[];
  previsaoShap: BiPrevisaoShap[];
}

const TOTAL_LABEL = "Total Varejo (5 Lojas)";

const FEATURE_LABELS: Record<string, string> = {
  media_4: "Média Móvel (4 sem.)",
  lag_4: "Defasagem Lag 4 sem.",
  lag_1: "Defasagem Lag 1 sem.",
  serie: "Unidade / Filial",
  lag_2: "Defasagem Lag 2 sem.",
  lag_8: "Defasagem Lag 8 sem.",
  chuva_sem: "Chuva Semanal (INMET)",
  idade: "Idade da Coleção",
  media_8: "Média Móvel (8 sem.)",
  mes_alvo: "Mês Sazonal",
  desvio_8: "Volatilidade (8 sem.)",
  media_13: "Média Móvel (13 sem.)",
  temp_max_sem: "Temp. Máxima (INMET)",
  ano_colecao: "Ano da Coleção",
  ibge_pmc_vol: "Índice Varejo IBGE PMC",
  semana_alvo: "Semana do Ano",
  devolucoes: "Devoluções Recentes",
  ano_alvo: "Ano-Calendário",
  linha: "Linha de Produto",
};

const NIVEL_LABELS: Record<string, string> = {
  linha: "Macro (Linha)",
  colecao: "Coleção",
  modelo: "Modelo (SKU)",
};

export function PrevisaoPanel({
  previsaoMensal,
  previsaoMetricas,
  previsaoShap,
}: PrevisaoPanelProps) {
  const [filialNome, setFilialNome] = useState(TOTAL_LABEL);
  const [janela, setJanela] = useState<"ALL" | "2025+" | "2026+">("ALL");
  const [nivelBacktest, setNivelBacktest] = useState<
    "linha" | "colecao" | "modelo"
  >("linha");
  const [expandedChart, setExpandedChart] = useState<string | null>(null);

  const filialOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of previsaoMensal) {
      if (r.filial_nome !== TOTAL_LABEL) set.add(r.filial_nome);
    }
    const stores = Array.from(set)
      .sort()
      .map((name) => ({ label: name, value: name }));
    return [{ label: TOTAL_LABEL, value: TOTAL_LABEL }, ...stores];
  }, [previsaoMensal]);

  const serieSelecionada = useMemo(() => {
    return previsaoMensal
      .filter((r) => r.filial_nome === filialNome)
      .sort((a, b) => a.ano_mes.localeCompare(b.ano_mes));
  }, [previsaoMensal, filialNome]);

  const chartSerie = useMemo(() => {
    const filtered = serieSelecionada.filter((r) => {
      if (janela === "2025+") return r.ano_mes >= "2025-01";
      if (janela === "2026+") return r.ano_mes >= "2026-01";
      return true;
    });
    return filtered.map((r) => ({
      ...r,
      label: formatAnoMes(r.ano_mes),
      isForecast: r.tipo === "PREVISAO",
    }));
  }, [serieSelecionada, janela]);

  const kpiPrevisoes = useMemo(() => {
    const findMes = (ym: string) =>
      serieSelecionada.find((r) => r.ano_mes === ym) ?? null;
    const out = findMes("2026-10");
    const nov = findMes("2026-11");
    const dez = findMes("2026-12");
    const triXgb =
      (out?.pred_xgboost ?? 0) +
      (nov?.pred_xgboost ?? 0) +
      (dez?.pred_xgboost ?? 0);
    const triRf =
      (out?.pred_random_forest ?? 0) +
      (nov?.pred_random_forest ?? 0) +
      (dez?.pred_random_forest ?? 0);
    return { out, nov, dez, triXgb, triRf };
  }, [serieSelecionada]);

  const metricasNivel = useMemo(() => {
    return previsaoMetricas
      .filter((m) => m.nivel === nivelBacktest)
      .sort((a, b) => a.horizonte - b.horizonte)
      .map((m) => ({
        ...m,
        label: `H${m.horizonte} (${m.horizonte} sem)`,
      }));
  }, [previsaoMetricas, nivelBacktest]);

  const melhorMetrica = useMemo(() => {
    if (metricasNivel.length === 0) return null;
    let best = metricasNivel[0];
    for (const m of metricasNivel) {
      if (Math.min(m.wmape_xgb, m.wmape_rf) < Math.min(best.wmape_xgb, best.wmape_rf)) {
        best = m;
      }
    }
    const xgbBest = best.wmape_xgb <= best.wmape_rf;
    return {
      horizonte: best.horizonte,
      modelo: xgbBest ? "XGBoost" : "Random Forest",
      wmape: xgbBest ? best.wmape_xgb : best.wmape_rf,
      mm8: best.wmape_mm8,
      mae: xgbBest ? best.mae_xgb : best.mae_rf,
    };
  }, [metricasNivel]);

  const topShap = useMemo(() => {
    return [...previsaoShap]
      .sort((a, b) => b.mean_abs_shap - a.mean_abs_shap)
      .slice(0, 10)
      .map((s) => ({
        ...s,
        label: FEATURE_LABELS[s.feature] ?? s.feature,
      }));
  }, [previsaoShap]);

  const hasFilters =
    filialNome !== TOTAL_LABEL || janela !== "ALL" || nivelBacktest !== "linha";

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Unidade
            </span>
            <select
              value={filialNome}
              onChange={(e) => setFilialNome(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-800 outline-none"
            >
              {filialOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <FilterSelect
            label="Janela"
            value={janela}
            onChange={(v) => setJanela(v as "ALL" | "2025+" | "2026+")}
            allLabel="Histórico Completo (33m)"
            options={[
              { label: "2025 – Dez/2026", value: "2025+" },
              { label: "Ano 2026 + Previsão", value: "2026+" },
            ]}
          />

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            {(["linha", "colecao", "modelo"] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setNivelBacktest(lvl)}
                className={`rounded-md px-2 py-1 transition ${
                  nivelBacktest === lvl
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {NIVEL_LABELS[lvl]}
              </button>
            ))}
          </div>

          <span className="hidden rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 xl:inline-flex">
            Projeção recursiva Out–Dez/2026 · 5 Lojas Varejo
          </span>
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setFilialNome(TOTAL_LABEL);
              setJanela("ALL");
              setNivelBacktest("linha");
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Padrão
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <KpiCard
          title="Prev. Outubro / 2026"
          value={
            kpiPrevisoes.out
              ? `${formatInt(kpiPrevisoes.out.pred_xgboost)} pçs`
              : "—"
          }
          subtitle={
            kpiPrevisoes.out
              ? `RF: ${formatInt(kpiPrevisoes.out.pred_random_forest)} · MM6: ${formatInt(kpiPrevisoes.out.pred_media_movel)}`
              : "Sem projeção"
          }
          accent="blue"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <KpiCard
          title="Prev. Novembro / 2026"
          value={
            kpiPrevisoes.nov
              ? `${formatInt(kpiPrevisoes.nov.pred_xgboost)} pçs`
              : "—"
          }
          subtitle={
            kpiPrevisoes.nov
              ? `RF: ${formatInt(kpiPrevisoes.nov.pred_random_forest)} · MM6: ${formatInt(kpiPrevisoes.nov.pred_media_movel)}`
              : "Sem projeção"
          }
          accent="navy"
          icon={<CalendarRange className="h-4 w-4" />}
        />
        <KpiCard
          title="Prev. Dezembro / 2026"
          value={
            kpiPrevisoes.dez
              ? `${formatInt(kpiPrevisoes.dez.pred_xgboost)} pçs`
              : "—"
          }
          subtitle={`Trimestre Out–Dez: ${formatInt(kpiPrevisoes.triXgb)} (RF ${formatInt(kpiPrevisoes.triRf)})`}
          accent="emerald"
          icon={<Target className="h-4 w-4" />}
        />
        <KpiCard
          title={`Melhor WAPE (${NIVEL_LABELS[nivelBacktest]})`}
          value={melhorMetrica ? formatPercent(melhorMetrica.wmape, 2) : "—"}
          subtitle={
            melhorMetrica
              ? `H${melhorMetrica.horizonte} ${melhorMetrica.modelo} vs MM8 ${formatPercent(melhorMetrica.mm8, 2)}`
              : "Sem backtest"
          }
          accent="amber"
          icon={<BrainCircuit className="h-4 w-4" />}
        />
      </div>

      {(() => {
        const serieTitle = `Previsão de Demanda Varejo — Real vs. XGBoost vs. Random Forest (${filialNome})`;
        const serieSubtitle =
          "Série mensal completa (Abr/24–Set/26 reais) + projeção recursiva Q4/2026 (Out–Dez/26 em destaque)";
        const serieRight = (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
            <Activity className="h-3 w-3" />
            Q4/26 = {formatInt(kpiPrevisoes.triXgb)} pçs
          </span>
        );
        const serieContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartSerie}
                margin={{ top: 10, right: 16, left: -6, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#475569" }}
                  interval={janela === "2026+" ? 0 : "preserveStartEnd"}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    value == null ? "—" : `${formatDecimal(Number(value), 1)} pçs`,
                    String(name ?? ""),
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceArea
                  x1="Out/26"
                  x2="Dez/26"
                  fill="#dbeafe"
                  fillOpacity={0.55}
                />
                <ReferenceLine
                  x="Out/26"
                  stroke="#2563eb"
                  strokeDasharray="4 4"
                  label={{
                    value: "Início Prev. Q4/26",
                    position: "insideTopLeft",
                    fill: "#1d4ed8",
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="real_vendas"
                  name="Real (Vendas Varejo)"
                  stroke="#0f172a"
                  strokeWidth={2.5}
                  dot={{ r: 2.5 }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="pred_xgboost"
                  name="XGBoost (ML)"
                  stroke="#2563eb"
                  strokeWidth={2.3}
                  dot={{ r: 2.2 }}
                />
                <Line
                  type="monotone"
                  dataKey="pred_random_forest"
                  name="Random Forest (ML)"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="pred_media_movel"
                  name="Baseline Média Móvel (6m)"
                  stroke="#94a3b8"
                  strokeWidth={1.6}
                  strokeDasharray="5 4"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        );

        const wmapeTitle = `Erro WAPE (%) por Horizonte H1–H4 — ${NIVEL_LABELS[nivelBacktest]}`;
        const wmapeSubtitle =
          "Comparação temporal entre XGBoost, Random Forest e Baseline MM8 (menor é melhor)";
        const wmapeContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metricasNivel}
                margin={{ top: 8, right: 12, left: -12, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#475569" }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v) => `${Number(v)}%`}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatPercent(Number(value), 2),
                    String(name ?? ""),
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="wmape_xgb"
                  name="XGBoost (WMAPE)"
                  fill="#2563eb"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="wmape_rf"
                  name="Random Forest (WMAPE)"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="wmape_mm8"
                  name="Média Móvel 8s"
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        const shapTitle =
          "Explicabilidade do Modelo — Top 10 Variáveis (|SHAP| Médio)";
        const shapSubtitle =
          "Peso das defasagens de venda, clima INMET e indicadores IBGE na decisão do XGBoost";
        const shapContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topShap}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 10, bottom: 2 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v) => formatDecimal(Number(v), 0)}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={150}
                  tick={{ fontSize: 10.5, fill: "#334155" }}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    `${formatDecimal(Number(value), 2)} |SHAP|`,
                    "Impacto Médio",
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="mean_abs_shap"
                  name="Importância |SHAP|"
                  fill="#4f46e5"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        return (
          <ChartFocusContainer
            expandedId={expandedChart}
            onSelect={setExpandedChart}
            items={[
              {
                id: "serie",
                title: serieTitle,
                subtitle: serieSubtitle,
                rightSlot: serieRight,
                content: serieContent,
              },
              {
                id: "wmape",
                title: wmapeTitle,
                subtitle: wmapeSubtitle,
                content: wmapeContent,
              },
              {
                id: "shap",
                title: shapTitle,
                subtitle: shapSubtitle,
                content: shapContent,
              },
            ]}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-2.5">
              <ChartCard
                title={serieTitle}
                subtitle={serieSubtitle}
                rightSlot={serieRight}
                onToggleExpand={() => setExpandedChart("serie")}
                className="min-h-0 flex-[1.2]"
              >
                {serieContent}
              </ChartCard>

              <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-2">
                <ChartCard
                  title={wmapeTitle}
                  subtitle={wmapeSubtitle}
                  onToggleExpand={() => setExpandedChart("wmape")}
                  className="min-h-0 h-full"
                >
                  {wmapeContent}
                </ChartCard>

                <ChartCard
                  title={shapTitle}
                  subtitle={shapSubtitle}
                  onToggleExpand={() => setExpandedChart("shap")}
                  className="min-h-0 h-full"
                >
                  {shapContent}
                </ChartCard>
              </div>
            </div>
          </ChartFocusContainer>
        );
      })()}
    </div>
  );
}
