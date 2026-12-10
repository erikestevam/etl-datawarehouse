"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BrainCircuit,
  Clock3,
  CloudSun,
  Database,
  Factory,
  Layers,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Table2,
} from "lucide-react";
import { type BiDashboardData, loadAllBiData } from "@/lib/supabase";
import { CadastrosPanel } from "./CadastrosPanel";
import { CoberturaConsignadoPanel } from "./CoberturaConsignadoPanel";
import { EstoqueClimaPanel } from "./EstoqueClimaPanel";
import { MixGradePanel } from "./MixGradePanel";
import { PrevisaoPanel } from "./PrevisaoPanel";
import { ProducaoPanel } from "./ProducaoPanel";
import { QualidadePanel } from "./QualidadePanel";
import { TabelasPanel } from "./TabelasPanel";
import { VendasPanel } from "./VendasPanel";

type TabId =
  | "vendas"
  | "mix"
  | "previsao"
  | "cobertura"
  | "producao"
  | "estoque"
  | "cadastros"
  | "qualidade"
  | "tabelas";

const CHART_TABS: Array<{
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "vendas", label: "Vendas", icon: ShoppingBag },
  { id: "mix", label: "Mix & Grade", icon: Layers },
  { id: "previsao", label: "Previsão IA", icon: BrainCircuit },
  { id: "cobertura", label: "Cobertura & Consignado", icon: Clock3 },
  { id: "producao", label: "Produção", icon: Factory },
  { id: "estoque", label: "Estoque & Clima", icon: CloudSun },
  { id: "cadastros", label: "Cadastros", icon: PackageSearch },
  { id: "qualidade", label: "Qualidade ETL", icon: ShieldCheck },
];

export function DashboardShell() {
  const [activeTab, setActiveTab] = useState<TabId>("vendas");
  const [data, setData] = useState<BiDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const result = await loadAllBiData();
      setData(result);
      setLastUpdated(
        new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao carregar dados do Supabase."
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadAllBiData()
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
        setLastUpdated(
          new Date().toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Falha ao carregar dados do Supabase."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F4F7FB]">
      {/* Barra lateral esquerda fixa estilo Power BI */}
      <aside className="w-60 shrink-0 bg-[#0A1E46] text-white flex flex-col justify-between border-r border-slate-800">
        <div className="min-h-0 flex-1 flex flex-col">
          <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-white/10 shrink-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0066FF] text-white shadow-xs">
              <Database className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs font-bold tracking-tight text-white truncate">
                BI Data Warehouse
              </h1>
              <p className="text-[10px] text-slate-300 truncate">
                Etapa 3 · Star Schema & ML
              </p>
            </div>
          </div>

          <nav
            aria-label="Páginas do painel"
            className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-0.5"
          >
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Painéis Visuais
            </p>
            {CHART_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition text-left ${
                    isActive
                      ? "bg-[#0066FF] text-white shadow-xs"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}

            <div className="my-2 border-t border-white/10" />

            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Detalhamento
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("tabelas")}
              className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition text-left ${
                activeTab === "tabelas"
                  ? "bg-[#0066FF] text-white shadow-xs"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Table2 className="h-4 w-4 shrink-0" />
              <span className="truncate">Tabelas</span>
            </button>
          </nav>
        </div>

        <div className="p-3 border-t border-white/10 space-y-2">
          <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="truncate">
              Supabase ao Vivo{lastUpdated ? ` · ${lastUpdated}` : ""}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing || loading}
            className="w-full inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Atualizar Dados
          </button>
          <p className="text-[10px] text-slate-400 text-center">
            UFES · Firebird + IBGE + INMET
          </p>
        </div>
      </aside>

      {/* Canvas principal ocupando 100% da tela restante sem rolagem global */}
      <main className="flex-1 min-w-0 h-screen flex flex-col overflow-hidden p-3 lg:p-4">
        <div className="flex-1 min-h-0 flex flex-col">
          {loading && !data ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
              <RefreshCw className="h-8 w-8 animate-spin text-[#0066FF]" />
              <p className="text-sm font-semibold text-[#0A1E46]">
                Consultando tabelas analíticas no Supabase PostgreSQL...
              </p>
              <p className="text-xs text-slate-500">
                Carregando cadastros, produção, transferências, estoque/clima e
                qualidade ETL.
              </p>
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
              <h2 className="text-sm font-bold">
                Não foi possível conectar ao Supabase
              </h2>
              <p className="mt-1 text-xs">{error}</p>
              <button
                type="button"
                onClick={() => void handleRefresh()}
                className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Tentar novamente
              </button>
            </div>
          ) : data ? (
            <>
              {activeTab === "vendas" && (
                <VendasPanel rows={data.movimentosMensal} />
              )}
              {activeTab === "mix" && (
                <MixGradePanel
                  vendasMix={data.vendasMix}
                  vendasGrade={data.vendasGrade}
                  filiais={data.filiais}
                />
              )}
              {activeTab === "previsao" && (
                <PrevisaoPanel
                  previsaoMensal={data.previsaoMensal}
                  previsaoMetricas={data.previsaoMetricas}
                  previsaoShap={data.previsaoShap}
                />
              )}
              {activeTab === "cobertura" && (
                <CoberturaConsignadoPanel
                  filiais={data.filiais}
                  estoque={data.estoqueGeografia}
                  movimentos={data.movimentosMensal}
                  clima={data.demandaClima}
                  vendasMix={data.vendasMix}
                />
              )}
              {activeTab === "producao" && (
                <ProducaoPanel rows={data.producaoMensal} />
              )}
              {activeTab === "estoque" && (
                <EstoqueClimaPanel
                  filiais={data.filiais}
                  estoque={data.estoqueGeografia}
                  clima={data.demandaClima}
                />
              )}
              {activeTab === "cadastros" && (
                <CadastrosPanel resumo={data.cadastrosResumo} />
              )}
              {activeTab === "qualidade" && (
                <QualidadePanel rows={data.qualidadeCarga} />
              )}
              {activeTab === "tabelas" && (
                <TabelasPanel
                  incompletos={data.cadastrosIncompletos}
                  movimentos={data.movimentosMensal}
                  qualidade={data.qualidadeCarga}
                />
              )}
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
