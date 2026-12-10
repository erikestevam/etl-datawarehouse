-- ============================================================================
-- DATA WAREHOUSE ANALITICO (SUPABASE / POSTGRESQL) - ETAPA 3
-- Espelha as visoes e agregacoes do Modelo Estrela (entrega2_dw_estrela.db)
-- com RLS habilitado para leitura publica somente-leitura nos paineis Vercel.
-- ============================================================================

DROP TABLE IF EXISTS public.bi_qualidade_carga;
DROP TABLE IF EXISTS public.bi_demanda_clima;
DROP TABLE IF EXISTS public.bi_estoque_geografia;
DROP TABLE IF EXISTS public.bi_movimentos_mensal;
DROP TABLE IF EXISTS public.bi_producao_mensal;
DROP TABLE IF EXISTS public.bi_cadastros_incompletos;
DROP TABLE IF EXISTS public.bi_cadastros_resumo;
DROP TABLE IF EXISTS public.bi_filiais;

CREATE TABLE public.bi_filiais (
    filial_sk BIGINT PRIMARY KEY,
    empresa_codigo INTEGER NOT NULL,
    filial_codigo INTEGER NOT NULL UNIQUE,
    nome TEXT NOT NULL,
    tipo TEXT,
    situacao TEXT,
    municipio TEXT,
    uf TEXT,
    codigo_ibge INTEGER,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    estacao_inmet TEXT,
    estacao_inmet_nome TEXT,
    distancia_estacao_km DOUBLE PRECISION
);

CREATE TABLE public.bi_cadastros_resumo (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    colecao_nome TEXT NOT NULL,
    grupo_nome TEXT NOT NULL,
    situacao TEXT NOT NULL,
    cadastro_completo INTEGER NOT NULL CHECK (cadastro_completo IN (0, 1)),
    atributos_ausentes TEXT,
    total_skus INTEGER NOT NULL,
    produtos_distintos INTEGER NOT NULL
);

CREATE TABLE public.bi_cadastros_incompletos (
    produto_sk BIGINT PRIMARY KEY,
    produto_codigo INTEGER NOT NULL,
    tamanho_posicao INTEGER NOT NULL,
    produto_nome TEXT,
    modelo_nome TEXT,
    colecao_nome TEXT,
    grupo_nome TEXT,
    cor_nome TEXT,
    grade_nome TEXT,
    tamanho_nome TEXT,
    situacao TEXT,
    atributos_ausentes TEXT NOT NULL
);

CREATE TABLE public.bi_producao_mensal (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ano INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    ano_mes TEXT NOT NULL,
    filial_nome TEXT NOT NULL,
    colecao_nome TEXT NOT NULL,
    grupo_nome TEXT NOT NULL,
    total_ordens INTEGER NOT NULL,
    produtos_distintos INTEGER NOT NULL,
    quantidade_produzida DOUBLE PRECISION NOT NULL
);

CREATE TABLE public.bi_movimentos_mensal (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ano INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    ano_mes TEXT NOT NULL,
    filial_codigo INTEGER NOT NULL,
    filial_nome TEXT NOT NULL,
    uf TEXT NOT NULL,
    classificacao TEXT NOT NULL,
    sinal_estoque INTEGER NOT NULL,
    colecao_nome TEXT NOT NULL,
    total_movimentos INTEGER NOT NULL,
    documentos_distintos INTEGER NOT NULL,
    quantidade_entrada DOUBLE PRECISION NOT NULL,
    quantidade_saida DOUBLE PRECISION NOT NULL,
    quantidade_assinada DOUBLE PRECISION NOT NULL
);

CREATE TABLE public.bi_estoque_geografia (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    data_referencia TEXT NOT NULL,
    filial_codigo INTEGER NOT NULL,
    filial_nome TEXT NOT NULL,
    filial_tipo TEXT NOT NULL,
    municipio TEXT NOT NULL,
    uf TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    estacao_inmet TEXT,
    local_nome TEXT NOT NULL,
    colecao_nome TEXT NOT NULL,
    grupo_nome TEXT NOT NULL,
    skus_com_saldo INTEGER NOT NULL,
    saldo_disponivel DOUBLE PRECISION NOT NULL,
    saldo_reservado DOUBLE PRECISION NOT NULL
);

