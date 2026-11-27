PRAGMA foreign_keys = ON;

CREATE TABLE dim_tempo (
    tempo_sk INTEGER PRIMARY KEY,
    data TEXT NOT NULL UNIQUE,
    ano INTEGER NOT NULL,
    trimestre INTEGER NOT NULL,
    mes INTEGER NOT NULL,
    semana_iso INTEGER NOT NULL,
    dia_semana INTEGER NOT NULL
);

CREATE TABLE dim_filial (
    filial_sk INTEGER PRIMARY KEY,
    empresa_codigo INTEGER NOT NULL,
    filial_codigo INTEGER NOT NULL,
    nome TEXT,
    tipo TEXT,
    situacao TEXT,
    UNIQUE (empresa_codigo, filial_codigo)
);

-- Grão: um SKU físico (produto + posição de tamanho). Não existe DimVariante.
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

-- Grão: item de movimento desdobrado por posição de tamanho com quantidade diferente de zero.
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

-- Grão: um saldo comprovado na extração por SKU, filial e local.
CREATE TABLE fato_estoque_snapshot (
    snapshot_fato_sk INTEGER PRIMARY KEY,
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

CREATE TABLE fato_qualidade_etl (
    qualidade_fato_sk INTEGER PRIMARY KEY,
    carga_sk INTEGER NOT NULL REFERENCES dim_carga(carga_sk),
    regra TEXT NOT NULL,
    quantidade_registros INTEGER NOT NULL,
    detalhe TEXT
);

CREATE INDEX idx_movimento_tempo ON fato_movimento_estoque(tempo_sk);
CREATE INDEX idx_movimento_produto ON fato_movimento_estoque(produto_sk);
CREATE INDEX idx_snapshot_produto ON fato_estoque_snapshot(produto_sk);
