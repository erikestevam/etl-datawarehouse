"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  RotateCcw,
  Tag,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type BiCadastrosResumo,
  formatInt,
  formatPercent,
} from "@/lib/supabase";
import {
  ChartCard,
  ChartFocusContainer,
  FilterSelect,
  KpiCard,
} from "./KpiCard";

interface CadastrosPanelProps {
  resumo: BiCadastrosResumo[];
}

export function CadastrosPanel({ resumo }: CadastrosPanelProps) {
  const [colecao, setColecao] = useState("ALL");
  const [grupo, setGrupo] = useState("ALL");
  const [situacao, setSituacao] = useState("ALL");
  const [statusFiltro, setStatusFiltro] = useState<
    "ALL" | "COMPLETE" | "INCOMPLETE"
  >("ALL");
  const [expandedChart, setExpandedChart] = useState<string | null>(null);

  const colecaoOptions = useMemo(() => {
    const vals = new Set<string>();
    for (const r of resumo) {
      vals.add(r.colecao_nome ?? "Sem Coleção");
    }
    return Array.from(vals)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((v) => ({ label: v, value: v }));
  }, [resumo]);

  const grupoOptions = useMemo(() => {
    const vals = new Set<string>();
    for (const r of resumo) {
      vals.add(r.grupo_nome ?? "Sem Grupo");
    }
    return Array.from(vals)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((v) => ({ label: v, value: v }));
  }, [resumo]);

  const filteredResumo = useMemo(() => {
    return resumo.filter((r) => {
      const col = r.colecao_nome ?? "Sem Coleção";
      const grp = r.grupo_nome ?? "Sem Grupo";
      if (colecao !== "ALL" && col !== colecao) return false;
      if (grupo !== "ALL" && grp !== grupo) return false;
      if (situacao !== "ALL" && r.situacao !== situacao) return false;
      if (statusFiltro === "COMPLETE" && !r.cadastro_completo) return false;
      if (statusFiltro === "INCOMPLETE" && r.cadastro_completo) return false;
      return true;
    });
  }, [resumo, colecao, grupo, situacao, statusFiltro]);

  const kpis = useMemo(() => {
    let totalSkus = 0;
    let completos = 0;
    let incompletosSkus = 0;
    let produtosDistintos = 0;

    for (const r of filteredResumo) {
      totalSkus += r.total_skus;
      produtosDistintos += r.produtos_distintos;
      if (r.cadastro_completo) {
        completos += r.total_skus;
      } else {
        incompletosSkus += r.total_skus;
      }
    }

    const taxaCompleta = totalSkus > 0 ? (completos / totalSkus) * 100 : 0;
    return { totalSkus, completos, incompletosSkus, produtosDistintos, taxaCompleta };
  }, [filteredResumo]);

  const colecoesChart = useMemo(() => {
    const map = new Map<
      string,
      { colecao: string; completos: number; incompletos: number; total: number }
    >();
    for (const r of filteredResumo) {
      const col = r.colecao_nome ?? "Sem Coleção";
      const entry = map.get(col) ?? {
        colecao: col,
        completos: 0,
        incompletos: 0,
        total: 0,
      };
      if (r.cadastro_completo) entry.completos += r.total_skus;
      else entry.incompletos += r.total_skus;
      entry.total += r.total_skus;
      map.set(col, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 12);
  }, [filteredResumo]);

  const atributosChart = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of filteredResumo) {
      if (r.cadastro_completo) continue;
      const key =
        r.atributos_ausentes && r.atributos_ausentes !== "nenhum"
          ? r.atributos_ausentes
          : "Não informado";
      map.set(key, (map.get(key) ?? 0) + r.total_skus);
    }
    return Array.from(map.entries())
      .map(([atributo, skus]) => ({ atributo, skus }))
      .sort((a, b) => b.skus - a.skus);
  }, [filteredResumo]);

  const situacaoChart = useMemo(() => {
    let ativosCompletos = 0;
    let ativosIncompletos = 0;
    let inativosCompletos = 0;
    let inativosIncompletos = 0;

    for (const r of filteredResumo) {
      const isAtivo = r.situacao === "A";
      if (isAtivo && r.cadastro_completo) ativosCompletos += r.total_skus;
      else if (isAtivo && !r.cadastro_completo) ativosIncompletos += r.total_skus;
      else if (!isAtivo && r.cadastro_completo) inativosCompletos += r.total_skus;
      else inativosIncompletos += r.total_skus;
    }

    return [
      { name: "Ativos Completos", value: ativosCompletos, color: "#059669" },
      { name: "Ativos Pendentes", value: ativosIncompletos, color: "#F59E0B" },
      {
        name: "Inativos Completos",
        value: inativosCompletos,
        color: "#2563EB",
      },
      {
        name: "Inativos Pendentes",
        value: inativosIncompletos,
        color: "#E11D48",
      },
    ].filter((s) => s.value > 0);
  }, [filteredResumo]);

  const resetFilters = () => {
    setColecao("ALL");
    setGrupo("ALL");
    setSituacao("ALL");
    setStatusFiltro("ALL");
  };

  return (
    <div className="h-full flex flex-col gap-3 min-h-0">
      {/* Barra de filtros compacta */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 shadow-xs shrink-0">
        <div className="flex flex-wrap items-end gap-2.5">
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
          <FilterSelect
            label="Situação ERP"
            value={situacao}
            onChange={setSituacao}
            options={[
              { label: "Ativo (A)", value: "A" },
              { label: "Inativo (I)", value: "I" },
            ]}
            allLabel="Ativos e Inativos"
          />
          <FilterSelect
            label="Completude"
            value={statusFiltro}
            onChange={(v) =>
              setStatusFiltro(v as "ALL" | "COMPLETE" | "INCOMPLETE")
            }
            options={[
              { label: "Somente Completos", value: "COMPLETE" },
              { label: "Somente Incompletos", value: "INCOMPLETE" },
            ]}
            allLabel="Todos os SKUs"
          />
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

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 shrink-0">
        <KpiCard
          title="Total de SKUs"
          value={formatInt(kpis.totalSkus)}
          subtitle="Granularidade SKU (produto × cor × tam.)"
          accent="blue"
          icon={<Package className="h-4 w-4" />}
        />
        <KpiCard
          title="Taxa de Cadastro Completo"
          value={formatPercent(kpis.taxaCompleta, 2)}
          subtitle={`${formatInt(kpis.completos)} SKUs completos`}
          accent="emerald"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          title="SKUs com Pendência"
          value={formatInt(kpis.incompletosSkus)}
          subtitle="Detalhes disponíveis na aba Tabelas"
          accent={kpis.incompletosSkus > 0 ? "amber" : "emerald"}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <KpiCard
          title="Referências Distintas"
          value={formatInt(kpis.produtosDistintos)}
          subtitle="Soma por faixa coleção × grupo × sit."
          accent="navy"
          icon={<Tag className="h-4 w-4" />}
        />
      </div>

      {/* Gráficos ocupando 100% da altura restante sem scroll */}
      {(() => {
        const colecoesTitle = "Top 12 Coleções por Volume de SKUs";
        const colecoesSubtitle =
          "Clique em uma barra para filtrar a coleção em todo o painel";
        const colecoesContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={colecoesChart}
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
                  dataKey="colecao"
                  width={145}
                  tick={{ fontSize: 11, fill: "#0A1E46" }}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatInt(Number(value ?? 0)),
                    String(name ?? ""),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="completos"
                  name="Completos"
                  stackId="a"
                  fill="#0066FF"
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as
                      | { colecao?: string }
                      | undefined;
                    const clicked = String(payload?.colecao ?? "");
                    if (!clicked) return;
                    setColecao((prev) => (prev === clicked ? "ALL" : clicked));
                  }}
                >
                  {colecoesChart.map((row) => (
                    <Cell
                      key={row.colecao}
                      fill={
                        colecao === "ALL" || colecao === row.colecao
                          ? "#0066FF"
                          : "#93C5FD"
                      }
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="incompletos"
                  name="Incompletos"
                  stackId="a"
                  fill="#F59E0B"
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as
                      | { colecao?: string }
                      | undefined;
                    const clicked = String(payload?.colecao ?? "");
                    if (!clicked) return;
                    setColecao((prev) => (prev === clicked ? "ALL" : clicked));
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        const pendenciasTitle = "Causa das Pendências Cadastrais";
        const pendenciasSubtitle = "Atributos ausentes nos SKUs incompletos";
        const pendenciasContent =
          atributosChart.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-lg bg-emerald-50/70 text-xs font-medium text-emerald-700">
              Nenhum SKU incompleto para os filtros selecionados.
            </div>
          ) : (
            <div className="h-full w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={atributosChart}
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
                    dataKey="atributo"
                    width={105}
                    tick={{ fontSize: 11, fill: "#0A1E46" }}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [
                      `${formatInt(Number(value ?? 0))} SKUs`,
                      "Incompletos",
                    ]}
                  />
                  <Bar
                    dataKey="skus"
                    name="SKUs Incompletos"
                    fill="#F59E0B"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          );

        const situacaoTitle = "Completude por Situação no ERP";
        const situacaoSubtitle =
          "Proporção de SKUs completos e pendentes entre Ativos e Inativos";
        const situacaoContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={situacaoChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="47%"
                  innerRadius="50%"
                  outerRadius="78%"
                  paddingAngle={2}
                >
                  {situacaoChart.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown, name: unknown) => {
                    const num = Number(value ?? 0);
                    const pct =
                      kpis.totalSkus > 0 ? (num / kpis.totalSkus) * 100 : 0;
                    return [
                      `${formatInt(num)} SKUs (${formatPercent(pct)})`,
                      String(name ?? ""),
                    ];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        );

        return (
          <ChartFocusContainer
            expandedId={expandedChart}
            onSelect={setExpandedChart}
            items={[
              {
                id: "colecoes",
                title: colecoesTitle,
                subtitle: colecoesSubtitle,
                content: colecoesContent,
              },
              {
                id: "pendencias",
                title: pendenciasTitle,
                subtitle: pendenciasSubtitle,
                content: pendenciasContent,
              },
              {
                id: "situacao",
                title: situacaoTitle,
                subtitle: situacaoSubtitle,
                content: situacaoContent,
              },
            ]}
          >
            <div className="flex-1 min-h-0 grid grid-cols-1 gap-3 lg:grid-cols-12">
              <ChartCard
                title={colecoesTitle}
                subtitle={colecoesSubtitle}
                onToggleExpand={() => setExpandedChart("colecoes")}
                className="lg:col-span-7 h-full"
              >
                {colecoesContent}
              </ChartCard>

              <div className="lg:col-span-5 grid grid-rows-2 gap-3 min-h-0 h-full">
                <ChartCard
                  title={pendenciasTitle}
                  subtitle={pendenciasSubtitle}
                  onToggleExpand={() => setExpandedChart("pendencias")}
                  className="h-full"
                >
                  {pendenciasContent}
                </ChartCard>

                <ChartCard
                  title={situacaoTitle}
                  subtitle={situacaoSubtitle}
                  onToggleExpand={() => setExpandedChart("situacao")}
                  className="h-full"
                >
                  {situacaoContent}
                </ChartCard>
              </div>
            </div>
          </ChartFocusContainer>
        );
      })()}
    </div>
  );
}
