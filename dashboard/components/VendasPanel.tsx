"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarRange,
  PackageCheck,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type BiMovimentoMensal,
  MESES_PT,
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

interface VendasPanelProps {
  rows: BiMovimentoMensal[];
}

const YEAR_COLORS: Record<number, string> = {
  2024: "#94A3B8",
  2025: "#0066FF",
  2026: "#059669",
};

type EscopoComercial = "VENDAS" | "CONSIGNADO" | "TRANSFERENCIAS";

export function VendasPanel({ rows }: VendasPanelProps) {
  const retailRows = useMemo(
    () => rows.filter((r) => r.filial_codigo !== 1),
    [rows]
  );

  const yearsAvailable = useMemo(() => {
    const set = new Set<number>();
    for (const r of retailRows) set.add(r.ano);
    return Array.from(set).sort((a, b) => a - b);
  }, [retailRows]);

  const [selectedYears, setSelectedYears] = useState<number[]>([]);
  const [uf, setUf] = useState("ALL");
  const [filial, setFilial] = useState("ALL");
  const [escopo, setEscopo] = useState<EscopoComercial>("VENDAS");
  const [compareMode, setCompareMode] = useState<"SERIES" | "YOY">("SERIES");
  const [expandedChart, setExpandedChart] = useState<string | null>(null);

  const activeYears =
    selectedYears.length > 0 ? selectedYears : yearsAvailable;

  const ufOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of retailRows) if (r.uf) set.add(r.uf);
    return Array.from(set)
      .sort()
      .map((u) => ({ label: u, value: u }));
  }, [retailRows]);

  const filialOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of retailRows) {
      if (uf !== "ALL" && r.uf !== uf) continue;
      map.set(r.filial_nome, r.filial_codigo);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([nome, cod]) => ({ label: `${cod} · ${nome}`, value: nome }));
  }, [retailRows, uf]);

  const baseFiltered = useMemo(() => {
    return retailRows.filter((r) => {
      if (!activeYears.includes(r.ano)) return false;
      if (uf !== "ALL" && r.uf !== uf) return false;
      if (filial !== "ALL" && r.filial_nome !== filial) return false;
      return true;
    });
  }, [retailRows, activeYears, uf, filial]);

  const kpis = useMemo(() => {
    let vendasBrutas = 0;
    let devolucoesVenda = 0;
    let remessaConsignado = 0;
    let devolucaoConsignado = 0;
    const mesesVenda = new Set<string>();

    for (const r of baseFiltered) {
      if (r.classificacao === "VENDA") {
        vendasBrutas += Number(r.quantidade_saida);
        mesesVenda.add(r.ano_mes);
      } else if (r.classificacao === "DEVOLUCAO_VENDA") {
        devolucoesVenda += Number(r.quantidade_entrada);
      } else if (r.classificacao === "REMESSA_CONSIGNADO") {
        remessaConsignado += Number(r.quantidade_saida);
      } else if (r.classificacao === "DEVOLUCAO_CONSIGNADO") {
        devolucaoConsignado += Number(r.quantidade_entrada);
      }
    }

    const demandaLiquida = vendasBrutas - devolucoesVenda;
    const taxaDevolucao =
      vendasBrutas > 0 ? (devolucoesVenda / vendasBrutas) * 100 : 0;
    const mediaMensalVendas =
      mesesVenda.size > 0 ? vendasBrutas / mesesVenda.size : 0;

    return {
      vendasBrutas,
      devolucoesVenda,
      demandaLiquida,
      taxaDevolucao,
      remessaConsignado,
      devolucaoConsignado,
      mediaMensalVendas,
      mesesAtivos: mesesVenda.size,
    };
  }, [baseFiltered]);

  const scopedRows = useMemo(() => {
    return baseFiltered.filter((r) => {
      if (escopo === "VENDAS") {
        return (
          r.classificacao === "VENDA" || r.classificacao === "DEVOLUCAO_VENDA"
        );
      }
      if (escopo === "CONSIGNADO") {
        return (
          r.classificacao === "REMESSA_CONSIGNADO" ||
          r.classificacao === "DEVOLUCAO_CONSIGNADO"
        );
      }
      return (
        r.classificacao === "TRANSFERENCIA_ENTRADA" ||
        r.classificacao === "TRANSFERENCIA_SAIDA"
      );
    });
  }, [baseFiltered, escopo]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      {
        anoMes: string;
        label: string;
        principal: number;
        retornoOuEntrada: number;
        liquido: number;
      }
    >();

    for (const r of scopedRows) {
      const entry = map.get(r.ano_mes) ?? {
        anoMes: r.ano_mes,
        label: formatAnoMes(r.ano_mes),
        principal: 0,
        retornoOuEntrada: 0,
        liquido: 0,
      };
      if (escopo === "TRANSFERENCIAS") {
        entry.principal += Number(r.quantidade_entrada);
        entry.retornoOuEntrada += Number(r.quantidade_saida);
      } else {
        entry.principal += Number(r.quantidade_saida);
        entry.retornoOuEntrada += Number(r.quantidade_entrada);
      }
      entry.liquido = entry.principal - entry.retornoOuEntrada;
      map.set(r.ano_mes, entry);
    }

    return Array.from(map.values()).sort((a, b) =>
      a.anoMes.localeCompare(b.anoMes)
    );
  }, [scopedRows, escopo]);

  const yoySeries = useMemo(() => {
    const base = MESES_PT.map((mesLabel) => {
      const obj: Record<string, string | number | null> = { mes: mesLabel };
      for (const y of activeYears) obj[String(y)] = null;
      return obj;
    });

    for (const r of scopedRows) {
      const idx = r.mes - 1;
      if (idx < 0 || idx > 11) continue;
      const isPrimary =
        (escopo === "VENDAS" && r.classificacao === "VENDA") ||
        (escopo === "CONSIGNADO" &&
          r.classificacao === "REMESSA_CONSIGNADO") ||
        (escopo === "TRANSFERENCIAS" &&
          r.classificacao === "TRANSFERENCIA_ENTRADA");
      if (!isPrimary) continue;
      const val =
        escopo === "TRANSFERENCIAS"
          ? Number(r.quantidade_entrada)
          : Number(r.quantidade_saida);
      const key = String(r.ano);
      base[idx][key] = Number(base[idx][key] ?? 0) + val;
    }
    return base;
  }, [scopedRows, activeYears, escopo]);

  const byFilial = useMemo(() => {
    const map = new Map<
      string,
      {
        filial: string;
        codigo: number;
        uf: string;
        principal: number;
        retornoOuSaida: number;
      }
    >();

    for (const r of scopedRows) {
      const entry = map.get(r.filial_nome) ?? {
        filial: r.filial_nome,
        codigo: r.filial_codigo,
        uf: r.uf ?? "—",
        principal: 0,
        retornoOuSaida: 0,
      };
      if (escopo === "TRANSFERENCIAS") {
        entry.principal += Number(r.quantidade_entrada);
        entry.retornoOuSaida += Number(r.quantidade_saida);
      } else {
        entry.principal += Number(r.quantidade_saida);
        entry.retornoOuSaida += Number(r.quantidade_entrada);
      }
      map.set(r.filial_nome, entry);
    }

    return Array.from(map.values()).sort((a, b) => b.principal - a.principal);
  }, [scopedRows, escopo]);

  const toggleYear = (yr: number) => {
    setSelectedYears((prev) => {
      if (prev.length === 0) return [yr];
      if (prev.includes(yr)) return prev.filter((x) => x !== yr);
      return [...prev, yr].sort((a, b) => a - b);
    });
  };

  const resetFilters = () => {
    setSelectedYears([]);
    setUf("ALL");
    setFilial("ALL");
    setEscopo("VENDAS");
    setCompareMode("SERIES");
  };

  const primaryLabel =
    escopo === "VENDAS"
      ? "Vendas Brutas"
      : escopo === "CONSIGNADO"
        ? "Remessa Consignado"
        : "Transf. Entrada";

  const secondaryLabel =
    escopo === "VENDAS"
      ? "Devoluções"
      : escopo === "CONSIGNADO"
        ? "Retorno Consignado"
        : "Transf. Saída";

  return (
    <div className="h-full flex flex-col gap-3 min-h-0">
      {/* Filtros compactos */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 shadow-xs shrink-0">
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Anos (Multiseleção)
            </span>
            <div className="flex items-center gap-1 h-8">
              <button
                type="button"
                onClick={() => setSelectedYears([])}
                className={`h-8 rounded-lg px-2.5 text-xs font-semibold border transition ${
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
                    className={`h-8 rounded-lg px-2.5 text-xs font-semibold border transition ${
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
            label="UF"
            value={uf}
            onChange={(v) => {
              setUf(v);
              setFilial("ALL");
            }}
            options={ufOptions}
            allLabel="Todas as UFs"
          />
          <FilterSelect
            label="Filial"
            value={filial}
            onChange={setFilial}
            options={filialOptions}
            allLabel="Todas as filiais"
          />
          <FilterSelect
            label="Operação Comercial"
            value={escopo}
            onChange={(v) => setEscopo(v as EscopoComercial)}
            options={[
              { label: "Vendas & Devoluções", value: "VENDAS" },
              { label: "Consignado (Remessa/Retorno)", value: "CONSIGNADO" },
              { label: "Transferências entre Filiais", value: "TRANSFERENCIAS" },
            ]}
            allLabel="Vendas & Devoluções"
          />

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Visualização
            </span>
            <div className="inline-flex h-8 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setCompareMode("SERIES")}
                className={`rounded-md px-2.5 text-xs font-semibold transition ${
                  compareMode === "SERIES"
                    ? "bg-white text-[#0066FF] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                Série Mensal
              </button>
              <button
                type="button"
                onClick={() => setCompareMode("YOY")}
                className={`rounded-md px-2.5 text-xs font-semibold transition ${
                  compareMode === "YOY"
                    ? "bg-white text-[#0066FF] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                Comparar Anos
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="h-8 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0066FF]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Limpar
          </button>
        </div>
      </div>

      {/* KPIs focados em Vendas */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 shrink-0">
        <KpiCard
          title="Vendas Brutas"
          value={`${formatInt(kpis.vendasBrutas)} pçs`}
          subtitle="Peças vendidas no varejo (5 lojas; exclui Matriz)"
          accent="blue"
          icon={<ShoppingBag className="h-4 w-4" />}
        />
        <KpiCard
          title="Demanda Líquida"
          value={`${formatInt(kpis.demandaLiquida)} pçs`}
          subtitle={`Devoluções: ${formatInt(
            kpis.devolucoesVenda
          )} pçs (${formatPercent(kpis.taxaDevolucao, 1)})`}
          accent="emerald"
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <KpiCard
          title="Remessa Consignado"
          value={`${formatInt(kpis.remessaConsignado)} pçs`}
          subtitle={`Retorno: ${formatInt(kpis.devolucaoConsignado)} pçs`}
          accent="amber"
          icon={<PackageCheck className="h-4 w-4" />}
        />
        <KpiCard
          title="Média Mensal de Vendas"
          value={`${formatDecimal(kpis.mediaMensalVendas, 0)} pçs/mês`}
          subtitle={`${kpis.mesesAtivos} meses no recorte ativo`}
          accent="navy"
          icon={<CalendarRange className="h-4 w-4" />}
        />
      </div>

      {/* Gráficos ocupando toda a tela restante */}
      {(() => {
        const evolucaoTitle =
          compareMode === "SERIES"
            ? `Evolução Mensal: ${primaryLabel} vs. ${secondaryLabel}`
            : `Comparativo Anual (${primaryLabel} · Jan–Dez)`;
        const evolucaoSubtitle =
          compareMode === "SERIES"
            ? "Acompanhamento mensal de volume comercializado e devoluções"
            : "Sobreposição ano contra ano para comparação de sazonalidade";
        const evolucaoContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              {compareMode === "SERIES" ? (
                <ComposedChart
                  data={monthlySeries}
                  margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                >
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
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="principal"
                    name={primaryLabel}
                    fill="#0066FF"
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar
                    dataKey="retornoOuEntrada"
                    name={secondaryLabel}
                    fill="#F59E0B"
                    radius={[3, 3, 0, 0]}
                  />
                  {escopo === "VENDAS" && (
                    <Line
                      type="monotone"
                      dataKey="liquido"
                      name="Demanda Líquida"
                      stroke="#059669"
                      strokeWidth={2}
                      dot={false}
                    />
                  )}
                </ComposedChart>
              ) : (
                <LineChart
                  data={yoySeries}
                  margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="mes"
                    tick={{ fontSize: 11, fill: "#475569" }}
                  />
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
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {activeYears.map((yr) => (
                    <Line
                      key={yr}
                      type="monotone"
                      dataKey={String(yr)}
                      name={String(yr)}
                      stroke={YEAR_COLORS[yr] ?? "#0A1E46"}
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      connectNulls={false}
                    />
                  ))}
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        );

        const rankingTitle = `Ranking por Filial · ${primaryLabel} (Clique para filtrar)`;
        const rankingSubtitle =
          "Desempenho comparado entre as 5 lojas de varejo (ES, SP e SC)";
        const rankingContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byFilial}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="filial"
                  width={155}
                  tick={{ fontSize: 11, fill: "#0A1E46" }}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${formatInt(Number(value ?? 0))} pçs`,
                    String(name ?? ""),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="principal"
                  name={primaryLabel}
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as
                      | { filial?: string }
                      | undefined;
                    const clicked = String(payload?.filial ?? "");
                    if (!clicked) return;
                    setFilial((prev) => (prev === clicked ? "ALL" : clicked));
                  }}
                >
                  {byFilial.map((row) => (
                    <Cell
                      key={row.filial}
                      fill={
                        filial === "ALL" || filial === row.filial
                          ? "#0066FF"
                          : "#BFDBFE"
                      }
                    />
                  ))}
                </Bar>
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
                id: "evolucao",
                title: evolucaoTitle,
                subtitle: evolucaoSubtitle,
                content: evolucaoContent,
              },
              {
                id: "ranking",
                title: rankingTitle,
                subtitle: rankingSubtitle,
                content: rankingContent,
              },
            ]}
          >
            <div className="flex-1 min-h-0 grid grid-cols-1 gap-3 lg:grid-cols-12">
              <ChartCard
                title={evolucaoTitle}
                subtitle={evolucaoSubtitle}
                onToggleExpand={() => setExpandedChart("evolucao")}
                className="lg:col-span-7 h-full"
              >
                {evolucaoContent}
              </ChartCard>

              <ChartCard
                title={rankingTitle}
                subtitle={rankingSubtitle}
                onToggleExpand={() => setExpandedChart("ranking")}
                className="lg:col-span-5 h-full"
              >
                {rankingContent}
              </ChartCard>
            </div>
          </ChartFocusContainer>
        );
      })()}
    </div>
  );
}
