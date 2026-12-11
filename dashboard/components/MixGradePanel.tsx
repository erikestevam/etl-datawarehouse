"use client";

import React, { useMemo, useState } from "react";
import {
  Layers,
  Percent,
  RotateCcw,
  Ruler,
  ShoppingBag,
  Tags,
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
  type BiFilial,
  type BiVendasGrade,
  type BiVendasMix,
  formatInt,
  formatPercent,
} from "@/lib/supabase";
import {
  ChartCard,
  ChartFocusContainer,
  FilterSelect,
  KpiCard,
} from "./KpiCard";

interface MixGradePanelProps {
  vendasMix: BiVendasMix[];
  vendasGrade: BiVendasGrade[];
  filiais: BiFilial[];
}

const TAMANHO_ORDER = [
  "PP",
  "P",
  "M",
  "G",
  "GG",
  "G1",
  "G2",
  "G3",
  "G4",
  "UN",
  "P/M",
  "G/G",
  "GGP",
  "2",
  "4",
  "6",
  "8",
  "10",
  "12",
  "14",
  "16",
  "40",
  "42",
  "44",
  "46",
  "48",
  "50",
];

function tamanhoSortIndex(t: string): number {
  const idx = TAMANHO_ORDER.indexOf(t.trim().toUpperCase());
  return idx === -1 ? 999 : idx;
}

