"use client";

import React, { useMemo, useState } from "react";
import {
  Boxes,
  CloudRain,
  Compass,
  MapPin,
  RotateCcw,
  Thermometer,
  Warehouse,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type BiDemandaClima,
  type BiEstoqueGeografia,
  type BiFilial,
  formatAnoMes,
  formatDecimal,
  formatInt,
} from "@/lib/supabase";
import {
  ChartCard,
  ChartFocusContainer,
  FilterSelect,
  KpiCard,
} from "./KpiCard";

interface EstoqueClimaPanelProps {
  filiais: BiFilial[];
  estoque: BiEstoqueGeografia[];
  clima: BiDemandaClima[];
}

export function EstoqueClimaPanel({
  filiais,
  estoque,
  clima,
}: EstoqueClimaPanelProps) {
  const [uf, setUf] = useState("ALL");
  const [filial, setFilial] = useState("ALL");
  const [localNome, setLocalNome] = useState("ALL");
  const [colecao, setColecao] = useState("ALL");
  const [ano, setAno] = useState("ALL");
  const [climaMetric, setClimaMetric] = useState<"TEMP" | "CHUVA">("TEMP");
  const [climaView, setClimaView] = useState<
    "FAIXAS" | "DISPERSAO" | "TEMPORAL"
  >("FAIXAS");
  const [expandedChart, setExpandedChart] = useState<string | null>(null);

  const ufOptions = useMemo(() => {
    const set = new Set<string>();
    for (const f of filiais) if (f.uf) set.add(f.uf);
    return Array.from(set)
      .sort()
      .map((u) => ({ label: u, value: u }));
  }, [filiais]);

  const filialOptions = useMemo(() => {
    return filiais
      .filter((f) => uf === "ALL" || f.uf === uf)
      .sort((a, b) => a.filial_codigo - b.filial_codigo)
      .map((f) => ({
        label: `${f.filial_codigo} · ${f.nome} (${f.uf ?? "—"})`,
        value: f.nome,
      }));
  }, [filiais, uf]);

  const localOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of estoque) {
      if (uf !== "ALL" && r.uf !== uf) continue;
      if (filial !== "ALL" && r.filial_nome !== filial) continue;
      if (r.local_nome) set.add(r.local_nome);
    }
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((v) => ({ label: v, value: v }));
  }, [estoque, uf, filial]);

  const colecaoOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of estoque) {
      set.add(r.colecao_nome ?? "Sem Coleção");
    }
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((v) => ({ label: v, value: v }));
  }, [estoque]);

  const anoOptions = useMemo(() => {
    const set = new Set<number>();
    for (const c of clima) set.add(c.ano);
    return Array.from(set)
      .sort((a, b) => a - b)
      .map((y) => ({ label: String(y), value: String(y) }));
  }, [clima]);

  const filteredEstoque = useMemo(() => {
    return estoque.filter((r) => {
      if (uf !== "ALL" && r.uf !== uf) return false;
      if (filial !== "ALL" && r.filial_nome !== filial) return false;
      if (localNome !== "ALL" && (r.local_nome ?? "—") !== localNome)
        return false;
      if (colecao !== "ALL" && (r.colecao_nome ?? "Sem Coleção") !== colecao)
        return false;
      return true;
    });
  }, [estoque, uf, filial, localNome, colecao]);

  const filteredClima = useMemo(() => {
    return clima.filter((c) => {
      if (c.filial_codigo === 1) return false;
      if (uf !== "ALL" && c.uf !== uf) return false;
      if (filial !== "ALL" && c.filial_nome !== filial) return false;
      if (ano !== "ALL" && String(c.ano) !== ano) return false;
      return true;
    });
  }, [clima, uf, filial, ano]);

  const stockKpis = useMemo(() => {
    let disponivel = 0;
    let reservado = 0;
    let skusSaldo = 0;
    let dataRef = "—";
    for (const r of filteredEstoque) {
      disponivel += Number(r.saldo_disponivel);
      reservado += Number(r.saldo_reservado);
      skusSaldo += r.skus_com_saldo;
      dataRef = r.data_referencia;
    }
    return { disponivel, reservado, skusSaldo, dataRef };
  }, [filteredEstoque]);

  const climaKpis = useMemo(() => {
    let demandaTotal = 0;
    let tempSum = 0;
    let tempCount = 0;
    let chuvaSum = 0;
    let chuvaCount = 0;
    for (const c of filteredClima) {
      demandaTotal += Number(c.demanda_liquida);
      if (c.temp_media !== null && c.temp_media !== undefined) {
        tempSum += Number(c.temp_media);
        tempCount += 1;
      }
      if (c.chuva_total_mm !== null && c.chuva_total_mm !== undefined) {
        chuvaSum += Number(c.chuva_total_mm);
        chuvaCount += 1;
      }
    }
    return {
      demandaTotal,
      tempMedia: tempCount > 0 ? tempSum / tempCount : 0,
      chuvaMedia: chuvaCount > 0 ? chuvaSum / chuvaCount : 0,
    };
  }, [filteredClima]);

  const geoBranches = useMemo(() => {
    const stockByCod = new Map<number, number>();
    for (const r of filteredEstoque) {
      stockByCod.set(
        r.filial_codigo,
        (stockByCod.get(r.filial_codigo) ?? 0) + Number(r.saldo_disponivel)
      );
    }

    const demandaByCod = new Map<number, number>();
    for (const c of filteredClima) {
      demandaByCod.set(
        c.filial_codigo,
        (demandaByCod.get(c.filial_codigo) ?? 0) + Number(c.demanda_liquida)
      );
    }

    const items = filiais.map((f) => ({
      ...f,
      saldoDisponivel: stockByCod.get(f.filial_codigo) ?? 0,
      demandaLiquida: demandaByCod.get(f.filial_codigo) ?? 0,
    }));

    const maxSaldo = Math.max(1, ...items.map((x) => x.saldoDisponivel));
    const minLon = -51.5;
    const maxLon = -39.5;
    const minLat = -30.5;
    const maxLat = -18.5;

    return items.map((item) => {
      const lon = item.longitude ?? -45;
      const lat = item.latitude ?? -23;
      const xPct = ((lon - minLon) / (maxLon - minLon)) * 84 + 8;
      const yPct = ((maxLat - lat) / (maxLat - minLat)) * 80 + 10;
      const radius =
        8 + Math.sqrt(Math.max(0, item.saldoDisponivel) / maxSaldo) * 16;
      return { ...item, xPct, yPct, radius };
    });
  }, [filiais, filteredEstoque, filteredClima]);

  const stockByCollection = useMemo(() => {
    const map = new Map<
      string,
      { colecao: string; disponivel: number; reservado: number }
    >();
    for (const r of filteredEstoque) {
      const col = r.colecao_nome ?? "Sem Coleção";
      const entry = map.get(col) ?? {
        colecao: col,
        disponivel: 0,
        reservado: 0,
      };
      entry.disponivel += Number(r.saldo_disponivel);
      entry.reservado += Number(r.saldo_reservado);
      map.set(col, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => b.disponivel - a.disponivel)
      .slice(0, 8);
  }, [filteredEstoque]);

  const climateSeries = useMemo(() => {
    const map = new Map<
      string,
      {
        anoMes: string;
        label: string;
        vendas: number;
        devolucoes: number;
        demanda: number;
        tempSum: number;
        tempN: number;
        chuvaSum: number;
        chuvaN: number;
      }
    >();

    for (const c of filteredClima) {
      const entry = map.get(c.ano_mes) ?? {
        anoMes: c.ano_mes,
        label: formatAnoMes(c.ano_mes),
        vendas: 0,
        devolucoes: 0,
        demanda: 0,
        tempSum: 0,
        tempN: 0,
        chuvaSum: 0,
        chuvaN: 0,
      };
      entry.vendas += Number(c.vendas_brutas);
      entry.devolucoes += Number(c.devolucoes);
      entry.demanda += Number(c.demanda_liquida);
      if (c.temp_media !== null && c.temp_media !== undefined) {
        entry.tempSum += Number(c.temp_media);
        entry.tempN += 1;
      }
      if (c.chuva_total_mm !== null && c.chuva_total_mm !== undefined) {
        entry.chuvaSum += Number(c.chuva_total_mm);
        entry.chuvaN += 1;
      }
      map.set(c.ano_mes, entry);
    }

    return Array.from(map.values())
      .sort((a, b) => a.anoMes.localeCompare(b.anoMes))
      .map((e) => ({
        label: e.label,
        demanda: e.demanda,
        vendas: e.vendas,
        devolucoes: e.devolucoes,
        tempMedia:
          e.tempN > 0 ? Number((e.tempSum / e.tempN).toFixed(1)) : null,
        chuvaMm:
          e.chuvaN > 0 ? Number((e.chuvaSum / e.chuvaN).toFixed(1)) : null,
      }));
  }, [filteredClima]);

  const scatterData = useMemo(() => {
    return climateSeries
      .map((p) => ({
        label: p.label,
        demanda: p.demanda,
        xVal: climaMetric === "TEMP" ? p.tempMedia : p.chuvaMm,
      }))
      .filter(
        (p): p is { label: string; demanda: number; xVal: number } =>
          p.xVal !== null
      );
  }, [climateSeries, climaMetric]);

  const climaStats = useMemo(() => {
    const n = scatterData.length;
    if (n < 2) {
      return {
        r: 0,
        diffPct: 0,
        trendLineData: [] as Array<{
          label: string;
          xVal: number;
          demanda: number;
        }>,
      };
    }

    let sumX = 0;
    let sumY = 0;
    for (const p of scatterData) {
      sumX += p.xVal;
      sumY += p.demanda;
    }
    const meanX = sumX / n;
    const meanY = sumY / n;

    let num = 0;
    let denX = 0;
    let denY = 0;
    let minX = scatterData[0].xVal;
    let maxX = scatterData[0].xVal;

    for (const p of scatterData) {
      const dx = p.xVal - meanX;
      const dy = p.demanda - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
      if (p.xVal < minX) minX = p.xVal;
      if (p.xVal > maxX) maxX = p.xVal;
    }

    const slope = denX > 0 ? num / denX : 0;
    const intercept = meanY - slope * meanX;
    const r = denX > 0 && denY > 0 ? num / Math.sqrt(denX * denY) : 0;

    const sorted = [...scatterData].sort((a, b) => a.xVal - b.xVal);
    const mid = Math.floor(n / 2);
    const lowSlice = sorted.slice(0, mid);
    const highSlice = sorted.slice(mid);
    const avgLow =
      lowSlice.length > 0
        ? lowSlice.reduce((s, p) => s + p.demanda, 0) / lowSlice.length
        : 0;
    const avgHigh =
      highSlice.length > 0
        ? highSlice.reduce((s, p) => s + p.demanda, 0) / highSlice.length
        : 0;
    const diffPct = avgLow > 0 ? ((avgHigh - avgLow) / avgLow) * 100 : 0;

    const trendLineData =
      maxX > minX
        ? [
            {
              label: "Tendência Mín",
              xVal: minX,
              demanda: Math.max(0, Math.round(slope * minX + intercept)),
            },
            {
              label: "Tendência Máx",
              xVal: maxX,
              demanda: Math.max(0, Math.round(slope * maxX + intercept)),
            },
          ]
        : [];

    return { r, diffPct, trendLineData };
  }, [scatterData]);

  const faixasClimaData = useMemo(() => {
    const tempBuckets = [
      { faixa: "< 16°C", color: "#3b82f6", match: (v: number) => v < 16 },
      {
        faixa: "16–18°C",
        color: "#0ea5e9",
        match: (v: number) => v >= 16 && v < 18,
      },
      {
        faixa: "18–20°C",
        color: "#14b8a6",
        match: (v: number) => v >= 18 && v < 20,
      },
      {
        faixa: "20–22°C",
        color: "#10b981",
        match: (v: number) => v >= 20 && v < 22,
      },
      {
        faixa: "22–24°C",
        color: "#f59e0b",
        match: (v: number) => v >= 22 && v < 24,
      },
      {
        faixa: "24–26°C",
        color: "#f97316",
        match: (v: number) => v >= 24 && v < 26,
      },
      { faixa: ">= 26°C", color: "#ef4444", match: (v: number) => v >= 26 },
    ];

    const chuvaBuckets = [
      {
        faixa: "Seco (< 25mm)",
        color: "#f59e0b",
        match: (v: number) => v < 25,
      },
      {
        faixa: "25–50mm",
        color: "#38bdf8",
        match: (v: number) => v >= 25 && v < 50,
      },
      {
        faixa: "50–100mm",
        color: "#0ea5e9",
        match: (v: number) => v >= 50 && v < 100,
      },
      {
        faixa: "100–150mm",
        color: "#2563eb",
        match: (v: number) => v >= 100 && v < 150,
      },
      { faixa: "> 150mm", color: "#1e3a8a", match: (v: number) => v >= 150 },
    ];

    const defs = climaMetric === "TEMP" ? tempBuckets : chuvaBuckets;
    const acc = defs.map((d) => ({ ...d, sum: 0, count: 0 }));

    for (const c of filteredClima) {
      const val = climaMetric === "TEMP" ? c.temp_media : c.chuva_total_mm;
      if (val === null || val === undefined) continue;
      const numVal = Number(val);
      const bucket = acc.find((b) => b.match(numVal));
      if (bucket) {
        bucket.sum += Number(c.demanda_liquida);
        bucket.count += 1;
      }
    }

    return acc
      .filter((b) => b.count > 0)
      .map((b) => ({
        faixa: b.faixa,
        color: b.color,
        mediaVendas: Math.round(b.sum / b.count),
        amostras: b.count,
      }));
  }, [filteredClima, climaMetric]);

  const resetFilters = () => {
    setUf("ALL");
    setFilial("ALL");
    setLocalNome("ALL");
    setColecao("ALL");
    setAno("ALL");
  };

  return (
    <div className="h-full flex flex-col gap-3 min-h-0">
      {/* Filtros compactos */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 shadow-xs shrink-0">
        <div className="flex flex-wrap items-end gap-2.5">
          <FilterSelect
            label="UF (IBGE)"
            value={uf}
            onChange={(v) => {
              setUf(v);
              setFilial("ALL");
              setLocalNome("ALL");
            }}
            options={ufOptions}
            allLabel="ES, SP e SC"
          />
          <FilterSelect
            label="Filial"
            value={filial}
            onChange={(v) => {
              setFilial(v);
              setLocalNome("ALL");
            }}
            options={filialOptions}
            allLabel="Todas as 6 unidades"
          />
          <FilterSelect
            label="Local / Depósito"
            value={localNome}
            onChange={setLocalNome}
            options={localOptions}
            allLabel="Todos os locais"
          />
          <FilterSelect
            label="Coleção (Estoque)"
            value={colecao}
            onChange={setColecao}
            options={colecaoOptions}
            allLabel="Todas as coleções"
          />
          <FilterSelect
            label="Ano (Clima)"
            value={ano}
            onChange={setAno}
            options={anoOptions}
            allLabel="Todos (2024–2026)"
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
          title="Saldo Disponível"
          value={`${formatInt(stockKpis.disponivel)} pçs`}
          subtitle={`Snapshot em ${stockKpis.dataRef}`}
          accent="blue"
          icon={<Warehouse className="h-4 w-4" />}
        />
        <KpiCard
          title="Reservado & SKUs"
          value={`${formatInt(stockKpis.reservado)} pçs`}
          subtitle={`${formatInt(stockKpis.skusSaldo)} SKUs c/ saldo`}
          accent="navy"
          icon={<Boxes className="h-4 w-4" />}
        />
        <KpiCard
          title="Demanda Líquida (Varejo)"
          value={`${formatInt(climaKpis.demandaTotal)} pçs`}
          subtitle="5 lojas varejo; exclui Matriz"
          accent="emerald"
          icon={<Compass className="h-4 w-4" />}
        />
        <KpiCard
          title="Clima Médio INMET"
          value={`${formatDecimal(climaKpis.tempMedia, 1)} °C`}
          subtitle={`Chuva: ${formatDecimal(climaKpis.chuvaMedia, 1)} mm/mês`}
          accent="amber"
          icon={<Thermometer className="h-4 w-4" />}
        />
      </div>

      {/* Grid 2 linhas ocupando 100% da altura restante */}
      {(() => {
        const mapaTitle = "Mapa Geográfico (IBGE + Estação INMET)";
        const mapaSubtitle =
          "Clique em uma unidade para filtrar Estoque & Clima";
        const mapaContent = (
          <div className="h-full grid grid-cols-1 gap-3 md:grid-cols-12 min-h-0">
            <div className="md:col-span-6 h-full rounded-xl border border-slate-200 bg-gradient-to-br from-[#EAF3FF] to-[#F8FAFC] p-2 flex items-center justify-center min-h-0">
              <svg
                viewBox="0 0 320 230"
                className="h-full w-full select-none"
                role="img"
                aria-label="Mapa de coordenadas IBGE das filiais"
              >
                {[45, 95, 145, 195].map((y) => (
                  <line
                    key={`h-${y}`}
                    x1={16}
                    y1={y}
                    x2={304}
                    y2={y}
                    stroke="#CBD5E1"
                    strokeDasharray="3 3"
                    strokeWidth={0.8}
                  />
                ))}
                {[60, 130, 200, 270].map((x) => (
                  <line
                    key={`v-${x}`}
                    x1={x}
                    y1={12}
                    x2={x}
                    y2={216}
                    stroke="#CBD5E1"
                    strokeDasharray="3 3"
                    strokeWidth={0.8}
                  />
                ))}
                {geoBranches.map((b) => {
                  const cx = (b.xPct / 100) * 320;
                  const cy = (b.yPct / 100) * 230;
                  const active = filial === "ALL" || filial === b.nome;
                  const isExact = filial === b.nome;
                  return (
                    <g
                      key={b.filial_codigo}
                      className="cursor-pointer"
                      onClick={() =>
                        setFilial((prev) => (prev === b.nome ? "ALL" : b.nome))
                      }
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={b.radius}
                        fill={isExact ? "#0A1E46" : "#0066FF"}
                        fillOpacity={active ? 0.28 : 0.08}
                        stroke={isExact ? "#0A1E46" : "#0066FF"}
                        strokeWidth={isExact ? 2.5 : 1.5}
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={4}
                        fill={isExact ? "#F59E0B" : "#0066FF"}
                      />
                      <text
                        x={cx + 8}
                        y={cy + 3}
                        fontSize={9}
                        fontWeight={600}
                        fill={active ? "#0A1E46" : "#94A3B8"}
                      >
                        {b.municipio ?? b.nome} ({b.uf})
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="md:col-span-6 h-full overflow-y-auto pr-1 space-y-1.5 min-h-0">
              {geoBranches.map((b) => {
                const isSelected = filial === b.nome;
                return (
                  <button
                    key={b.filial_codigo}
                    type="button"
                    onClick={() =>
                      setFilial((prev) => (prev === b.nome ? "ALL" : b.nome))
                    }
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition ${
                      isSelected
                        ? "border-[#0066FF] bg-[#EAF3FF]/80 ring-1 ring-[#0066FF]"
                        : "border-slate-200 bg-white hover:border-[#0066FF]/50 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0A1E46] truncate">
                        <MapPin className="h-3 w-3 text-[#0066FF] shrink-0" />
                        {b.filial_codigo} · {b.municipio}/{b.uf}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-[#0066FF] shrink-0">
                        {formatInt(b.saldoDisponivel)} pçs
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-500">
                      <span className="truncate">
                        INMET: {b.estacao_inmet ?? "—"} (
                        {formatDecimal(Number(b.distancia_estacao_km ?? 0), 1)}{" "}
                        km)
                      </span>
                      <span className="shrink-0">
                        Dem: {formatInt(b.demandaLiquida)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );

        const estoqueColTitle =
          "Top Coleções em Estoque (Disponível vs. Reservado)";
        const estoqueColSubtitle = "Clique em uma coleção para filtrar";
        const estoqueColContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stockByCollection}
                layout="vertical"
                margin={{ top: 2, right: 18, left: 6, bottom: 2 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: "#475569" }}
                  tickFormatter={(v) => formatInt(Number(v))}
                />
                <YAxis
                  type="category"
                  dataKey="colecao"
                  width={145}
                  tick={{ fontSize: 10, fill: "#0A1E46" }}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    `${formatInt(Number(value ?? 0))} pçs`,
                    String(name ?? ""),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="disponivel"
                  name="Disponível"
                  stackId="st"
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
                  {stockByCollection.map((row) => (
                    <Cell
                      key={row.colecao}
                      fill={
                        colecao === "ALL" || colecao === row.colecao
                          ? "#0066FF"
                          : "#BFDBFE"
                      }
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="reservado"
                  name="Reservado"
                  stackId="st"
                  fill="#0A1E46"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

        const climaTitle = "Impacto do Clima nas Vendas (Correlação INMET)";
        const rSigned = `${climaStats.r >= 0 ? "+" : ""}${formatDecimal(climaStats.r, 2)}`;
        const diffSigned = `${climaStats.diffPct >= 0 ? "+" : ""}${formatDecimal(climaStats.diffPct, 1)}%`;
        const impactText =
          climaMetric === "TEMP"
            ? `r = ${rSigned} · Meses mais quentes: ${diffSigned} vendas`
            : `r = ${rSigned} · Meses mais chuvosos: ${diffSigned} vendas`;
        const climaSubtitle = `5 lojas varejo (exclui Matriz) · ${impactText}`;
        const climaRight = (
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`hidden sm:inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                climaStats.diffPct >= 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {impactText}
            </span>
            <div className="inline-flex h-7 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setClimaView("FAIXAS")}
                className={`inline-flex items-center rounded-md px-2 text-[11px] font-semibold transition ${
                  climaView === "FAIXAS"
                    ? "bg-white text-[#0A1E46] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                Por Faixa
              </button>
              <button
                type="button"
                onClick={() => setClimaView("DISPERSAO")}
                className={`inline-flex items-center rounded-md px-2 text-[11px] font-semibold transition ${
                  climaView === "DISPERSAO"
                    ? "bg-white text-[#0A1E46] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                Dispersão
              </button>
              <button
                type="button"
                onClick={() => setClimaView("TEMPORAL")}
                className={`inline-flex items-center rounded-md px-2 text-[11px] font-semibold transition ${
                  climaView === "TEMPORAL"
                    ? "bg-white text-[#0A1E46] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                Série Temporal
              </button>
            </div>
            <div className="inline-flex h-7 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setClimaMetric("TEMP")}
                className={`inline-flex items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition ${
                  climaMetric === "TEMP"
                    ? "bg-white text-[#0066FF] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                <Thermometer className="h-3 w-3" />
                Temp. (°C)
              </button>
              <button
                type="button"
                onClick={() => setClimaMetric("CHUVA")}
                className={`inline-flex items-center gap-1 rounded-md px-2 text-[11px] font-semibold transition ${
                  climaMetric === "CHUVA"
                    ? "bg-white text-[#0066FF] shadow-xs"
                    : "text-slate-600 hover:text-[#0A1E46]"
                }`}
              >
                <CloudRain className="h-3 w-3" />
                Chuva (mm)
              </button>
            </div>
          </div>
        );
        const climaContent = (
          <div className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              {climaView === "FAIXAS" ? (
                <BarChart
                  data={faixasClimaData}
                  margin={{ top: 18, right: 16, left: 0, bottom: 2 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="faixa"
                    tick={{ fontSize: 10.5, fill: "#475569" }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#475569" }}
                    tickFormatter={(v) => formatInt(Number(v))}
                  />
                  <Tooltip
                    formatter={(value: unknown, _name: unknown, item) => {
                      const row = item?.payload as
                        | { amostras?: number }
                        | undefined;
                      return [
                        `${formatInt(Number(value ?? 0))} pçs/mês-loja (${row?.amostras ?? 0} meses-loja)`,
                        "Média de Vendas",
                      ];
                    }}
                  />
                  <Bar
                    dataKey="mediaVendas"
                    name="Média de Vendas (pçs/mês-loja)"
                    radius={[6, 6, 0, 0]}
                  >
                    {faixasClimaData.map((entry) => (
                      <Cell key={entry.faixa} fill={entry.color} />
                    ))}
                    <LabelList
                      dataKey="mediaVendas"
                      position="top"
                      formatter={(v: unknown) => formatInt(Number(v ?? 0))}
                      style={{
                        fontSize: 11,
                        fill: "#0A1E46",
                        fontWeight: 700,
                      }}
                    />
                  </Bar>
                </BarChart>
              ) : climaView === "TEMPORAL" ? (
                <ComposedChart
                  data={climateSeries}
                  margin={{ top: 6, right: 18, left: 0, bottom: 2 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: "#475569" }}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 10, fill: "#475569" }}
                    tickFormatter={(v) => formatInt(Number(v))}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 10, fill: "#D97706" }}
                    tickFormatter={(v) =>
                      `${formatDecimal(Number(v), 0)}${
                        climaMetric === "TEMP" ? "°C" : "mm"
                      }`
                    }
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => {
                      const label = String(name ?? "");
                      const num = Number(value ?? 0);
                      if (label.includes("Temperatura")) {
                        return [`${formatDecimal(num, 1)} °C`, label];
                      }
                      if (label.includes("Chuva")) {
                        return [`${formatDecimal(num, 1)} mm`, label];
                      }
                      return [`${formatInt(num)} pçs`, label];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    yAxisId="left"
                    dataKey="demanda"
                    name="Demanda Líquida (pçs)"
                    fill="#0066FF"
                    radius={[3, 3, 0, 0]}
                  />
                  {climaMetric === "TEMP" ? (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="tempMedia"
                      name="Temperatura Média (°C)"
                      stroke="#F59E0B"
                      strokeWidth={2.5}
                      dot={{ r: 2.5 }}
                    />
                  ) : (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="chuvaMm"
                      name="Chuva Total Média (mm)"
                      stroke="#0EA5E9"
                      strokeWidth={2.5}
                      dot={{ r: 2.5 }}
                    />
                  )}
                </ComposedChart>
              ) : (
                <ScatterChart
                  margin={{ top: 10, right: 20, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    dataKey="xVal"
                    name={climaMetric === "TEMP" ? "Temperatura Média" : "Chuva"}
                    domain={["auto", "auto"]}
                    tick={{ fontSize: 10, fill: "#475569" }}
                    tickFormatter={(v) =>
                      `${formatDecimal(Number(v), 0)}${
                        climaMetric === "TEMP" ? "°C" : "mm"
                      }`
                    }
                  />
                  <YAxis
                    type="number"
                    dataKey="demanda"
                    name="Demanda Líquida"
                    tick={{ fontSize: 10, fill: "#475569" }}
                    tickFormatter={(v) => formatInt(Number(v))}
                  />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) {
                        return null;
                      }
                      const pt = payload[0]?.payload as
                        | { label?: string; xVal?: number; demanda?: number }
                        | undefined;
                      if (!pt) return null;
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs shadow-sm">
                          <p className="font-bold text-[#0A1E46]">{pt.label}</p>
                          <p className="text-slate-600">
                            {climaMetric === "TEMP" ? "Temp. Média" : "Chuva"}:{" "}
                            <span className="font-semibold text-slate-900">
                              {formatDecimal(pt.xVal ?? 0, 1)}{" "}
                              {climaMetric === "TEMP" ? "°C" : "mm"}
                            </span>
                          </p>
                          <p className="text-slate-600">
                            Demanda Líquida:{" "}
                            <span className="font-semibold text-[#0066FF]">
                              {formatInt(pt.demanda ?? 0)} pçs
                            </span>
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Scatter
                    name={
                      climaMetric === "TEMP"
                        ? "Mês (Temp. °C × Demanda)"
                        : "Mês (Chuva mm × Demanda)"
                    }
                    data={scatterData}
                    fill={climaMetric === "TEMP" ? "#F59E0B" : "#0EA5E9"}
                  />
                  {climaStats.trendLineData.length === 2 && (
                    <Scatter
                      name="Tendência Linear"
                      data={climaStats.trendLineData}
                      fill="#0A1E46"
                      line={{
                        stroke: "#0A1E46",
                        strokeWidth: 2,
                        strokeDasharray: "6 4",
                      }}
                      shape={() => <g />}
                      legendType="line"
                      isAnimationActive={false}
                    />
                  )}
                </ScatterChart>
              )}
            </ResponsiveContainer>
          </div>
        );

        return (
          <ChartFocusContainer
            expandedId={expandedChart}
            onSelect={setExpandedChart}
            items={[
              {
                id: "mapa",
                title: mapaTitle,
                subtitle: mapaSubtitle,
                content: mapaContent,
              },
              {
                id: "estoque_colecoes",
                title: estoqueColTitle,
                subtitle: estoqueColSubtitle,
                content: estoqueColContent,
              },
              {
                id: "clima",
                title: climaTitle,
                subtitle: climaSubtitle,
                rightSlot: climaRight,
                content: climaContent,
              },
            ]}
          >
            <div className="flex-1 min-h-0 grid grid-rows-2 gap-3">
              {/* Linha 1: Mapa IBGE + Estoque por Coleção */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 min-h-0 h-full">
                <ChartCard
                  title={mapaTitle}
                  subtitle={mapaSubtitle}
                  onToggleExpand={() => setExpandedChart("mapa")}
                  className="lg:col-span-6 h-full"
                >
                  {mapaContent}
                </ChartCard>

                <ChartCard
                  title={estoqueColTitle}
                  subtitle={estoqueColSubtitle}
                  onToggleExpand={() => setExpandedChart("estoque_colecoes")}
                  className="lg:col-span-6 h-full"
                >
                  {estoqueColContent}
                </ChartCard>
              </div>

              {/* Linha 2: Correlação Sazonal Demanda x Clima */}
              <ChartCard
                title={climaTitle}
                subtitle={climaSubtitle}
                rightSlot={climaRight}
                onToggleExpand={() => setExpandedChart("clima")}
                className="h-full"
              >
                {climaContent}
              </ChartCard>
            </div>
          </ChartFocusContainer>
        );
      })()}
    </div>
  );
}
