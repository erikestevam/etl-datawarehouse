"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  CloudSun,
  Database,
  Factory,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { type BiDashboardData, loadAllBiData } from "@/lib/supabase";
import { CadastrosPanel } from "./CadastrosPanel";
import { EstoqueClimaPanel } from "./EstoqueClimaPanel";
import { ProducaoPanel } from "./ProducaoPanel";
import { QualidadePanel } from "./QualidadePanel";
import { TransferenciasPanel } from "./TransferenciasPanel";

type TabId = "cadastros" | "producao" | "transferencias" | "estoque" | "qualidade";

const TABS: Array<{
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "cadastros",
    label: "1. Cadastros & Saneamento",
    shortLabel: "Cadastros",
    icon: PackageSearch,
  },
  {
    id: "producao",
    label: "2. Produção Industrial",
    shortLabel: "Produção",
    icon: Factory,
  },
  {
    id: "transferencias",
    label: "3. Transferências & Fluxo",
    shortLabel: "Transferências",
    icon: ArrowLeftRight,
  },
  {
    id: "estoque",
    label: "4. Estoque, Geografia & Clima",
    shortLabel: "Estoque & Clima",
    icon: CloudSun,
  },
  {
    id: "qualidade",
    label: "5. Qualidade & Auditoria ETL",
    shortLabel: "Qualidade ETL",
    icon: ShieldCheck,
  },
];

export function DashboardShell() {
  const [activeTab, setActiveTab] = useState<TabId>("cadastros");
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
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      {/* Cabeçalho corporativo fixo */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-2xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0066FF] text-white shadow-sm">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-bold tracking-tight text-[#0A1E46] sm:text-lg">
                    Arquitetura de BI · Painel Analítico Interativo
                  </h1>
                  <span className="hidden sm:inline-flex items-center rounded-full bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0066FF]">
                    Etapa 3 · DW Star Schema
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  ERP Firebird + IBGE (Geografia) + INMET (Clima) · Dados
                  corporativos consultados ao vivo via Supabase PostgreSQL
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Supabase ao Vivo
                {lastUpdated && (
                  <span className="text-emerald-600/80 font-mono">
                    · {lastUpdated}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing || loading}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0A1E46] transition hover:border-[#0066FF] hover:text-[#0066FF] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                Atualizar
              </button>
            </div>
          </div>

          {/* Barra de abas dos 5 painéis */}
          <nav
            aria-label="Painéis de BI"
            className="flex gap-1 overflow-x-auto pb-2 pt-0.5"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "bg-[#0066FF] text-white shadow-sm"
                      : "text-slate-600 hover:bg-[#EAF3FF]/70 hover:text-[#0A1E46]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden md:inline">{tab.label}</span>
                  <span className="md:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {loading && !data ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <RefreshCw className="h-8 w-8 animate-spin text-[#0066FF]" />
            <p className="text-sm font-semibold text-[#0A1E46]">
              Consultando tabelas analíticas no Supabase PostgreSQL...
            </p>
            <p className="text-xs text-slate-500">
              Carregando séries de cadastros, produção, transferências, estoque,
              geografia IBGE, clima INMET e qualidade ETL.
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
            {activeTab === "cadastros" && (
              <CadastrosPanel
                resumo={data.cadastrosResumo}
                incompletos={data.cadastrosIncompletos}
              />
            )}
            {activeTab === "producao" && (
              <ProducaoPanel rows={data.producaoMensal} />
            )}
            {activeTab === "transferencias" && (
              <TransferenciasPanel rows={data.movimentosMensal} />
            )}
            {activeTab === "estoque" && (
              <EstoqueClimaPanel
                filiais={data.filiais}
                estoque={data.estoqueGeografia}
                clima={data.demandaClima}
              />
            )}
            {activeTab === "qualidade" && (
              <QualidadePanel rows={data.qualidadeCarga} />
            )}
          </>
        ) : null}
      </main>

      {/* Rodapé */}
      <footer className="border-t border-slate-200/80 bg-white py-3.5 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <span>
            UFES · Trabalho 01 — Arquitetura de BI · Dados exclusivamente
            operacionais (sem valores financeiros ou dados pessoais).
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            Next.js + Recharts + Supabase (RLS ativo, somente leitura pública)
          </span>
        </div>
      </footer>
    </div>
  );
}