export function MixGradePanel({
  vendasMix,
  vendasGrade,
  filiais,
}: MixGradePanelProps) {
  const [ano, setAno] = useState("ALL");
  const [uf, setUf] = useState("ALL");
  const [filial, setFilial] = useState("ALL");
  const [colecao, setColecao] = useState("ALL");
  const [grupo, setGrupo] = useState("ALL");
  const [expandedChart, setExpandedChart] = useState<string | null>(null);

  const anosOptions = useMemo(() => {
    const set = new Set<number>();
    for (const r of vendasMix) set.add(r.ano);
    return Array.from(set)
      .sort()
      .map((a) => ({ label: String(a), value: String(a) }));
  }, [vendasMix]);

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

  const colecaoOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of vendasMix) {
      map.set(r.colecao_nome, (map.get(r.colecao_nome) ?? 0) + r.vendas_brutas);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 35)
      .map(([c]) => ({ label: c, value: c }));
  }, [vendasMix]);

  const grupoOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of vendasGrade) {
      map.set(r.grupo_nome, (map.get(r.grupo_nome) ?? 0) + r.vendas_brutas);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 35)
      .map(([g]) => ({ label: g, value: g }));
  }, [vendasGrade]);

  const mixFiltrado = useMemo(() => {
    return vendasMix.filter((r) => {
      if (ano !== "ALL" && String(r.ano) !== ano) return false;
      if (uf !== "ALL" && r.uf !== uf) return false;
      if (filial !== "ALL" && r.filial_nome !== filial) return false;
      if (colecao !== "ALL" && r.colecao_nome !== colecao) return false;
      return true;
    });
  }, [vendasMix, ano, uf, filial, colecao]);

  const gradePorAno = useMemo(() => {
    return vendasGrade.filter((r) => ano === "ALL" || String(r.ano) === ano);
  }, [vendasGrade, ano]);

  const gradeFiltrada = useMemo(() => {
    return gradePorAno.filter(
      (r) => grupo === "ALL" || r.grupo_nome === grupo
    );
  }, [gradePorAno, grupo]);

  const kpis = useMemo(() => {
    let brutasMix = 0;
    let devMix = 0;
    let liqMix = 0;
    const colMap = new Map<string, number>();
    for (const r of mixFiltrado) {
      brutasMix += r.vendas_brutas;
      devMix += r.devolucoes;
      liqMix += r.demanda_liquida;
      colMap.set(
        r.colecao_nome,
        (colMap.get(r.colecao_nome) ?? 0) + r.demanda_liquida
      );
    }
    let topCol = { nome: "—", valor: 0 };
    for (const [nome, valor] of colMap.entries()) {
      if (valor > topCol.valor) topCol = { nome, valor };
    }

    const grpMap = new Map<string, number>();
    const tamMap = new Map<string, number>();
    let brutasGrade = 0;
    for (const r of gradeFiltrada) {
      brutasGrade += r.vendas_brutas;
      grpMap.set(r.grupo_nome, (grpMap.get(r.grupo_nome) ?? 0) + r.vendas_brutas);
      tamMap.set(
        r.tamanho_nome,
        (tamMap.get(r.tamanho_nome) ?? 0) + r.vendas_brutas
      );
    }
    let topGrp = { nome: "—", valor: 0 };
    for (const [nome, valor] of grpMap.entries()) {
      if (valor > topGrp.valor) topGrp = { nome, valor };
    }
    let topTam = { nome: "—", valor: 0 };
    for (const [nome, valor] of tamMap.entries()) {
      if (valor > topTam.valor) topTam = { nome, valor };
    }

    return {
      brutasMix,
      devMix,
      liqMix,
      taxaDevMix: brutasMix > 0 ? (devMix / brutasMix) * 100 : 0,
      topCol,
      topColShare: liqMix > 0 ? (topCol.valor / liqMix) * 100 : 0,
      topGrp,
      topTam,
      topTamShare: brutasGrade > 0 ? (topTam.valor / brutasGrade) * 100 : 0,
    };
  }, [mixFiltrado, gradeFiltrada]);

  const topColecoes = useMemo(() => {
    const map = new Map<
      string,
      { colecao: string; liquida: number; devolucoes: number; brutas: number }
    >();
    for (const r of mixFiltrado) {
      const cur = map.get(r.colecao_nome) ?? {
        colecao: r.colecao_nome,
        liquida: 0,
        devolucoes: 0,
        brutas: 0,
      };
      cur.liquida += r.demanda_liquida;
      cur.devolucoes += r.devolucoes;
      cur.brutas += r.vendas_brutas;
      map.set(r.colecao_nome, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.brutas - a.brutas)
      .slice(0, 10);
  }, [mixFiltrado]);

  const topGrupos = useMemo(() => {
    const map = new Map<
      string,
      { grupo: string; brutas: number; devolucoes: number; liquida: number }
    >();
    for (const r of gradePorAno) {
      const cur = map.get(r.grupo_nome) ?? {
        grupo: r.grupo_nome,
        brutas: 0,
        devolucoes: 0,
        liquida: 0,
      };
      cur.brutas += r.vendas_brutas;
      cur.devolucoes += r.devolucoes;
      cur.liquida += r.demanda_liquida;
      map.set(r.grupo_nome, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.brutas - a.brutas)
      .slice(0, 10);
  }, [gradePorAno]);

  const gradeDistribuicao = useMemo(() => {
    const map = new Map<
      string,
      { tamanho: string; brutas: number; devolucoes: number }
    >();
    for (const r of gradeFiltrada) {
      const cur = map.get(r.tamanho_nome) ?? {
        tamanho: r.tamanho_nome,
        brutas: 0,
        devolucoes: 0,
      };
      cur.brutas += r.vendas_brutas;
      cur.devolucoes += r.devolucoes;
      map.set(r.tamanho_nome, cur);
    }
    const topByVol = Array.from(map.values())
      .sort((a, b) => b.brutas - a.brutas)
      .slice(0, 14);
    return topByVol.sort((a, b) => {
      const diff = tamanhoSortIndex(a.tamanho) - tamanhoSortIndex(b.tamanho);
      return diff !== 0 ? diff : b.brutas - a.brutas;
    });
  }, [gradeFiltrada]);

  const devolucaoPorGrupo = useMemo(() => {
    const map = new Map<
      string,
      { grupo: string; brutas: number; devolucoes: number }
    >();
    for (const r of gradePorAno) {
      const cur = map.get(r.grupo_nome) ?? {
        grupo: r.grupo_nome,
        brutas: 0,
        devolucoes: 0,
      };
      cur.brutas += r.vendas_brutas;
      cur.devolucoes += r.devolucoes;
      map.set(r.grupo_nome, cur);
    }
    return Array.from(map.values())
      .filter((x) => x.brutas >= 300)
      .map((x) => ({
        ...x,
        taxaDev: (x.devolucoes / x.brutas) * 100,
      }))
      .sort((a, b) => b.taxaDev - a.taxaDev)
      .slice(0, 10);
  }, [gradePorAno]);

  const hasFilters =
    ano !== "ALL" ||
    uf !== "ALL" ||
    filial !== "ALL" ||
    colecao !== "ALL" ||
    grupo !== "ALL";

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Ano"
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
            label="Loja"
            value={filial}
            onChange={setFilial}
            options={filialOptions}
          />
          <FilterSelect
            label="Coleção"
            value={colecao}
            onChange={setColecao}
            options={colecaoOptions}
          />
          <FilterSelect
            label="Grupo"
            value={grupo}
            onChange={setGrupo}
            options={grupoOptions}
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setAno("ALL");
              setUf("ALL");
              setFilial("ALL");
              setColecao("ALL");
              setGrupo("ALL");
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
          title="Vendas Brutas (Mix Lojas)"
          value={formatInt(kpis.brutasMix)}
          subtitle={`Líquida: ${formatInt(kpis.liqMix)} · Dev.: ${formatPercent(kpis.taxaDevMix, 1)}`}
          accent="blue"
          icon={<ShoppingBag className="h-4 w-4" />}
        />
        <KpiCard
          title="Coleção Líder (Lojas)"
          value={kpis.topCol.nome}
          subtitle={`${formatInt(kpis.topCol.valor)} pçs líq. (${formatPercent(kpis.topColShare, 1)})`}
          accent="navy"
          icon={<Layers className="h-4 w-4" />}
        />
        <KpiCard
          title="Grupo Líder (Rede)"
          value={kpis.topGrp.nome}
          subtitle={`${formatInt(kpis.topGrp.valor)} pçs brutas`}
          accent="emerald"
          icon={<Tags className="h-4 w-4" />}
        />
        <KpiCard
          title="Tamanho Líder (Grade)"
          value={kpis.topTam.nome}
          subtitle={`${formatInt(kpis.topTam.valor)} pçs (${formatPercent(kpis.topTamShare, 1)} da grade)`}
          accent="amber"
          icon={<Ruler className="h-4 w-4" />}
        />
      </div>

      {(() => {
        const colecoesTitle = "Top 10 Coleções no Varejo (Clique para filtrar)";
        const colecoesSubtitle =
          "Demanda líquida + devoluções · filtra por Ano, UF e Loja";
        const colecoesContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topColecoes}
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
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="colecao"
                  width={136}
                  tick={{ fontSize: 10, fill: "#334155" }}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${formatInt(Number(value))} pçs`,
                    String(name ?? ""),
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 10.5 }} />
                <Bar
                  dataKey="liquida"
                  name="Demanda Líquida"
                  stackId="a"
                  radius={[0, 0, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const p = (
                      entry as unknown as { payload?: { colecao?: string } }
                    )?.payload;
                    if (p?.colecao) {
                      setColecao((cur) =>
                        cur === p.colecao ? "ALL" : (p.colecao ?? "ALL")
                      );
                    }
                  }}
                >
                  {topColecoes.map((entry) => (
                    <Cell
                      key={entry.colecao}
                      fill={
                        colecao === "ALL" || colecao === entry.colecao
                          ? "#2563eb"
                          : "#cbd5e1"
                      }
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="devolucoes"
                  name="Devoluções"
                  stackId="a"
                  fill="#fb7185"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        const gradeTitle = "Curva de Grade por Tamanho (PP → G4 / Numérico)";
        const gradeSubtitle =
          grupo === "ALL"
            ? "Distribuição consolidada da rede por Ano"
            : `Grade filtrada para o grupo ${grupo}`;
        const gradeContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={gradeDistribuicao}
                margin={{ top: 8, right: 12, left: -10, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="tamanho"
                  tick={{ fontSize: 11, fill: "#475569" }}
                />
                <YAxis
                  tick={{ fontSize: 10.5, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${formatInt(Number(value))} pçs`,
                    String(name ?? ""),
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="brutas"
                  name="Vendas Brutas"
                  fill="#0f766e"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        const gruposTitle =
          "Top 10 Grupos de Produto (Clique para filtrar Grade)";
        const gruposSubtitle = "Volume bruto de vendas na rede varejista por Ano";
        const gruposContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topGrupos}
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
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="grupo"
                  width={136}
                  tick={{ fontSize: 10, fill: "#334155" }}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    `${formatInt(Number(value))} pçs`,
                    "Vendas Brutas",
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="brutas"
                  name="Vendas Brutas"
                  radius={[0, 4, 4, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const p = (
                      entry as unknown as { payload?: { grupo?: string } }
                    )?.payload;
                    if (p?.grupo) {
                      setGrupo((cur) =>
                        cur === p.grupo ? "ALL" : (p.grupo ?? "ALL")
                      );
                    }
                  }}
                >
                  {topGrupos.map((entry) => (
                    <Cell
                      key={entry.grupo}
                      fill={
                        grupo === "ALL" || grupo === entry.grupo
                          ? "#1e3a8a"
                          : "#cbd5e1"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        const devolucaoTitle = "Taxa de Devolução (%) por Grupo de Produto";
        const devolucaoSubtitle =
          "Grupos com >= 300 pçs brutas · foco em ajuste de modelagem e troca";
        const devolucaoRight = (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
            <Percent className="h-3 w-3" />
            Média {formatPercent(kpis.taxaDevMix, 1)}
          </span>
        );
        const devolucaoContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={devolucaoPorGrupo}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 6, bottom: 2 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10.5, fill: "#475569" }}
                  tickFormatter={(v) => `${Number(v)}%`}
                />
                <YAxis
                  type="category"
                  dataKey="grupo"
                  width={136}
                  tick={{ fontSize: 10, fill: "#334155" }}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    formatPercent(Number(value), 2),
                    "Taxa de Devolução",
                  ]}
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="taxaDev"
                  name="Taxa Devolução %"
                  fill="#e11d48"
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
                id: "colecoes",
                title: colecoesTitle,
                subtitle: colecoesSubtitle,
                content: colecoesContent,
              },
              {
                id: "grade",
                title: gradeTitle,
                subtitle: gradeSubtitle,
                content: gradeContent,
              },
              {
                id: "grupos",
                title: gruposTitle,
                subtitle: gruposSubtitle,
                content: gruposContent,
              },
              {
                id: "devolucao",
                title: devolucaoTitle,
                subtitle: devolucaoSubtitle,
                rightSlot: devolucaoRight,
                content: devolucaoContent,
              },
            ]}
          >
            <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-2 gap-2.5 lg:grid-cols-2">
              <ChartCard
                title={colecoesTitle}
                subtitle={colecoesSubtitle}
                onToggleExpand={() => setExpandedChart("colecoes")}
                className="min-h-0 h-full"
              >
                {colecoesContent}
              </ChartCard>

              <ChartCard
                title={gradeTitle}
                subtitle={gradeSubtitle}
                onToggleExpand={() => setExpandedChart("grade")}
                className="min-h-0 h-full"
              >
                {gradeContent}
              </ChartCard>

              <ChartCard
                title={gruposTitle}
                subtitle={gruposSubtitle}
                onToggleExpand={() => setExpandedChart("grupos")}
                className="min-h-0 h-full"
              >
                {gruposContent}
              </ChartCard>

              <ChartCard
                title={devolucaoTitle}
                subtitle={devolucaoSubtitle}
                rightSlot={devolucaoRight}
                onToggleExpand={() => setExpandedChart("devolucao")}
                className="min-h-0 h-full"
              >
                {devolucaoContent}
              </ChartCard>
            </div>
          </ChartFocusContainer>
        );
      })()}
    </div>
  );
}
