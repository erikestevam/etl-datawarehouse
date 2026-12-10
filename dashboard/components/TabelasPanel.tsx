"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import {
  type BiCadastroIncompleto,
  type BiMovimentoMensal,
  type BiQualidadeCarga,
  formatInt,
} from "@/lib/supabase";
import { FilterSelect } from "./KpiCard";

interface TabelasPanelProps {
  incompletos: BiCadastroIncompleto[];
  movimentos: BiMovimentoMensal[];
  qualidade: BiQualidadeCarga[];
}

type TableSubTab = "INCOMPLETOS" | "MOVIMENTOS" | "QUALIDADE";

const PAGE_SIZE = 25;

export function TabelasPanel({
  incompletos,
  movimentos,
  qualidade,
}: TabelasPanelProps) {
  const [subTab, setSubTab] = useState<TableSubTab>("INCOMPLETOS");

  // Filtros de SKUs Incompletos
  const [colecao, setColecao] = useState("ALL");
  const [grupo, setGrupo] = useState("ALL");
  const [situacao, setSituacao] = useState("ALL");
  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(1);

  // Filtros de Matriz de Movimentações
  const [anoMov, setAnoMov] = useState("ALL");
  const [ufMov, setUfMov] = useState("ALL");
  const [filialMov, setFilialMov] = useState("ALL");

  // Filtro de Auditoria ETL
  const [fonteQual, setFonteQual] = useState("ALL");

  const colecaoOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of incompletos) set.add(r.colecao_nome ?? "Sem Coleção");
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((v) => ({ label: v, value: v }));
  }, [incompletos]);

  const grupoOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of incompletos) set.add(r.grupo_nome ?? "Sem Grupo");
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((v) => ({ label: v, value: v }));
  }, [incompletos]);

  const filteredIncompletos = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return incompletos.filter((item) => {
      const col = item.colecao_nome ?? "Sem Coleção";
      const grp = item.grupo_nome ?? "Sem Grupo";
      if (colecao !== "ALL" && col !== colecao) return false;
      if (grupo !== "ALL" && grp !== grupo) return false;
      if (situacao !== "ALL" && item.situacao !== situacao) return false;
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
  }, [incompletos, colecao, grupo, situacao, busca]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredIncompletos.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredIncompletos.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Opções e agregação da Matriz de Movimentações
  const anosMovOptions = useMemo(() => {
    const set = new Set<number>();
    for (const r of movimentos) set.add(r.ano);
    return Array.from(set)
      .sort((a, b) => a - b)
      .map((y) => ({ label: String(y), value: String(y) }));
  }, [movimentos]);

  const ufMovOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of movimentos) if (r.uf) set.add(r.uf);
    return Array.from(set)
      .sort()
      .map((u) => ({ label: u, value: u }));
  }, [movimentos]);

  const filialMovOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of movimentos) {
      if (ufMov !== "ALL" && r.uf !== ufMov) continue;
      map.set(r.filial_nome, r.filial_codigo);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([nome, cod]) => ({ label: `${cod} · ${nome}`, value: nome }));
  }, [movimentos, ufMov]);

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
    for (const r of movimentos) {
      if (anoMov !== "ALL" && String(r.ano) !== anoMov) continue;
      if (ufMov !== "ALL" && r.uf !== ufMov) continue;
      if (filialMov !== "ALL" && r.filial_nome !== filialMov) continue;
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
  }, [movimentos, anoMov, ufMov, filialMov]);

  // Opções e linhas de Auditoria ETL
  const fonteOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of qualidade) if (r.fonte) set.add(r.fonte);
    return Array.from(set)
      .sort()
      .map((f) => ({ label: f, value: f }));
  }, [qualidade]);

  const filteredQualidade = useMemo(() => {
    return qualidade.filter(
      (r) => fonteQual === "ALL" || r.fonte === fonteQual
    );
  }, [qualidade, fonteQual]);

  return (
    <div className="h-full flex flex-col gap-3 min-h-0">
      {/* Cabeçalho com seletor das 3 tabelas */}
      <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 shadow-xs shrink-0 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => setSubTab("INCOMPLETOS")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              subTab === "INCOMPLETOS"
                ? "bg-[#0066FF] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0A1E46]"
            }`}
          >
            SKUs Incompletos ({formatInt(incompletos.length)})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("MOVIMENTOS")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              subTab === "MOVIMENTOS"
                ? "bg-[#0066FF] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0A1E46]"
            }`}
          >
            Matriz de Movimentações
          </button>
          <button
            type="button"
            onClick={() => setSubTab("QUALIDADE")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              subTab === "QUALIDADE"
                ? "bg-[#0066FF] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0A1E46]"
            }`}
          >
            Auditoria ETL ({formatInt(qualidade.length)})
          </button>
        </div>

        <span className="text-[11px] text-slate-500">
          Visão tabular detalhada para auditoria e conferência operacional
        </span>
      </div>

      {/* Filtros contextuais da tabela ativa */}
      {subTab === "INCOMPLETOS" && (
        <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 shadow-xs shrink-0">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-0.5 min-w-[200px] flex-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Busca Textual
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => {
                    setBusca(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Código, produto, grupo ou atributo..."
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-2.5 text-xs text-[#0A1E46] outline-none transition focus:border-[#0066FF] focus:bg-white focus:ring-2 focus:ring-[#0066FF]/15"
                />
              </div>
            </label>
            <FilterSelect
              label="Coleção"
              value={colecao}
              onChange={(v) => {
                setColecao(v);
                setPage(1);
              }}
              options={colecaoOptions}
              allLabel="Todas"
            />
            <FilterSelect
              label="Grupo"
              value={grupo}
              onChange={(v) => {
                setGrupo(v);
                setPage(1);
              }}
              options={grupoOptions}
              allLabel="Todos"
            />
            <FilterSelect
              label="Situação"
              value={situacao}
              onChange={(v) => {
                setSituacao(v);
                setPage(1);
              }}
              options={[
                { label: "Ativo (A)", value: "A" },
                { label: "Inativo (I)", value: "I" },
              ]}
              allLabel="Todas"
            />
            <button
              type="button"
              onClick={() => {
                setColecao("ALL");
                setGrupo("ALL");
                setSituacao("ALL");
                setBusca("");
                setPage(1);
              }}
              className="h-8 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0066FF]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpar
            </button>
          </div>
        </div>
      )}

      {subTab === "MOVIMENTOS" && (
        <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 shadow-xs shrink-0">
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect
              label="Ano"
              value={anoMov}
              onChange={setAnoMov}
              options={anosMovOptions}
              allLabel="Todos (2024–2026)"
            />
            <FilterSelect
              label="UF"
              value={ufMov}
              onChange={(v) => {
                setUfMov(v);
                setFilialMov("ALL");
              }}
              options={ufMovOptions}
              allLabel="Todas as UFs"
            />
            <FilterSelect
              label="Filial"
              value={filialMov}
              onChange={setFilialMov}
              options={filialMovOptions}
              allLabel="Todas as filiais"
            />
            <button
              type="button"
              onClick={() => {
                setAnoMov("ALL");
                setUfMov("ALL");
                setFilialMov("ALL");
              }}
              className="h-8 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0066FF]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpar
            </button>
          </div>
        </div>
      )}

      {subTab === "QUALIDADE" && (
        <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 shadow-xs shrink-0">
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect
              label="Fonte ETL"
              value={fonteQual}
              onChange={setFonteQual}
              options={fonteOptions}
              allLabel="Todas as fontes (Firebird, IBGE, INMET)"
            />
            <button
              type="button"
              onClick={() => setFonteQual("ALL")}
              className="h-8 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0066FF]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpar
            </button>
          </div>
        </div>
      )}

      {/* Área da tabela com rolagem interna sem estourar a tela */}
      <section className="flex-1 min-h-0 rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-xs flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto">
          {subTab === "INCOMPLETOS" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2">SKU / Cód.</th>
                  <th className="px-3 py-2">Produto</th>
                  <th className="px-3 py-2">Grupo</th>
                  <th className="px-3 py-2">Cor / Tam.</th>
                  <th className="px-3 py-2">Situação</th>
                  <th className="px-3 py-2">Atributo Ausente</th>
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
                      <td className="px-3 py-1.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        #{item.produto_codigo} · SK {item.produto_sk}
                      </td>
                      <td className="px-3 py-1.5 font-medium text-[#0A1E46]">
                        {item.produto_nome ?? "Sem descrição"}
                      </td>
                      <td className="px-3 py-1.5 text-slate-600 whitespace-nowrap">
                        {item.grupo_nome ?? "—"}
                      </td>
                      <td className="px-3 py-1.5 text-slate-600 whitespace-nowrap">
                        {item.cor_nome ?? "—"} · {item.tamanho_nome ?? "—"}
                      </td>
                      <td className="px-3 py-1.5 whitespace-nowrap">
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
                      <td className="px-3 py-1.5 whitespace-nowrap">
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200/60">
                          {item.atributos_ausentes}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {subTab === "MOVIMENTOS" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2.5">Classificação Semântica</th>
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
          )}

          {subTab === "QUALIDADE" && (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2.5">Carga</th>
                  <th className="px-3 py-2.5">Fonte / Origem</th>
                  <th className="px-3 py-2.5">Regra de Qualidade</th>
                  <th className="px-3 py-2.5 text-right">Registros</th>
                  <th className="px-3 py-2.5">Detalhe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQualidade.map((row) => (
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
          )}
        </div>

        {subTab === "INCOMPLETOS" && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-xs text-slate-500 shrink-0">
            <span>
              Página <strong className="text-[#0A1E46]">{currentPage}</strong>{" "}
              de <strong className="text-[#0A1E46]">{totalPages}</strong> (
              {formatInt(filteredIncompletos.length)} itens)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 font-medium text-[#0A1E46] disabled:opacity-40 hover:bg-slate-50"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 font-medium text-[#0A1E46] disabled:opacity-40 hover:bg-slate-50"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
