PRAGMA foreign_keys = ON;

-- ============================================================================
-- DATA WAREHOUSE - MODELO ESTRELA PURO (SEM FLOCO DE NEVE)
-- Produto e Variante unificados na dimensão única dim_produto (grão SKU).
-- Filial enriquecida diretamente com dados geográficos (IBGE) e estação (INMET).
-- ============================================================================

CREATE TABLE dim_tempo (
    tempo_sk INTEGER PRIMARY KEY,
    data TEXT NOT NULL UNIQUE,
    ano INTEGER NOT NULL,
    trimestre INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    ano_mes TEXT NOT NULL,
    semana_iso INTEGER NOT NULL,
    dia_semana INTEGER NOT NULL,
    eh_fim_mes INTEGER NOT NULL DEFAULT 0 CHECK (eh_fim_mes IN (0, 1))
);

CREATE TABLE dim_filial (
    filial_sk INTEGER PRIMARY KEY,
    empresa_codigo INTEGER NOT NULL,
    filial_codigo INTEGER NOT NULL,
    nome TEXT,
    tipo TEXT,
    situacao TEXT,
    municipio TEXT,
    uf TEXT,
    codigo_ibge INTEGER,
    latitude REAL,
    longitude REAL,
    estacao_inmet TEXT,
    estacao_inmet_nome TEXT,
    distancia_estacao_km REAL,
    UNIQUE (empresa_codigo, filial_codigo)
);

-- Dimensão única de Produto + Variante (Modelo Estrela: sem DimVariante separada).
-- Grão: um SKU físico (empresa + código do produto + posição na grade Q01..Q14).
CREATE TABLE dim_produto (
    produto_sk INTEGER PRIMARY KEY,
    empresa_codigo INTEGER NOT NULL,
    produto_codigo INTEGER NOT NULL,
    tamanho_posicao INTEGER NOT NULL,
    produto_nome TEXT,
    modelo_codigo INTEGER,
    modelo_nome TEXT,
    grupo_codigo INTEGER,
    grupo_nome TEXT,
    colecao_codigo INTEGER,
    colecao_nome TEXT,
    cor_codigo INTEGER,
    cor_nome TEXT,
    grade_codigo INTEGER,
    grade_nome TEXT,
    tamanho_nome TEXT,
    codigo_barras TEXT,
    ean TEXT,
    situacao TEXT,
    cadastro_completo INTEGER NOT NULL DEFAULT 0 CHECK (cadastro_completo IN (0, 1)),
    atributos_ausentes TEXT,
    UNIQUE (empresa_codigo, produto_codigo, tamanho_posicao)
);

CREATE TABLE dim_operacao (
    operacao_sk INTEGER PRIMARY KEY,
    empresa_codigo INTEGER NOT NULL,
    filial_codigo INTEGER NOT NULL,
    operacao_codigo INTEGER NOT NULL,
    nome TEXT,
    classificacao TEXT NOT NULL,
    sinal_estoque INTEGER NOT NULL CHECK (sinal_estoque IN (-1, 0, 1)),
    UNIQUE (empresa_codigo, filial_codigo, operacao_codigo)
);

CREATE TABLE dim_local (
    local_sk INTEGER PRIMARY KEY,
    empresa_codigo INTEGER NOT NULL,
    filial_codigo INTEGER NOT NULL,
    local_codigo INTEGER NOT NULL,
    nome TEXT,
    situacao TEXT,
    UNIQUE (empresa_codigo, filial_codigo, local_codigo)
);

CREATE TABLE dim_carga (
    carga_sk INTEGER PRIMARY KEY,
    fonte TEXT NOT NULL,
    arquivo_origem TEXT NOT NULL,
    carregado_em TEXT NOT NULL,
    observacao TEXT
);

-- ============================================================================
-- TABELAS FATO (TODAS LIGADAS DIRETAMENTE ÀS DIMENSÕES CONFORMADAS)
-- ============================================================================

