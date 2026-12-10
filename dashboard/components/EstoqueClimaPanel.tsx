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
  Legend,
  Line,
  ResponsiveContainer,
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
import { ChartCard, FilterSelect, KpiCard } from "./KpiCard";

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
    // Limites geográficos abrangendo ES, SP e SC (-51 a -39 lon, -30 a -19 lat)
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
        8 + Math.sqrt(Math.max(0, item.saldoDisponivel) / maxSaldo) * 18;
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
      .slice(0, 10);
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

  const resetFilters = () => {
    setUf("ALL");
    setFilial("ALL");
    setLocalNome("ALL");
    setColecao("ALL");
    setAno("ALL");
  };

  return (
    <div className="space-y-5">
      {/* Filtros */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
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
            label="Ano (Série Clima)"
            value={ano}
            onChange={setAno}
            options={anoOptions}
            allLabel="Todos (2024–2026)"
          />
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
          title="Saldo Disponível (Snapshot)"
          value={`${formatInt(stockKpis.disponivel)} pçs`}
          subtitle={`Posição de estoque em ${stockKpis.dataRef}`}
          accent="blue"
          icon={<Warehouse className="h-4 w-4" />}
        />
        <KpiCard
          title="Saldo Reservado & SKUs"
          value={`${formatInt(stockKpis.reservado)} pçs`}
          subtitle={`${formatInt(stockKpis.skusSaldo)} SKUs com saldo positivo`}
          accent="navy"
          icon={<Boxes className="h-4 w-4" />}
        />
        <KpiCard
          title="Demanda Líquida (Série Clima)"
          value={`${formatInt(climaKpis.demandaTotal)} pçs`}
          subtitle="Vendas brutas menos devoluções no recorte"
          accent="emerald"
          icon={<Compass className="h-4 w-4" />}
        />
        <KpiCard
          title="Clima Médio INMET"
          value={`${formatDecimal(climaKpis.tempMedia, 1)} °C`}
          subtitle={`Precipitação média: ${formatDecimal(
            climaKpis.chuvaMedia,
            1
          )} mm/mês`}
          accent="amber"
          icon={<Thermometer className="h-4 w-4" />}
        />
      </div>

      {/* Geografia IBGE + Estoque por Coleção */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ChartCard
          title="Mapa Geográfico das Filiais (IBGE + Estação INMET)"
          subtitle="Clique em uma unidade para cruzar Estoque e Demanda × Clima"
          className="lg:col-span-6"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Mapa SVG com coordenadas reais */}
            <div className="md:col-span-6 rounded-xl border border-slate-200 bg-gradient-to-br from-[#EAF3FF] to-[#F8FAFC] p-3">
              <svg
                viewBox="0 0 320 260"
                className="h-60 w-full select-none"
                role="img"
                aria-label="Mapa de coordenadas IBGE das filiais"
              >
                {/* Grade geográfica */}
                {[50, 100, 150, 200].map((y) => (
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
                    y1={14}
                    x2={x}
                    y2={244}
                    stroke="#CBD5E1"
                    strokeDasharray="3 3"
                    strokeWidth={0.8}
                  />
                ))}
                <text x={20} y={24} fontSize={9} fill="#64748B">
                  Coordenadas IBGE (Lat/Lon)
                </text>
                {geoBranches.map((b) => {
                  const cx = (b.xPct / 100) * 320;
                  const cy = (b.yPct / 100) * 260;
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
                        fontSize={9.5}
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

            {/* Cards clicáveis das 6 filiais */}
            <div className="md:col-span-6 space-y-2 max-h-64 overflow-y-auto pr-1">
              {geoBranches.map((b) => {
                const isSelected = filial === b.nome;
                return (
                  <button
                    key={b.filial_codigo}
                    type="button"
                    onClick={() =>
                      setFilial((prev) => (prev === b.nome ? "ALL" : b.nome))
                    }
                    className={`w-full rounded-lg border p-2.5 text-left transition ${
                      isSelected
                        ? "border-[#0066FF] bg-[#EAF3FF]/80 ring-1 ring-[#0066FF]"
                        : "border-slate-200 bg-white hover:border-[#0066FF]/50 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A1E46] truncate">
                        <MapPin className="h-3.5 w-3.5 text-[#0066FF] shrink-0" />
                        {b.filial_codigo} · {b.municipio}/{b.uf}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-[#0066FF] shrink-0">
                        {formatInt(b.saldoDisponivel)} pçs
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate">
                        INMET: {b.estacao_inmet ?? "—"} (
                        {formatDecimal(Number(b.distancia_estacao_km ?? 0), 1)}{" "}
                        km)
                      </span>
                      <span className="shrink-0">
                        Demanda: {formatInt(b.demandaLiquida)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </ChartCard>

        <ChartCard
          title="Top 10 Coleções em Estoque (Disponível vs. Reservado)"
          subtitle="Clique em uma coleção para filtrar os KPIs de estoque"
          className="lg:col-span-6"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stockByCollection}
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
                    `${formatInt(Number(value ?? 0))} pçs`,
                    String(name ?? ""),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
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
        </ChartCard>
      </div>

      {/* Correlação Demanda Líquida x Clima INMET */}
      <ChartCard
        title="Correlação Sazonal: Demanda Líquida × Variáveis Climáticas (INMET)"
        subtitle="Cruza vendas líquidas das lojas (ES, SP, SC) com temperatura média ou precipitação da estação INMET mais próxima"
        rightSlot={
          <div className="inline-flex h-8 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setClimaMetric("TEMP")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition ${
                climaMetric === "TEMP"
                  ? "bg-white text-[#0066FF] shadow-xs"
                  : "text-slate-600 hover:text-[#0A1E46]"
              }`}
            >
              <Thermometer className="h-3.5 w-3.5" />
              Temperatura (°C)
            </button>
            <button
              type="button"
              onClick={() => setClimaMetric("CHUVA")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition ${
                climaMetric === "CHUVA"
                  ? "bg-white text-[#0066FF] shadow-xs"
                  : "text-slate-600 hover:text-[#0A1E46]"
              }`}
            >
              <CloudRain className="h-3.5 w-3.5" />
              Chuva (mm)
            </button>
          </div>
        }
      >
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={climateSeries}
              margin={{ top: 10, right: 20, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#475569" }}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: "#475569" }}
                tickFormatter={(v) => formatInt(Number(v))}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11, fill: "#D97706" }}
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
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                yAxisId="left"
                dataKey="demanda"
                name="Demanda Líquida (pçs)"
                fill="#0066FF"
                radius={[4, 4, 0, 0]}
              />
              {climaMetric === "TEMP" ? (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="tempMedia"
                  name="Temperatura Média (°C)"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              ) : (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="chuvaMm"
                  name="Chuva Total Média (mm)"
                  stroke="#0EA5E9"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
}
