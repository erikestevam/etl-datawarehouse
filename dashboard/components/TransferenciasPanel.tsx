"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  FileText,
  PackageCheck,
  RotateCcw,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
  formatInt,
} from "@/lib/supabase";
import { ChartCard, FilterSelect, KpiCard } from "./KpiCard";

interface TransferenciasPanelProps {
  rows: BiMovimentoMensal[];
}

const YEAR_COLORS: Record<number, string> = {
  2024: "#94A3B8",
  2025: "#0066FF",
  2026: "#059669",
};

export function TransferenciasPanel({ rows }: TransferenciasPanelProps) {
  const [ano, setAno] = useState("ALL");
  const [uf, setUf] = useState("ALL");
  const [filial, setFilial] = useState("ALL");
  const [escopo, setEscopo] = useState<
    "TRANSFERENCIAS" | "VENDAS_CONSIGNADO" | "TODAS"
  >("TRANSFERENCIAS");
  const [compareMode, setCompareMode] = useState<"SERIES" | "YOY">("SERIES");

  const anosOptions = useMemo(() => {
    const set = new Set<number>();
    for (const r of rows) set.add(r.ano);
    return Array.from(set)
      .sort((a, b) => a - b)
      .map((y) => ({ label: String(y), value: String(y) }));
  }, [rows]);

  const ufOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) if (r.uf) set.add(r.uf);
    return Array.from(set)
      .sort()
      .map((u) => ({ label: u, value: u }));
  }, [rows]);

  const filialOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) {
      if (uf !== "ALL" && r.uf !== uf) continue;
      map.set(r.filial_nome, r.filial_codigo);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([nome, cod]) => ({ label: `${cod} · ${nome}`, value: nome }));
  }, [rows, uf]);

  const baseGeoFiltered = useMemo(() => {
    return rows.filter((r) => {
      if (ano !== "ALL" && String(r.ano) !== ano) return false;
      if (uf !== "ALL" && r.uf !== uf) return false;
      if (filial !== "ALL" && r.filial_nome !== filial) return false;
      return true;
    });
  }, [rows, ano, uf, filial]);

  const scopedRows = useMemo(() => {
    return baseGeoFiltered.filter((r) => {
      if (escopo === "TRANSFERENCIAS") {
        return (
          r.classificacao === "TRANSFERENCIA_ENTRADA" ||
          r.classificacao === "TRANSFERENCIA_SAIDA"
        );
      }
      if (escopo === "VENDAS_CONSIGNADO") {
        return (
          r.classificacao === "VENDA" ||
          r.classificacao === "DEVOLUCAO_VENDA" ||
          r.classificacao === "REMESSA_CONSIGNADO" ||
          r.classificacao === "DEVOLUCAO_CONSIGNADO"
        );
      }
      return true;
    });
  }, [baseGeoFiltered, escopo]);

  const kpis = useMemo(() => {
    let transfEntrada = 0;
    let transfSaida = 0;
    let docsTransf = 0;
    let vendasPecas = 0;
    let movsTotais = 0;

    for (const r of baseGeoFiltered) {
      movsTotais += r.total_movimentos;
      if (r.classificacao === "TRANSFERENCIA_ENTRADA") {
        transfEntrada += Number(r.quantidade_entrada);
        docsTransf += r.documentos_distintos;
      } else if (r.classificacao === "TRANSFERENCIA_SAIDA") {
        transfSaida += Number(r.quantidade_saida);
        docsTransf += r.documentos_distintos;
      } else if (r.classificacao === "VENDA") {
        vendasPecas += Number(r.quantidade_saida);
      }
    }

    return {
      transfEntrada,
      transfSaida,
      docsTransf,
      vendasPecas,
      movsTotais,
      saldoTransf: transfEntrada - transfSaida,
    };
  }, [baseGeoFiltered]);

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      {
        anoMes: string;
        label: string;
        entradas: number;
        saidas: number;
        saldo: number;
      }
    >();
    for (const r of scopedRows) {
      const entry = map.get(r.ano_mes) ?? {
        anoMes: r.ano_mes,
        label: formatAnoMes(r.ano_mes),
        entradas: 0,
        saidas: 0,
        saldo: 0,
      };
      entry.entradas += Number(r.quantidade_entrada);
      entry.saidas += Number(r.quantidade_saida);
      entry.saldo += Number(r.quantidade_assinada);
      map.set(r.ano_mes, entry);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.anoMes.localeCompare(b.anoMes)
    );
  }, [scopedRows]);

  const yoySeries = useMemo(() => {
    const years = Array.from(new Set(scopedRows.map((r) => r.ano))).sort();
    const base = MESES_PT.map((mesLabel) => {
      const obj: Record<string, string | number | null> = { mes: mesLabel };
      for (const y of years) obj[String(y)] = null;
      return obj;
    });
    for (const r of scopedRows) {
      const idx = r.mes - 1;
      if (idx < 0 || idx > 11) continue;
      const key = String(r.ano);
      const val = Number(r.quantidade_entrada) + Number(r.quantidade_saida);
      base[idx][key] = Number(base[idx][key] ?? 0) + val;
    }
    return { years, data: base };
  }, [scopedRows]);

  const byFilial = useMemo(() => {
    const map = new Map<
      string,
      {
        filial: string;
        codigo: number;
        uf: string;
        entradas: number;
        saidas: number;
      }
    >();
    for (const r of scopedRows) {
      const entry = map.get(r.filial_nome) ?? {
        filial: r.filial_nome,
        codigo: r.filial_codigo,
        uf: r.uf ?? "—",
        entradas: 0,
        saidas: 0,
      };
      entry.entradas += Number(r.quantidade_entrada);
      entry.saidas += Number(r.quantidade_saida);
      map.set(r.filial_nome, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.codigo - b.codigo);
  }, [scopedRows]);

  const byClassificacao = useMemo(() => {
    const map = new Map<
      string,
      {
        classificacao: string;
        linhas: number;
        documentos: number;
        entrada: number;
        saida: number;
        liquido: number;
      }
    >();
    for (const r of baseGeoFiltered) {
      const entry = map.get(r.classificacao) ?? {
        classificacao: r.classificacao,
        linhas: 0,
        documentos: 0,
        entrada: 0,
        saida: 0,
        liquido: 0,
      };
      entry.linhas += r.total_movimentos;
      entry.documentos += r.documentos_distintos;
      entry.entrada += Number(r.quantidade_entrada);
      entry.saida += Number(r.quantidade_saida);
      entry.liquido += Number(r.quantidade_assinada);
      map.set(r.classificacao, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.linhas - a.linhas);
  }, [baseGeoFiltered]);

  const resetFilters = () => {
    setAno("ALL");
    setUf("ALL");
    setFilial("ALL");
    setEscopo("TRANSFERENCIAS");
    setCompareMode("SERIES");
  };

  return (
    <div className="space-y-5">
      {/* Filtros */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <FilterSelect
            label="Ano"
            value={ano}
            onChange={setAno}
            options={anosOptions}
            allLabel="Todos (2024–2026)"
          />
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
            label="Escopo Operacional"
            value={escopo}
            onChange={(v) =>
              setEscopo(
                v as "TRANSFERENCIAS" | "VENDAS_CONSIGNADO" | "TODAS"
              )
            }
            options={[
              {
                label: "Transferências (Entrada/Saída)",
                value: "TRANSFERENCIAS",
              },
              {
                label: "Vendas, Devoluções & Consignado",
                value: "VENDAS_CONSIGNADO",
              },
              { label: "Todas as Movimentações", value: "TODAS" },
            ]}
            allLabel="Transferências (Entrada/Saída)"
          />

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Modo Temporal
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
                Entrada vs Saída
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
                Comparar Anos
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
          title="Transferências · Entrada"
          value={`${formatInt(kpis.transfEntrada)} pçs`}
          subtitle="Recebimento entre matriz e filiais (ES, SP, SC)"
          accent="blue"
          icon={<ArrowLeftRight className="h-4 w-4" />}
        />
        <KpiCard
          title="Transferências · Saída"
          value={`${formatInt(kpis.transfSaida)} pçs`}
          subtitle={`Saldo líquido transferido: ${
            kpis.saldoTransf >= 0 ? "+" : ""
          }${formatInt(kpis.saldoTransf)} pçs`}
          accent="amber"
          icon={<ArrowUpRight className="h-4 w-4" />}
        />
        <KpiCard
          title="Documentos de Transferência"
          value={formatInt(kpis.docsTransf)}
          subtitle="Notas/romaneios distintos no período"
          accent="navy"
          icon={<FileText className="h-4 w-4" />}
        />
        <KpiCard
          title="Vendas Brutas (Referência)"
          value={`${formatInt(kpis.vendasPecas)} pçs`}
          subtitle={`${formatInt(kpis.movsTotais)} registros de estoque no recorte`}
          accent="emerald"
          icon={<PackageCheck className="h-4 w-4" />}
        />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartCard
          title={
            compareMode === "SERIES"
              ? "Fluxo Mensal: Entradas vs. Saídas"
              : "Volume Movimentado: Comparativo Anual (Jan–Dez)"
          }
          subtitle={`Escopo selecionado: ${
            escopo === "TRANSFERENCIAS"
              ? "Transferências entre filiais"
              : escopo === "VENDAS_CONSIGNADO"
                ? "Operações comerciais (vendas e consignado)"
                : "Movimentação total de estoque"
          }`}
          className="lg:col-span-7"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {compareMode === "SERIES" ? (
                <BarChart
                  data={monthlySeries}
                  margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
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
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="entradas"
                    name="Entradas (+)"
                    fill="#0066FF"
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar
                    dataKey="saidas"
                    name="Saídas (-)"
                    fill="#F59E0B"
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              ) : (
                <LineChart
                  data={yoySeries.data}
                  margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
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
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {yoySeries.years.map((yr) => (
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
        </ChartCard>

        <ChartCard
          title="Volume por Filial (Clique para filtrar)"
          subtitle="Comparativo entre as 6 unidades operacionais (ES, SP e SC)"
          className="lg:col-span-5"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byFilial}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 10, bottom: 4 }}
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
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="entradas"
                  name="Entradas"
                  fill="#0066FF"
                  radius={[0, 3, 3, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as
                      | { filial?: string }
                      | undefined;
                    const clicked = String(payload?.filial ?? "");
                    if (!clicked) return;
                    setFilial((prev) => (prev === clicked ? "ALL" : clicked));
                  }}
                />
                <Bar
                  dataKey="saidas"
                  name="Saídas"
                  fill="#0A1E46"
                  radius={[0, 3, 3, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as
                      | { filial?: string }
                      | undefined;
                    const clicked = String(payload?.filial ?? "");
                    if (!clicked) return;
                    setFilial((prev) => (prev === clicked ? "ALL" : clicked));
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Tabela resumo por classificação */}
      <ChartCard
        title="Matriz de Movimentações por Classificação Semântica"
        subtitle="Consolidação de todas as operações do ERP normalizadas no ETL"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2.5">Classificação</th>
                <th className="px-3 py-2.5 text-right">Itens Movimentados</th>
                <th className="px-3 py-2.5 text-right">Docs Distintos</th>
                <th className="px-3 py-2.5 text-right">Qtd. Entrada (+)</th>
                <th className="px-3 py-2.5 text-right">Qtd. Saída (-)</th>
                <th className="px-3 py-2.5 text-right">Saldo Assinado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {byClassificacao.map((row) => (
                <tr
                  key={row.classificacao}
                  className="hover:bg-[#EAF3FF]/45 transition-colors"
                >
                  <td className="px-3 py-2 font-semibold text-[#0A1E46]">
                    {row.classificacao}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-600">
                    {formatInt(row.linhas)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-600">
                    {formatInt(row.documentos)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-emerald-700">
                    {formatInt(row.entrada)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-amber-700">
                    {formatInt(row.saida)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono font-semibold ${
                      row.liquido >= 0 ? "text-[#0066FF]" : "text-rose-600"
                    }`}
                  >
                    {row.liquido >= 0 ? "+" : ""}
                    {formatInt(row.liquido)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
