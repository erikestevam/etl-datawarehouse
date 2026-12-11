"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Database,
  Filter,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type BiQualidadeCarga, formatInt } from "@/lib/supabase";
import { ChartCard, FilterSelect, KpiCard } from "./KpiCard";

interface QualidadePanelProps {
  rows: BiQualidadeCarga[];
}

export function QualidadePanel({ rows }: QualidadePanelProps) {
  const [fonte, setFonte] = useState("ALL");

  const fonteOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) if (r.fonte) set.add(r.fonte);
    return Array.from(set)
      .sort()
      .map((f) => ({ label: f, value: f }));
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (fonte !== "ALL" && r.fonte !== fonte) return false;
      return true;
    });
  }, [rows, fonte]);

  const kpis = useMemo(() => {
    let fkViolations = 0;
    let semSku = 0;
    let datasInvalidas = 0;
    let canceladosExcluidos = 0;

    for (const r of filtered) {
      const regraLower = r.regra.toLowerCase();
      if (regraLower.includes("fk") || regraLower.includes("integridade")) {
        fkViolations += r.quantidade_registros;
      }
      if (regraLower.includes("sem_sku") || regraLower.includes("sku")) {
        semSku += r.quantidade_registros;
      }
      if (regraLower.includes("data")) {
        datasInvalidas += r.quantidade_registros;
      }
      if (
        regraLower.includes("cancel") ||
        regraLower.includes("exclu") ||
        regraLower.includes("descart")
      ) {
        canceladosExcluidos += r.quantidade_registros;
      }
    }

    return {
      fkViolations,
      semSku,
      datasInvalidas,
      canceladosExcluidos,
      totalRegras: filtered.length,
    };
  }, [filtered]);

  const chartData = useMemo(() => {
    return filtered.map((r) => ({
      regra: r.regra,
      quantidade: r.quantidade_registros,
    }));
  }, [filtered]);

  return (
    <div className="h-full flex flex-col gap-3 min-h-0">
      {/* Filtro compacto */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 shadow-xs shrink-0">
        <div className="flex flex-wrap items-end gap-2.5">
          <FilterSelect
            label="Fonte ETL"
            value={fonte}
            onChange={setFonte}
            options={fonteOptions}
            allLabel="Todas as fontes (Firebird, IBGE, INMET)"
          />
          <button
            type="button"
            onClick={() => setFonte("ALL")}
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
          title="Violações de Chave (FK)"
          value={formatInt(kpis.fkViolations)}
          subtitle="Integridade referencial na carga"
          accent="emerald"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <KpiCard
          title="Itens Sem SKU Válido"
          value={formatInt(kpis.semSku)}
          subtitle="Registros órfãos bloqueados"
          accent="emerald"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          title="Datas Inválidas"
          value={formatInt(kpis.datasInvalidas)}
          subtitle="Normalização temporal verificada"
          accent="blue"
          icon={<Database className="h-4 w-4" />}
        />
        <KpiCard
          title="Cancelados / Filtrados"
          value={formatInt(kpis.canceladosExcluidos)}
          subtitle={`${formatInt(kpis.totalRegras)} regras (ver aba Tabelas)`}
          accent="amber"
          icon={<Filter className="h-4 w-4" />}
        />
      </div>

      {/* Gráfico ocupando toda a área restante */}
      <ChartCard
        title="Ocorrências Registradas por Regra de Saneamento ETL"
        subtitle="Evidência auditada da tabela fato_qualidade_carga (consulte o log detalhado na aba Tabelas)"
        className="flex-1 min-h-0"
      >
        <div className="h-full w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 8, right: 56, left: 16, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: "#475569" }}
                tickFormatter={(v) => formatInt(Number(v))}
              />
              <YAxis
                type="category"
                dataKey="regra"
                width={215}
                tick={{ fontSize: 11, fill: "#0A1E46" }}
              />
              <Tooltip
                formatter={(value: unknown) => [
                  formatInt(Number(value ?? 0)),
                  "Registros",
                ]}
              />
              <Bar
                dataKey="quantidade"
                name="Registros"
                fill="#0066FF"
                radius={[0, 4, 4, 0]}
              >
                <LabelList
                  dataKey="quantidade"
                  position="right"
                  formatter={(v: unknown) => formatInt(Number(v ?? 0))}
                  style={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
}
