"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  Clock3,
  PackageCheck,
  RotateCcw,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type BiDemandaClima,
  type BiEstoqueGeografia,
  type BiFilial,
  type BiMovimentoMensal,
  type BiVendasMix,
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

interface CoberturaConsignadoPanelProps {
  filiais: BiFilial[];
  estoque: BiEstoqueGeografia[];
  movimentos: BiMovimentoMensal[];
  clima: BiDemandaClima[];
  vendasMix: BiVendasMix[];
}

export function CoberturaConsignadoPanel({
  filiais,
  estoque,
  movimentos,
  clima,
  vendasMix,
}: CoberturaConsignadoPanelProps) {
  const [ano, setAno] = useState("ALL");
  const [uf, setUf] = useState("ALL");
  const [filial, setFilial] = useState("ALL");
  const [expandedChart, setExpandedChart] = useState<string | null>(null);

  const anosOptions = useMemo(() => {
    const set = new Set<number>();
    for (const m of movimentos) {
      if (
        m.classificacao === "REMESSA_CONSIGNADO" ||
        m.classificacao === "DEVOLUCAO_CONSIGNADO"
      ) {
        set.add(m.ano);
      }
    }
    return Array.from(set)
      .sort()
      .map((a) => ({ label: String(a), value: String(a) }));
  }, [movimentos]);

  const ufOptions = useMemo(() => {
    const set = new Set<string>();
    for (const f of filiais) {
      if (f.filial_codigo !== 1 && f.uf) set.add(f.uf);
    }
    return Array.from(set)
      .sort()
      .map((u) => ({ label: u, value: u }));
  }, [filiais]);

  const filialOptions = useMemo(() => {
    return filiais
      .filter((f) => f.filial_codigo !== 1 && (uf === "ALL" || f.uf === uf))
      .sort((a, b) => a.filial_codigo - b.filial_codigo)
      .map((f) => ({
        label: `${f.filial_codigo} · ${f.nome} (${f.uf ?? "—"})`,
        value: f.nome,
      }));
  }, [filiais, uf]);

  const coberturaPorLoja = useMemo(() => {
    const estMap = new Map<string, number>();
    for (const e of estoque) {
      if (e.filial_codigo === 1) continue;
      if (uf !== "ALL" && e.uf !== uf) continue;
      estMap.set(
        e.filial_nome,
        (estMap.get(e.filial_nome) ?? 0) + e.saldo_disponivel
      );
    }

    const vndMap = new Map<string, { total: number; meses: Set<string> }>();
    for (const c of clima) {
      if (c.filial_codigo === 1) continue;
      if (uf !== "ALL" && c.uf !== uf) continue;
      const cur = vndMap.get(c.filial_nome) ?? {
        total: 0,
        meses: new Set<string>(),
      };
      cur.total += c.demanda_liquida;
      cur.meses.add(c.ano_mes);
      vndMap.set(c.filial_nome, cur);
    }

    return Array.from(estMap.entries())
      .map(([nome, saldo]) => {
        const vnd = vndMap.get(nome);
        const meses = vnd && vnd.meses.size > 0 ? vnd.meses.size : 1;
        const giroMensal = vnd ? vnd.total / meses : 0;
        const coberturaMeses = giroMensal > 0 ? saldo / giroMensal : 0;
        return {
          filial_nome: nome,
          curta: nome.replace("Loja ", "").split(" (")[0],
          saldo,
          giroMensal,
          coberturaMeses,
        };
      })
      .sort((a, b) => a.coberturaMeses - b.coberturaMeses);
  }, [estoque, clima, uf]);

  const coberturaColecoes = useMemo(() => {
    const mesesRede = new Set<string>();
    for (const c of clima) {
      if (c.filial_codigo !== 1) mesesRede.add(c.ano_mes);
    }
    const divisorMeses = Math.max(mesesRede.size, 1);

    const saldoMap = new Map<string, number>();
    for (const e of estoque) {
      if (e.filial_codigo === 1) continue;
      if (uf !== "ALL" && e.uf !== uf) continue;
      if (filial !== "ALL" && e.filial_nome !== filial) continue;
      const col = e.colecao_nome ?? "NÃO INFORMADA";
      saldoMap.set(col, (saldoMap.get(col) ?? 0) + e.saldo_disponivel);
    }

    const giroMap = new Map<string, number>();
    for (const m of vendasMix) {
      if (uf !== "ALL" && m.uf !== uf) continue;
      if (filial !== "ALL" && m.filial_nome !== filial) continue;
      giroMap.set(
        m.colecao_nome,
        (giroMap.get(m.colecao_nome) ?? 0) + m.demanda_liquida / divisorMeses
      );
    }

    return Array.from(saldoMap.entries())
      .map(([colecao, saldo]) => {
        const giroMensal = giroMap.get(colecao) ?? 0;
        const coberturaMeses = giroMensal > 0 ? saldo / giroMensal : 0;
        return {
          colecao,
          saldo,
          giroMensal,
          coberturaMeses,
        };
      })
      .filter((x) => x.saldo > 0 && x.giroMensal > 0)
      .sort((a, b) => b.saldo - a.saldo)
      .slice(0, 10);
  }, [estoque, vendasMix, clima, uf, filial]);

  const consignadoMensal = useMemo(() => {
    const map = new Map<
      string,
      { ano_mes: string; remessa: number; devolucao: number }
    >();
    for (const m of movimentos) {
      if (
        m.classificacao !== "REMESSA_CONSIGNADO" &&
        m.classificacao !== "DEVOLUCAO_CONSIGNADO"
      ) {
        continue;
      }
      if (ano !== "ALL" && String(m.ano) !== ano) continue;
      if (uf !== "ALL" && m.uf !== uf) continue;
      if (filial !== "ALL" && m.filial_nome !== filial) continue;

      const cur = map.get(m.ano_mes) ?? {
        ano_mes: m.ano_mes,
        remessa: 0,
        devolucao: 0,
      };
      if (m.classificacao === "REMESSA_CONSIGNADO") {
        cur.remessa += m.quantidade_saida;
      } else {
        cur.devolucao += m.quantidade_entrada;
      }
      map.set(m.ano_mes, cur);
    }

    return Array.from(map.values())
      .sort((a, b) => a.ano_mes.localeCompare(b.ano_mes))
      .map((r) => ({
        ...r,
        label: formatAnoMes(r.ano_mes),
        taxaRetorno: r.remessa > 0 ? (r.devolucao / r.remessa) * 100 : 0,
      }));
  }, [movimentos, ano, uf, filial]);

  const kpis = useMemo(() => {
    const lojasEscopo =
      filial === "ALL"
        ? coberturaPorLoja
        : coberturaPorLoja.filter((l) => l.filial_nome === filial);

    let saldoTotal = 0;
    let giroTotal = 0;
    for (const l of lojasEscopo) {
      saldoTotal += l.saldo;
      giroTotal += l.giroMensal;
    }
    const coberturaMedia = giroTotal > 0 ? saldoTotal / giroTotal : 0;

    let totalRemessa = 0;
    let totalDevolucao = 0;
    for (const c of consignadoMensal) {
      totalRemessa += c.remessa;
      totalDevolucao += c.devolucao;
    }
    const taxaRetornoConsignado =
      totalRemessa > 0 ? (totalDevolucao / totalRemessa) * 100 : 0;

    const lojaCritica =
      coberturaPorLoja.length > 0 ? coberturaPorLoja[0] : null;

    return {
      saldoTotal,
      giroTotal,
      coberturaMedia,
      totalRemessa,
      totalDevolucao,
      taxaRetornoConsignado,
      lojaCritica,
    };
  }, [coberturaPorLoja, consignadoMensal, filial]);

  const hasFilters = ano !== "ALL" || uf !== "ALL" || filial !== "ALL";

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Ano (Consignado)"
            value={ano}
            onChange={setAno}
            options={anosOptions}
          />
          <FilterSelect
            label="UF"
            value={uf}
            onChange={(val) => {
              setUf(val);
              setFilial("ALL");
            }}
            options={ufOptions}
          />
          <FilterSelect
            label="Loja Varejo"
            value={filial}
            onChange={setFilial}
            options={filialOptions}
          />
          <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 xl:inline-flex">
            Matriz excluída · Cobertura = Saldo Atual ÷ Giro Médio Mensal
          </span>
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setAno("ALL");
              setUf("ALL");
              setFilial("ALL");
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Limpar filtros
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <KpiCard
          title="Cobertura Média (Lojas)"
          value={`${formatDecimal(kpis.coberturaMedia, 1)} meses`}
          subtitle={`Giro: ${formatInt(kpis.giroTotal)} pçs/mês`}
          accent="blue"
          icon={<Clock3 className="h-4 w-4" />}
        />
        <KpiCard
          title="Saldo Disponível (Lojas)"
          value={`${formatInt(kpis.saldoTotal)} pçs`}
          subtitle={
            kpis.lojaCritica
              ? `Menor cobertura: ${kpis.lojaCritica.curta} (${formatDecimal(kpis.lojaCritica.coberturaMeses, 1)}m)`
              : "Sem dados"
          }
          accent="amber"
          icon={<Boxes className="h-4 w-4" />}
        />
        <KpiCard
          title="Remessas Consignado"
          value={`${formatInt(kpis.totalRemessa)} pçs`}
          subtitle={`Retidas no varejo: ${formatInt(kpis.totalRemessa - kpis.totalDevolucao)} pçs`}
          accent="emerald"
          icon={<PackageCheck className="h-4 w-4" />}
        />
        <KpiCard
          title="Taxa Retorno Consignado"
          value={formatPercent(kpis.taxaRetornoConsignado, 1)}
          subtitle={`Devoluções: ${formatInt(kpis.totalDevolucao)} pçs`}
          accent="rose"
          icon={<ArrowLeftRight className="h-4 w-4" />}
        />
      </div>

      {(() => {
        const lojasTitle =
          "Cobertura de Estoque por Loja (Meses — Clique para filtrar)";
        const lojasSubtitle =
          "Vermelho/Âmbar <= 4m (Ruptura) · Verde 4–12m (Ideal) · Azul > 12m (Excesso)";
        const lojasRight = (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
            <AlertTriangle className="h-3 w-3" />
            Meta 4–12m
          </span>
        );
        const lojasContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={coberturaPorLoja}
                margin={{ top: 8, right: 14, left: -12, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="curta"
                  tick={{ fontSize: 10.5, fill: "#475569" }}
                />
                <YAxis
                  tick={{ fontSize: 10.5, fill: "#475569" }}
                  tickFormatter={(v) => `${Number(v)}m`}
                />
                <Tooltip
                  formatter={(value: unknown, _name: unknown, item) => {
                    const row = item?.payload as
                      | { saldo?: number; giroMensal?: number }
                      | undefined;
                    return [
                      `${formatDecimal(Number(value), 2)} meses (Saldo ${formatInt(row?.saldo ?? 0)} · Giro ${formatInt(row?.giroMensal ?? 0)}/mês)`,
                      "Cobertura",
                    ];
                  }}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <ReferenceLine y={4} stroke="#e11d48" strokeDasharray="4 4" />
                <ReferenceLine y={12} stroke="#2563eb" strokeDasharray="4 4" />
                <Bar
                  dataKey="coberturaMeses"
                  name="Cobertura (Meses)"
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const p = (
                      entry as unknown as {
                        payload?: { filial_nome?: string };
                      }
                    )?.payload;
                    if (p?.filial_nome) {
                      setFilial((cur) =>
                        cur === p.filial_nome ? "ALL" : (p.filial_nome ?? "ALL")
                      );
                    }
                  }}
                >
                  {coberturaPorLoja.map((entry) => {
                    const dimmed =
                      filial !== "ALL" && filial !== entry.filial_nome;
                    let color = "#059669";
                    if (entry.coberturaMeses <= 4) color = "#e11d48";
                    else if (entry.coberturaMeses > 12) color = "#2563eb";
                    return (
                      <Cell
                        key={entry.filial_nome}
                        fill={dimmed ? "#cbd5e1" : color}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        const colecoesTitle =
          "Cobertura em Meses por Coleção (Top 10 em Saldo)";
        const colecoesSubtitle =
          "Vermelho <= 4m · Verde 4–12m (Ideal) · Azul > 12m (Excesso parado)";
        const colecoesContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={coberturaColecoes}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 2 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10.5, fill: "#475569" }}
                  tickFormatter={(v) => `${Number(v)}m`}
                />
                <YAxis
                  type="category"
                  dataKey="colecao"
                  width={136}
                  tick={{ fontSize: 10, fill: "#334155" }}
                />
                <Tooltip
                  formatter={(value: unknown, _name: unknown, item) => {
                    const row = item?.payload as
                      | { saldo?: number; giroMensal?: number }
                      | undefined;
                    return [
                      `${formatDecimal(Number(value), 1)} meses (Saldo ${formatInt(row?.saldo ?? 0)} pçs · Giro ${formatInt(row?.giroMensal ?? 0)}/mês)`,
                      "Cobertura",
                    ];
                  }}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <ReferenceLine x={4} stroke="#e11d48" strokeDasharray="4 4" />
                <ReferenceLine x={12} stroke="#2563eb" strokeDasharray="4 4" />
                <Bar
                  dataKey="coberturaMeses"
                  name="Cobertura (Meses)"
                  radius={[0, 4, 4, 0]}
                >
                  {coberturaColecoes.map((entry) => {
                    let color = "#059669";
                    if (entry.coberturaMeses <= 4) color = "#e11d48";
                    else if (entry.coberturaMeses > 12) color = "#2563eb";
                    return <Cell key={entry.colecao} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        const consignadoTitle =
          "Desempenho Mensal do Consignado (Remessas vs. Devoluções)";
        const consignadoSubtitle =
          "Sazonalidade de envio de consignado para lojas e taxa de retorno de peças";
        const consignadoContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={consignadoMensal}
                margin={{ top: 8, right: 12, left: -10, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10.5, fill: "#475569" }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 10.5, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 10.5, fill: "#b45309" }}
                  tickFormatter={(v) => `${Number(v)}%`}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => {
                    const n = String(name ?? "");
                    if (n.includes("%")) {
                      return [formatPercent(Number(value), 1), n];
                    }
                    return [`${formatInt(Number(value))} pçs`, n];
                  }}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  yAxisId="left"
                  dataKey="remessa"
                  name="Remessa Consignado"
                  fill="#0f766e"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="left"
                  dataKey="devolucao"
                  name="Devolução Consignado"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="taxaRetorno"
                  name="Taxa Retorno (%)"
                  stroke="#d97706"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        );

        return (
          <ChartFocusContainer
            expandedId={expandedChart}
            onSelect={setExpandedChart}
            items={[
              {
                id: "lojas",
                title: lojasTitle,
                subtitle: lojasSubtitle,
                rightSlot: lojasRight,
                content: lojasContent,
              },
              {
                id: "colecoes",
                title: colecoesTitle,
                subtitle: colecoesSubtitle,
                content: colecoesContent,
              },
              {
                id: "consignado",
                title: consignadoTitle,
                subtitle: consignadoSubtitle,
                content: consignadoContent,
              },
            ]}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-2.5">
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 lg:grid-cols-2">
                <ChartCard
                  title={lojasTitle}
                  subtitle={lojasSubtitle}
                  rightSlot={lojasRight}
                  onToggleExpand={() => setExpandedChart("lojas")}
                  className="min-h-0 h-full"
                >
                  {lojasContent}
                </ChartCard>

                <ChartCard
                  title={colecoesTitle}
                  subtitle={colecoesSubtitle}
                  onToggleExpand={() => setExpandedChart("colecoes")}
                  className="min-h-0 h-full"
                >
                  {colecoesContent}
                </ChartCard>
              </div>

              <ChartCard
                title={consignadoTitle}
                subtitle={consignadoSubtitle}
                onToggleExpand={() => setExpandedChart("consignado")}
                className="min-h-0 flex-1"
              >
                {consignadoContent}
              </ChartCard>
            </div>
          </ChartFocusContainer>
        );
      })()}
    </div>
  );
}