-- Grão: item de movimento desdobrado por posição de tamanho com quantidade != 0.
CREATE TABLE fato_movimento_estoque (
    movimento_fato_sk INTEGER PRIMARY KEY,
    movimento_codigo INTEGER NOT NULL,
    movimento_item_codigo INTEGER NOT NULL,
    documento TEXT,
    tempo_sk INTEGER NOT NULL REFERENCES dim_tempo(tempo_sk),
    produto_sk INTEGER NOT NULL REFERENCES dim_produto(produto_sk),
    filial_sk INTEGER NOT NULL REFERENCES dim_filial(filial_sk),
    operacao_sk INTEGER NOT NULL REFERENCES dim_operacao(operacao_sk),
    local_sk INTEGER REFERENCES dim_local(local_sk),
    carga_sk INTEGER NOT NULL REFERENCES dim_carga(carga_sk),
    quantidade_entrada REAL NOT NULL DEFAULT 0,
    quantidade_saida REAL NOT NULL DEFAULT 0,
    quantidade_assinada REAL NOT NULL,
    status_movimento TEXT,
    status_item TEXT,
    UNIQUE (movimento_item_codigo, produto_sk)
);

-- Grão: saldo comprovado na data de extração por SKU, filial e local.
CREATE TABLE fato_estoque_snapshot (
    snapshot_fato_sk INTEGER PRIMARY KEY,
    tempo_sk INTEGER NOT NULL REFERENCES dim_tempo(tempo_sk),
    data_referencia TEXT NOT NULL,
    produto_sk INTEGER NOT NULL REFERENCES dim_produto(produto_sk),
    filial_sk INTEGER NOT NULL REFERENCES dim_filial(filial_sk),
    local_sk INTEGER REFERENCES dim_local(local_sk),
    carga_sk INTEGER NOT NULL REFERENCES dim_carga(carga_sk),
    quantidade_disponivel REAL NOT NULL,
    quantidade_reservada REAL NOT NULL DEFAULT 0,
    UNIQUE (data_referencia, produto_sk, filial_sk, local_sk)
);

-- Grão: item de produção desdobrado por SKU/tamanho.
CREATE TABLE fato_producao (
    producao_fato_sk INTEGER PRIMARY KEY,
    movimento_producao_codigo INTEGER NOT NULL,
    ordem_codigo INTEGER,
    item_producao_codigo INTEGER NOT NULL,
    tempo_sk INTEGER NOT NULL REFERENCES dim_tempo(tempo_sk),
    produto_sk INTEGER NOT NULL REFERENCES dim_produto(produto_sk),
    filial_sk INTEGER REFERENCES dim_filial(filial_sk),
    carga_sk INTEGER NOT NULL REFERENCES dim_carga(carga_sk),
    quantidade_produzida REAL NOT NULL,
    situacao TEXT,
    UNIQUE (item_producao_codigo, produto_sk)
);

-- Grão: dia x filial (clima diário da estação INMET vinculada à filial).
CREATE TABLE fato_clima_diario (
    clima_fato_sk INTEGER PRIMARY KEY,
    tempo_sk INTEGER NOT NULL REFERENCES dim_tempo(tempo_sk),
    filial_sk INTEGER NOT NULL REFERENCES dim_filial(filial_sk),
    carga_sk INTEGER NOT NULL REFERENCES dim_carga(carga_sk),
    estacao_cod TEXT NOT NULL,
    temp_media REAL,
    temp_max REAL,
    temp_min REAL,
    chuva_total_mm REAL,
    umidade_relativa_media REAL,
    vento_velocidade_media REAL,
    UNIQUE (tempo_sk, filial_sk)
);

