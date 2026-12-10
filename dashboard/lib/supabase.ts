import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface BiFilial {
  filial_sk: number;
  empresa_codigo: number;
  filial_codigo: number;
  nome: string;
  tipo: string;
  situacao: string;
  municipio: string | null;
  uf: string | null;
  codigo_ibge: string | null;
  latitude: number | null;
  longitude: number | null;
  estacao_inmet: string | null;
  estacao_inmet_nome: string | null;
  distancia_estacao_km: number | null;
}

export interface BiCadastrosResumo {
  id: number;
  colecao_nome: string | null;
  grupo_nome: string | null;
  situacao: string;
  cadastro_completo: boolean;
  atributos_ausentes: string | null;
  total_skus: number;
  produtos_distintos: number;
}

export interface BiCadastroIncompleto {
  produto_sk: number;
  produto_codigo: number;
  tamanho_posicao: number | null;
  produto_nome: string | null;
  modelo_nome: string | null;
  colecao_nome: string | null;
  grupo_nome: string | null;
  cor_nome: string | null;
  grade_nome: string | null;
  tamanho_nome: string | null;
  situacao: string | null;
  atributos_ausentes: string;
}

export interface BiProducaoMensal {
  id: number;
  ano: number;
  mes: number;
  ano_mes: string;
  filial_nome: string;
  colecao_nome: string | null;
  grupo_nome: string | null;
  total_ordens: number;
  produtos_distintos: number;
  quantidade_produzida: number;
}

export interface BiMovimentoMensal {
  id: number;
  ano: number;
  mes: number;
  ano_mes: string;
  filial_codigo: number;
  filial_nome: string;
  uf: string | null;
  classificacao: string;
  sinal_estoque: number;
  colecao_nome: string | null;
  total_movimentos: number;
  documentos_distintos: number;
  quantidade_entrada: number;
  quantidade_saida: number;
  quantidade_assinada: number;
}

export interface BiEstoqueGeografia {
  id: number;
  data_referencia: string;
  filial_codigo: number;
  filial_nome: string;
  filial_tipo: string | null;
  municipio: string | null;
  uf: string | null;
  latitude: number | null;
  longitude: number | null;
  estacao_inmet: string | null;
  local_nome: string | null;
  colecao_nome: string | null;
  grupo_nome: string | null;
  skus_com_saldo: number;
  saldo_disponivel: number;
  saldo_reservado: number;
}

export interface BiDemandaClima {
  id: number;
  data: string;
  ano: number;
  mes: number;
  ano_mes: string;
  filial_codigo: number;
  filial_nome: string;
  municipio: string | null;
  uf: string | null;
  vendas_brutas: number;
  devolucoes: number;
  demanda_liquida: number;
  temp_media: number | null;
  temp_max: number | null;
  temp_min: number | null;
  chuva_total_mm: number | null;
  umidade_relativa_media: number | null;
}

export interface BiQualidadeCarga {
  qualidade_fato_sk: number;
  carga_sk: number;
  fonte: string | null;
  arquivo_origem: string | null;
  carregado_em: string | null;
  regra: string;
  quantidade_registros: number;
  detalhe: string | null;
}

export interface BiDashboardData {
  filiais: BiFilial[];
  cadastrosResumo: BiCadastrosResumo[];
  cadastrosIncompletos: BiCadastroIncompleto[];
  producaoMensal: BiProducaoMensal[];
  movimentosMensal: BiMovimentoMensal[];
  estoqueGeografia: BiEstoqueGeografia[];
  demandaClima: BiDemandaClima[];
  qualidadeCarga: BiQualidadeCarga[];
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY não configuradas."
    );
  }

  cachedClient = createClient(url, key, {
    auth: { persistSession: false },
  });
  return cachedClient;
}

/**
 * Busca todas as linhas de uma tabela do Supabase paginando em blocos de 1.000
 * para contornar o limite padrão do PostgREST (1.000 registros por chamada).
 */
export async function fetchAllRows<T>(
  table: string,
  orderColumn: string,
  ascending = true
): Promise<T[]> {
  const supabase = getSupabaseClient();
  const pageSize = 1000;
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(orderColumn, { ascending })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`Erro ao consultar ${table}: ${error.message}`);
    }

    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

export async function loadAllBiData(): Promise<BiDashboardData> {
  const [
    filiais,
    cadastrosResumo,
    cadastrosIncompletos,
    producaoMensal,
    movimentosMensal,
    estoqueGeografia,
    demandaClima,
    qualidadeCarga,
  ] = await Promise.all([
    fetchAllRows<BiFilial>("bi_filiais", "filial_codigo", true),
    fetchAllRows<BiCadastrosResumo>("bi_cadastros_resumo", "id", true),
    fetchAllRows<BiCadastroIncompleto>(
      "bi_cadastros_incompletos",
      "produto_sk",
      true
    ),
    fetchAllRows<BiProducaoMensal>("bi_producao_mensal", "ano_mes", true),
    fetchAllRows<BiMovimentoMensal>("bi_movimentos_mensal", "ano_mes", true),
    fetchAllRows<BiEstoqueGeografia>("bi_estoque_geografia", "id", true),
    fetchAllRows<BiDemandaClima>("bi_demanda_clima", "ano_mes", true),
    fetchAllRows<BiQualidadeCarga>(
      "bi_qualidade_carga",
      "qualidade_fato_sk",
      true
    ),
  ]);

  return {
    filiais,
    cadastrosResumo,
    cadastrosIncompletos,
    producaoMensal,
    movimentosMensal,
    estoqueGeografia,
    demandaClima,
    qualidadeCarga,
  };
}

export const MESES_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export function formatInt(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatDecimal(value: number, digits = 1): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatPercent(value: number, digits = 1): string {
  return `${formatDecimal(value, digits)}%`;
}

export function formatAnoMes(anoMes: string): string {
  const [ano, mesStr] = anoMes.split("-");
  const mes = Number(mesStr);
  if (!ano || !mes || mes < 1 || mes > 12) return anoMes;
  return `${MESES_PT[mes - 1]}/${ano.slice(2)}`;
}
