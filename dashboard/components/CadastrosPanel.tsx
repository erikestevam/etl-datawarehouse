"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Package,
  RotateCcw,
  Search,
  Tag,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type BiCadastroIncompleto,
  type BiCadastrosResumo,
  formatInt,
  formatPercent,
} from "@/lib/supabase";
import { ChartCard, FilterSelect, KpiCard } from "./KpiCard";

interface CadastrosPanelProps {
  resumo: BiCadastrosResumo[];
  incompletos: BiCadastroIncompleto[];
}

const PAGE_SIZE = 20;

export function CadastrosPanel({ resumo, incompletos }: CadastrosPanelProps) {
  const [colecao, setColecao] = useState("ALL");
  const [grupo, setGrupo] = useState("ALL");
  const [situacao, setSituacao] = useState("ALL");
  const [statusFiltro, setStatusFiltro] = useState<
    "ALL" | "COMPLETE" | "INCOMPLETE"
  >("ALL");
  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(1);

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
    const map = new Map<
      string,
      { label: string; completos: number; incompletos: number }
    >();
    for (const r of filteredResumo) {
      const label =
        r.situacao === "A"
          ? "Ativos (A)"
          : r.situacao === "I"
            ? "Inativos (I)"
            : r.situacao;
      const entry = map.get(label) ?? { label, completos: 0, incompletos: 0 };
      if (r.cadastro_completo) entry.completos += r.total_skus;
      else entry.incompletos += r.total_skus;
      map.set(label, entry);
    }
    return Array.from(map.values());
  }, [filteredResumo]);

  const filteredIncompletos = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return incompletos.filter((item) => {
      const col = item.colecao_nome ?? "Sem Coleção";
      const grp = item.grupo_nome ?? "Sem Grupo";
      if (colecao !== "ALL" && col !== colecao) return false;
      if (grupo !== "ALL" && grp !== grupo) return false;
      if (situacao !== "ALL" && item.situacao !== situacao) return false;
      if (statusFiltro === "COMPLETE") return false;
      if (q) {
        const haystack = [
          String(item.produto_codigo),
          item.produto_nome ?? "",
          item.modelo_nome ?? "",
          item.grupo_nome ?? "",
          item.atributos_ausentes ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [incompletos, colecao, grupo, situacao, statusFiltro, busca]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredIncompletos.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredIncompletos.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const resetFilters = () => {
    setColecao("ALL");
    setGrupo("ALL");
    setSituacao("ALL");
    setStatusFiltro("ALL");
    setBusca("");
    setPage(1);
  };

  return (
    <div className="space-y-5">
      {/* Barra de filtros */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <FilterSelect
            label="Coleção"
            value={colecao}
            onChange={(v) => {
              setColecao(v);
              setPage(1);
            }}
            options={colecaoOptions}
            allLabel="Todas as coleções"
          />
          <FilterSelect
            label="Grupo de Produto"
            value={grupo}
            onChange={(v) => {
              setGrupo(v);
              setPage(1);
            }}
            options={grupoOptions}
            allLabel="Todos os grupos"
          />
          <FilterSelect
            label="Situação ERP"
            value={situacao}
            onChange={(v) => {
              setSituacao(v);
              setPage(1);
            }}
            options={[
              { label: "Ativo (A)", value: "A" },
              { label: "Inativo (I)", value: "I" },
            ]}
            allLabel="Ativos e Inativos"
          />
          <FilterSelect
            label="Completude"
            value={statusFiltro}
            onChange={(v) => {
              setStatusFiltro(v as "ALL" | "COMPLETE" | "INCOMPLETE");
              setPage(1);
            }}
            options={[
              { label: "Somente Completos", value: "COMPLETE" },
              { label: "Somente Incompletos", value: "INCOMPLETE" },
            ]}
            allLabel="Todos os SKUs"
          />
          <button
            type="button"
            onClick={resetFilters}
            className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0066FF]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Limpar filtros
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Total de SKUs no Catálogo"
          value={formatInt(kpis.totalSkus)}
          subtitle="Granularidade SKU (produto × cor × tamanho)"
          accent="blue"
          icon={<Package className="h-4 w-4" />}
        />
        <KpiCard
          title="Taxa de Cadastro Completo"
          value={formatPercent(kpis.taxaCompleta, 2)}
          subtitle={`${formatInt(kpis.completos)} SKUs com todos atributos preenchidos`}
          accent="emerald"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          title="SKUs com Pendência Cadastral"
          value={formatInt(kpis.incompletosSkus)}
          subtitle="Itens com coleção ou atributo obrigatório ausente"
          accent={kpis.incompletosSkus > 0 ? "amber" : "emerald"}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <KpiCard
          title="Referências (Produtos Base)"
          value={formatInt(kpis.produtosDistintos)}
          subtitle="Soma por faixa coleção × grupo × situação"
          accent="navy"
          icon={<Tag className="h-4 w-4" />}
        />
      </div>

      {/* Gráficos principais */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartCard
          title="Top 12 Coleções por Volume de SKUs"
          subtitle="Clique em uma barra para filtrar a coleção em todo o painel"
          className="lg:col-span-7"
        >
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={colecoesChart}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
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
                  width={150}
                  tick={{ fontSize: 11, fill: "#0A1E46" }}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatInt(Number(value ?? 0)),
                    String(name ?? ""),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="completos"
                  name="Completos"
                  stackId="a"
                  fill="#0066FF"
                  radius={[0, 0, 0, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry?.payload as
                      | { colecao?: string }
                      | undefined;
                    const clicked = String(payload?.colecao ?? "");
                    if (!clicked) return;
                    setColecao((prev) => (prev === clicked ? "ALL" : clicked));
                    setPage(1);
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
                    setPage(1);
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <ChartCard
            title="Causa das Pendências Cadastrais"
            subtitle="Atributos ausentes nos SKUs incompletos"
          >
            {atributosChart.length === 0 ? (
              <div className="flex h-36 items-center justify-center rounded-lg bg-emerald-50/70 text-xs font-medium text-emerald-700">
                Nenhum SKU incompleto para os filtros selecionados.
              </div>
            ) : (
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={atributosChart}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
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
                      width={110}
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
            )}
          </ChartCard>

          <ChartCard
            title="Completude por Situação no ERP"
            subtitle="Distribuição entre itens Ativos (A) e Inativos (I)"
          >
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={situacaoChart}
                  margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#0A1E46" }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#475569" }}
                    tickFormatter={(v) => formatInt(Number(v))}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatInt(Number(value ?? 0)),
                      String(name ?? ""),
                    ]}
                  />
                  <Bar
                    dataKey="completos"
                    name="Completos"
                    stackId="s"
                    fill="#0A74FF"
                  />
                  <Bar
                    dataKey="incompletos"
                    name="Incompletos"
                    stackId="s"
                    fill="#F59E0B"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      </div>

      {/* Tabela interativa de SKUs incompletos */}
      <ChartCard
        title={`Detalhamento dos SKUs Incompletos (${formatInt(
          filteredIncompletos.length
        )} registros)`}
        subtitle="Auditoria direta para saneamento cadastral no ERP Firebird"
        rightSlot={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar código, nome ou atributo..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-3 text-xs text-[#0A1E46] outline-none transition focus:border-[#0066FF] focus:bg-white focus:ring-2 focus:ring-[#0066FF]/15"
            />
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2.5">SKU / Cód.</th>
                <th className="px-3 py-2.5">Produto</th>
                <th className="px-3 py-2.5">Grupo</th>
                <th className="px-3 py-2.5">Cor / Tam.</th>
                <th className="px-3 py-2.5">Situação</th>
                <th className="px-3 py-2.5">Atributo Ausente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-8 text-center text-slate-400"
                  >
                    Nenhum registro encontrado para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                pageItems.map((item) => (
                  <tr
                    key={item.produto_sk}
                    className="hover:bg-[#EAF3FF]/45 transition-colors"
                  >
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      #{item.produto_codigo} · SK {item.produto_sk}
                    </td>
                    <td className="px-3 py-2 font-medium text-[#0A1E46]">
                      {item.produto_nome ?? "Sem descrição"}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                      {item.grupo_nome ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                      {item.cor_nome ?? "—"} · {item.tamanho_nome ?? "—"}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.situacao === "A"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.situacao === "A" ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200/60">
                        {item.atributos_ausentes}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            Página <strong className="text-[#0A1E46]">{currentPage}</strong> de{" "}
            <strong className="text-[#0A1E46]">{totalPages}</strong> (
            {formatInt(filteredIncompletos.length)} itens)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-[#0A1E46] disabled:opacity-40 hover:bg-slate-50"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-[#0A1E46] disabled:opacity-40 hover:bg-slate-50"
            >
              Próxima
            </button>
          </div>
        </div>
      </ChartCard>
    </div>
  );
}