-- Grão: mês (dia 1 em dim_tempo) x território IBGE x indicador x variável (PMC Tabela 8882).
CREATE TABLE fato_mercado_pmc (
    mercado_fato_sk INTEGER PRIMARY KEY,
    tempo_sk INTEGER NOT NULL REFERENCES dim_tempo(tempo_sk),
    carga_sk INTEGER NOT NULL REFERENCES dim_carga(carga_sk),
    territorio_nivel TEXT NOT NULL,
    territorio_cod INTEGER NOT NULL,
    territorio_nome TEXT NOT NULL,
    atividade TEXT NOT NULL,
    indicador TEXT NOT NULL,
    variavel TEXT NOT NULL,
    valor_indice REAL,
    UNIQUE (tempo_sk, territorio_cod, atividade, indicador, variavel)
);

CREATE TABLE fato_qualidade_etl (
    qualidade_fato_sk INTEGER PRIMARY KEY,
    carga_sk INTEGER NOT NULL REFERENCES dim_carga(carga_sk),
    regra TEXT NOT NULL,
    quantidade_registros INTEGER NOT NULL,
    detalhe TEXT
);

CREATE INDEX idx_movimento_tempo ON fato_movimento_estoque(tempo_sk);
CREATE INDEX idx_movimento_produto ON fato_movimento_estoque(produto_sk);
CREATE INDEX idx_movimento_filial ON fato_movimento_estoque(filial_sk);
CREATE INDEX idx_movimento_operacao ON fato_movimento_estoque(operacao_sk);
CREATE INDEX idx_producao_tempo ON fato_producao(tempo_sk);
CREATE INDEX idx_producao_produto ON fato_producao(produto_sk);
CREATE INDEX idx_snapshot_produto ON fato_estoque_snapshot(produto_sk);
CREATE INDEX idx_clima_tempo_filial ON fato_clima_diario(tempo_sk, filial_sk);
CREATE INDEX idx_mercado_tempo ON fato_mercado_pmc(tempo_sk, territorio_cod);

-- ============================================================================
-- CAMADA SEMÂNTICA (VIEWS PRONTAS PARA OS PAINÉIS DE BI)
-- ============================================================================

CREATE VIEW vw_kpi_completude_cadastros AS
SELECT
    COUNT(*) AS total_skus,
    COUNT(DISTINCT produto_codigo) AS total_produtos_base,
    SUM(cadastro_completo) AS skus_completos,
    SUM(CASE WHEN cadastro_completo = 0 THEN 1 ELSE 0 END) AS skus_incompletos,
    ROUND(100.0 * SUM(cadastro_completo) / NULLIF(COUNT(*), 0), 2) AS pct_completude_skus
FROM dim_produto;

CREATE VIEW vw_kpi_producao_mensal AS
SELECT
    t.ano,
    t.mes,
    t.ano_mes,
    COALESCE(p.colecao_nome, 'NAO INFORMADO') AS colecao_nome,
    COALESCE(p.grupo_nome, 'NAO INFORMADO') AS grupo_nome,
    COALESCE(f.nome, 'MATRIZ') AS filial_nome,
    COUNT(DISTINCT fp.ordem_codigo) AS total_ordens,
    COUNT(DISTINCT p.produto_codigo) AS produtos_distintos,
    SUM(fp.quantidade_produzida) AS quantidade_produzida
FROM fato_producao fp
JOIN dim_tempo t ON t.tempo_sk = fp.tempo_sk
JOIN dim_produto p ON p.produto_sk = fp.produto_sk
LEFT JOIN dim_filial f ON f.filial_sk = fp.filial_sk
GROUP BY t.ano, t.mes, t.ano_mes, colecao_nome, grupo_nome, filial_nome;

CREATE VIEW vw_kpi_transferencias_fluxo AS
SELECT
    t.ano_mes,
    f.filial_codigo,
    f.nome AS filial_nome,
    f.uf,
    o.classificacao,
    COUNT(DISTINCT fm.movimento_codigo) AS total_movimentos,
    COUNT(DISTINCT NULLIF(TRIM(fm.documento), '')) AS documentos_distintos,
    SUM(fm.quantidade_entrada) AS quantidade_entrada,
    SUM(fm.quantidade_saida) AS quantidade_saida
