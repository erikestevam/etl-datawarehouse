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
    <div className="space-y-5">
      {/* Filtro de fonte */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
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
          title="Violações de Chave (FK)"
          value={formatInt(kpis.fkViolations)}
          subtitle="Integridade referencial garantida na carga"
          accent="emerald"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <KpiCard
          title="Itens Sem SKU Válido"
          value={formatInt(kpis.semSku)}
          subtitle="Registros órfãos bloqueados pelo pipeline"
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
          title="Registros Cancelados / Filtrados"
          value={formatInt(kpis.canceladosExcluidos)}
          subtitle={`${formatInt(
            kpis.totalRegras
          )} regras auditadas em fato_qualidade_carga`}
          accent="amber"
          icon={<Filter className="h-4 w-4" />}
        />
      </div>

      {/* Gráfico por regra */}
      <ChartCard
        title="Ocorrências Registradas por Regra de Saneamento ETL"
        subtitle="Evidência auditada da camada fato_qualidade_carga (regras de validação e descarte)"
      >
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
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
                width={210}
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
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      {/* Tabela completa de auditoria */}
      <ChartCard
        title="Log Completo de Auditoria de Qualidade"
        subtitle="Rastreabilidade de carga por arquivo de origem e regra aplicada"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2.5">Carga</th>
                <th className="px-3 py-2.5">Fonte / Origem</th>
                <th className="px-3 py-2.5">Regra de Qualidade</th>
                <th className="px-3 py-2.5 text-right">Registros</th>
                <th className="px-3 py-2.5">Detalhe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr
                  key={row.qualidade_fato_sk}
                  className="hover:bg-[#EAF3FF]/45 transition-colors"
                >
                  <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                    #{row.carga_sk}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className="font-semibold text-[#0A1E46]">
                      {row.fonte ?? "ETL"}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      {row.arquivo_origem ?? "—"}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold text-[#0066FF] whitespace-nowrap">
                    {row.regra}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-[#0A1E46]">
                    {formatInt(row.quantidade_registros)}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {row.detalhe ?? "—"}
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