CREATE TABLE public.bi_demanda_clima (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    data DATE NOT NULL,
    ano INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    ano_mes TEXT NOT NULL,
    filial_codigo INTEGER NOT NULL,
    filial_nome TEXT NOT NULL,
    municipio TEXT NOT NULL,
    uf TEXT NOT NULL,
    vendas_brutas DOUBLE PRECISION NOT NULL,
    devolucoes DOUBLE PRECISION NOT NULL,
    demanda_liquida DOUBLE PRECISION NOT NULL,
    temp_media DOUBLE PRECISION,
    temp_max DOUBLE PRECISION,
    temp_min DOUBLE PRECISION,
    chuva_total_mm DOUBLE PRECISION,
    umidade_relativa_media DOUBLE PRECISION
);

CREATE TABLE public.bi_qualidade_carga (
    qualidade_fato_sk BIGINT PRIMARY KEY,
    carga_sk BIGINT NOT NULL,
    fonte TEXT NOT NULL,
    arquivo_origem TEXT NOT NULL,
    carregado_em TEXT NOT NULL,
    regra TEXT NOT NULL,
    quantidade_registros INTEGER NOT NULL,
    detalhe TEXT
);

-- Indices para consultas interativas nos filtros do dashboard
CREATE INDEX idx_bi_cad_resumo_filtros ON public.bi_cadastros_resumo (cadastro_completo, colecao_nome, grupo_nome);
CREATE INDEX idx_bi_cad_inc_filtros ON public.bi_cadastros_incompletos (colecao_nome, grupo_nome, situacao);
CREATE INDEX idx_bi_prod_ano_mes ON public.bi_producao_mensal (ano, mes, colecao_nome, grupo_nome);
CREATE INDEX idx_bi_mov_filtros ON public.bi_movimentos_mensal (ano, mes, filial_codigo, uf, classificacao, colecao_nome);
CREATE INDEX idx_bi_est_filtros ON public.bi_estoque_geografia (uf, filial_codigo, local_nome, colecao_nome);
CREATE INDEX idx_bi_clima_filtros ON public.bi_demanda_clima (ano, mes, uf, filial_codigo, data);

-- Seguranca: RLS ativo + leitura publica explicitamente somente SELECT
GRANT USAGE ON SCHEMA public TO anon, authenticated;

ALTER TABLE public.bi_filiais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_cadastros_resumo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_cadastros_incompletos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_producao_mensal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_movimentos_mensal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_estoque_geografia ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_demanda_clima ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_qualidade_carga ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.bi_filiais TO anon, authenticated;
GRANT SELECT ON public.bi_cadastros_resumo TO anon, authenticated;
GRANT SELECT ON public.bi_cadastros_incompletos TO anon, authenticated;
GRANT SELECT ON public.bi_producao_mensal TO anon, authenticated;
GRANT SELECT ON public.bi_movimentos_mensal TO anon, authenticated;
GRANT SELECT ON public.bi_estoque_geografia TO anon, authenticated;
GRANT SELECT ON public.bi_demanda_clima TO anon, authenticated;
GRANT SELECT ON public.bi_qualidade_carga TO anon, authenticated;

CREATE POLICY "public_read_bi_filiais" ON public.bi_filiais FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public_read_bi_cadastros_resumo" ON public.bi_cadastros_resumo FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public_read_bi_cadastros_incompletos" ON public.bi_cadastros_incompletos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public_read_bi_producao_mensal" ON public.bi_producao_mensal FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public_read_bi_movimentos_mensal" ON public.bi_movimentos_mensal FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public_read_bi_estoque_geografia" ON public.bi_estoque_geografia FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public_read_bi_demanda_clima" ON public.bi_demanda_clima FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public_read_bi_qualidade_carga" ON public.bi_qualidade_carga FOR SELECT TO anon, authenticated USING (true);