FROM fato_movimento_estoque fm
JOIN dim_tempo t ON t.tempo_sk = fm.tempo_sk
JOIN dim_filial f ON f.filial_sk = fm.filial_sk
JOIN dim_operacao o ON o.operacao_sk = fm.operacao_sk
WHERE o.classificacao IN ('TRANSFERENCIA_ENTRADA', 'TRANSFERENCIA_SAIDA')
GROUP BY t.ano_mes, f.filial_codigo, f.nome, f.uf, o.classificacao;

CREATE VIEW vw_kpi_estoque_geografia AS
SELECT
    fs.data_referencia,
    f.filial_codigo,
    f.nome AS filial_nome,
    f.tipo AS filial_tipo,
    f.municipio,
    f.uf,
    f.estacao_inmet,
    COALESCE(l.nome, 'PADRAO') AS local_nome,
    COALESCE(p.colecao_nome, 'NAO INFORMADO') AS colecao_nome,
    COUNT(DISTINCT fs.produto_sk) AS skus_com_saldo,
    SUM(fs.quantidade_disponivel) AS saldo_disponivel,
    SUM(fs.quantidade_reservada) AS saldo_reservado
FROM fato_estoque_snapshot fs
JOIN dim_filial f ON f.filial_sk = fs.filial_sk
JOIN dim_produto p ON p.produto_sk = fs.produto_sk
LEFT JOIN dim_local l ON l.local_sk = fs.local_sk
GROUP BY fs.data_referencia, f.filial_codigo, f.nome, f.tipo, f.municipio, f.uf, f.estacao_inmet, local_nome, colecao_nome;

CREATE VIEW vw_kpi_qualidade_carga AS
SELECT
    c.carga_sk,
    c.fonte,
    c.arquivo_origem,
    c.carregado_em,
    q.regra,
    q.quantidade_registros,
    q.detalhe
FROM fato_qualidade_etl q
JOIN dim_carga c ON c.carga_sk = q.carga_sk;

CREATE VIEW vw_demanda_clima_diaria AS
SELECT
    t.data,
    t.ano,
    t.mes,
    t.ano_mes,
    t.semana_iso,
    t.eh_fim_mes,
    f.filial_codigo,
    f.nome AS filial_nome,
    f.municipio,
    f.uf,
    SUM(CASE WHEN o.classificacao = 'VENDA' THEN fm.quantidade_saida ELSE 0 END) AS vendas_brutas,
    SUM(CASE WHEN o.classificacao = 'DEVOLUCAO_VENDA' THEN fm.quantidade_entrada ELSE 0 END) AS devolucoes,
    SUM(CASE
        WHEN o.classificacao = 'VENDA' THEN fm.quantidade_saida
        WHEN o.classificacao = 'DEVOLUCAO_VENDA' THEN -fm.quantidade_entrada
        ELSE 0
    END) AS demanda_liquida,
    c.temp_media,
    c.temp_max,
    c.temp_min,
    c.chuva_total_mm,
    c.umidade_relativa_media
FROM fato_movimento_estoque fm
JOIN dim_tempo t ON t.tempo_sk = fm.tempo_sk
JOIN dim_filial f ON f.filial_sk = fm.filial_sk
JOIN dim_operacao o ON o.operacao_sk = fm.operacao_sk
LEFT JOIN fato_clima_diario c ON c.tempo_sk = fm.tempo_sk AND c.filial_sk = fm.filial_sk
WHERE o.classificacao IN ('VENDA', 'DEVOLUCAO_VENDA')
GROUP BY t.data, t.ano, t.mes, t.ano_mes, t.semana_iso, t.eh_fim_mes, f.filial_codigo, f.nome, f.municipio, f.uf, c.temp_media, c.temp_max, c.temp_min, c.chuva_total_mm, c.umidade_relativa_media;
