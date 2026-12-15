#!/usr/bin/env python3
"""Gera o Data Warehouse da Entrega 2 em Modelo Estrela Puro (sem floco de neve).

Unifica Produto e Variante na dimensão única dim_produto e integra o ERP
privado (raw_*) às bases públicas IBGE (municípios + PMC Tabela 8882) e
INMET (clima diário por estação), gerando o banco output/entrega2_dw_estrela.db
e o relatório de validação output/entrega2_validacao.json.

Exemplo:
  python3 scripts/etl_entrega2.py --source database/tcc_demanda_25_10.db \\
      --target output/entrega2_dw_estrela.db --reference-date 2026-10-25 --replace
"""
from __future__ import annotations

import argparse
import json
import sqlite3
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "sql" / "schema_estrela.sql"


def text(value: object) -> str | None:
    value = str(value).strip() if value is not None else ""
    return value or None


def date_only(value: object) -> str | None:
    value = text(value)
    if not value:
        return None
    try:
        return datetime.fromisoformat(value[:10]).date().isoformat()
    except ValueError:
        return None


def build_dimensions(conn: sqlite3.Connection) -> None:
    # 1) DimFilial enriquecida diretamente com município/UF/IBGE e estação INMET (sem floco de neve)
    conn.executescript(
        """
        INSERT INTO dim_filial(
            empresa_codigo, filial_codigo, nome, tipo, situacao,
            municipio, uf, codigo_ibge, latitude, longitude,
            estacao_inmet, estacao_inmet_nome, distancia_estacao_km
        )
        SELECT
            f.FIL_EMP,
            f.FIL_COD,
            COALESCE(NULLIF(trim(g.nome_filial), ''), NULLIF(trim(f.FIL_APE), '')),
            COALESCE(NULLIF(trim(g.tipo), ''), CAST(f.FIL_TIP AS TEXT)),
            f.FIL_SIT,
            g.municipio,
            g.uf,
            g.ibge_cod,
            g.latitude,
            g.longitude,
            g.estacao_inmet_cod,
            g.estacao_inmet_nome,
            g.distancia_km
        FROM src.raw_filial f
        LEFT JOIN src.ext_filial_geografia g ON g.filial_cod = f.FIL_COD;

        INSERT INTO dim_local(empresa_codigo, filial_codigo, local_codigo, nome, situacao)
        SELECT LCD_EMP, LCD_FIL, LCD_COD, NULLIF(trim(LCD_NOM), ''), LCD_SIT
        FROM src.raw_localdeposito;

        -- Classificação sensível à chave composta (filial + código + descrição)
        INSERT INTO dim_operacao(empresa_codigo, filial_codigo, operacao_codigo, nome, classificacao, sinal_estoque)
        SELECT
            o.OPC_EMP,
            o.OPC_FIL,
            o.OPC_COD,
            NULLIF(trim(o.OPC_NOM), ''),
            CASE
                WHEN o.OPC_COD = 5 AND o.OPC_FIL <> 1 THEN 'VENDA'
                WHEN o.OPC_COD = 11 AND o.OPC_FIL = 1 THEN 'VENDA'
                WHEN o.OPC_COD = 12 AND o.OPC_FIL <> 1 THEN 'DEVOLUCAO_VENDA'
                WHEN o.OPC_COD = 10 THEN 'TRANSFERENCIA_ENTRADA'
                WHEN (o.OPC_COD = 11 AND o.OPC_FIL <> 1) OR o.OPC_COD = 34 THEN 'TRANSFERENCIA_SAIDA'
                WHEN o.OPC_COD = 21 THEN 'REMESSA_CONSIGNADO'
                WHEN o.OPC_COD = 22 THEN 'DEVOLUCAO_CONSIGNADO'
                WHEN o.OPC_COD = 24 THEN 'PRODUCAO_ENTRADA'
                WHEN o.OPC_COD IN (1, 4, 17, 20, 25, 28, 29, 30, 31) THEN 'ENTRADA'
                WHEN o.OPC_COD IN (2, 13, 15, 16, 18, 26, 32) THEN 'SAIDA'
                ELSE 'OUTRA'
            END,
            CASE
                WHEN o.OPC_COD IN (1, 4, 10, 12, 14, 17, 20, 22, 24, 25, 27, 28, 29, 30, 31) THEN 1
                WHEN o.OPC_COD IN (2, 5, 11, 13, 15, 16, 18, 21, 26, 32, 34) THEN -1
                ELSE 0
            END
        FROM src.raw_operacaocomercial o;
        """
    )

    # 2) DimProduto única: funde Produto e Variante em um único registro por SKU
    #    (empresa_codigo + produto_codigo + tamanho_posicao), preservando SKUs históricos.
    conn.executescript(
        """
        CREATE TEMP TABLE sku_origem AS
        SELECT CBA_EMP empresa_codigo, CBA_PRO produto_codigo, CAST(CBA_TAM AS INTEGER) tamanho_posicao
        FROM src.raw_codigobarras WHERE CAST(CBA_TAM AS INTEGER) BETWEEN 1 AND 14
        UNION
        SELECT MOI_EMP, MOI_PRO, n FROM src.raw_movimentoitens
        JOIN (SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14) p
        WHERE CAST(CASE n WHEN 1 THEN MOI_Q01 WHEN 2 THEN MOI_Q02 WHEN 3 THEN MOI_Q03 WHEN 4 THEN MOI_Q04 WHEN 5 THEN MOI_Q05 WHEN 6 THEN MOI_Q06 WHEN 7 THEN MOI_Q07 WHEN 8 THEN MOI_Q08 WHEN 9 THEN MOI_Q09 WHEN 10 THEN MOI_Q10 WHEN 11 THEN MOI_Q11 WHEN 12 THEN MOI_Q12 WHEN 13 THEN MOI_Q13 WHEN 14 THEN MOI_Q14 END AS REAL) <> 0
        UNION
        SELECT PRL_EMP, PRL_PRO, n FROM src.raw_produtolocal
        JOIN (SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14) p
        WHERE CAST(CASE n WHEN 1 THEN PRL_Q01 WHEN 2 THEN PRL_Q02 WHEN 3 THEN PRL_Q03 WHEN 4 THEN PRL_Q04 WHEN 5 THEN PRL_Q05 WHEN 6 THEN PRL_Q06 WHEN 7 THEN PRL_Q07 WHEN 8 THEN PRL_Q08 WHEN 9 THEN PRL_Q09 WHEN 10 THEN PRL_Q10 WHEN 11 THEN PRL_Q11 WHEN 12 THEN PRL_Q12 WHEN 13 THEN PRL_Q13 WHEN 14 THEN PRL_Q14 END AS REAL) <> 0
        UNION
        SELECT MPI_EMP, MPI_PRO, n FROM src.raw_movimentoproducaoitens
        JOIN (SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14) p
        WHERE CAST(CASE n WHEN 1 THEN MPI_Q01 WHEN 2 THEN MPI_Q02 WHEN 3 THEN MPI_Q03 WHEN 4 THEN MPI_Q04 WHEN 5 THEN MPI_Q05 WHEN 6 THEN MPI_Q06 WHEN 7 THEN MPI_Q07 WHEN 8 THEN MPI_Q08 WHEN 9 THEN MPI_Q09 WHEN 10 THEN MPI_Q10 WHEN 11 THEN MPI_Q11 WHEN 12 THEN MPI_Q12 WHEN 13 THEN MPI_Q13 WHEN 14 THEN MPI_Q14 END AS REAL) <> 0;

        INSERT INTO dim_produto(
            empresa_codigo, produto_codigo, tamanho_posicao, produto_nome, modelo_codigo, modelo_nome,
            grupo_codigo, grupo_nome, colecao_codigo, colecao_nome, cor_codigo, cor_nome, grade_codigo,
            grade_nome, tamanho_nome, codigo_barras, ean, situacao, cadastro_completo, atributos_ausentes
        )
        SELECT
            s.empresa_codigo,
            s.produto_codigo,
            s.tamanho_posicao,
            NULLIF(trim(p.PRO_NOM), ''),
            p.PRO_MDL,
            NULLIF(trim(m.MDL_NOM), ''),
            p.PRO_GRU,
            NULLIF(trim(gr.GRU_NOM), ''),
            p.PRO_CLO,
            NULLIF(trim(cl.CLO_NOM), ''),
            p.PRO_COR,
            NULLIF(trim(c.COR_NOM), ''),
            p.PRO_GRD,
            NULLIF(trim(g.GRD_NOM), ''),
            COALESCE(
                NULLIF(trim(CASE s.tamanho_posicao WHEN 1 THEN g.GRD_G01 WHEN 2 THEN g.GRD_G02 WHEN 3 THEN g.GRD_G03 WHEN 4 THEN g.GRD_G04 WHEN 5 THEN g.GRD_G05 WHEN 6 THEN g.GRD_G06 WHEN 7 THEN g.GRD_G07 WHEN 8 THEN g.GRD_G08 WHEN 9 THEN g.GRD_G09 WHEN 10 THEN g.GRD_G10 WHEN 11 THEN g.GRD_G11 WHEN 12 THEN g.GRD_G12 WHEN 13 THEN g.GRD_G13 WHEN 14 THEN g.GRD_G14 END), ''),
                'POS_' || printf('%02d', s.tamanho_posicao)
            ),
            MIN(b.CBA_COD),
            MIN(b.CBA_EAN),
            p.PRO_SIT,
            CASE WHEN p.PRO_MDL IS NOT NULL AND p.PRO_CLO IS NOT NULL AND p.PRO_COR IS NOT NULL AND p.PRO_GRD IS NOT NULL THEN 1 ELSE 0 END,
            NULLIF(trim(
                trim(
                    CASE WHEN p.PRO_MDL IS NULL THEN 'modelo,' ELSE '' END ||
                    CASE WHEN p.PRO_CLO IS NULL THEN 'colecao,' ELSE '' END ||
                    CASE WHEN p.PRO_COR IS NULL THEN 'cor,' ELSE '' END ||
                    CASE WHEN p.PRO_GRD IS NULL THEN 'grade,' ELSE '' END
                ), ','
            ), '')
        FROM sku_origem s
        JOIN src.raw_produto p ON p.PRO_EMP = s.empresa_codigo AND p.PRO_COD = s.produto_codigo
        LEFT JOIN src.raw_modelo m ON m.MDL_EMP = p.PRO_EMP AND m.MDL_COD = p.PRO_MDL
        LEFT JOIN src.raw_grupo gr ON gr.GRU_COD = p.PRO_GRU
        LEFT JOIN src.raw_colecao cl ON cl.CLO_COD = p.PRO_CLO
        LEFT JOIN src.raw_cor c ON c.COR_COD = p.PRO_COR
        LEFT JOIN src.raw_grade g ON g.GRD_COD = p.PRO_GRD
        LEFT JOIN src.raw_codigobarras b ON b.CBA_EMP = s.empresa_codigo AND b.CBA_PRO = s.produto_codigo AND CAST(b.CBA_TAM AS INTEGER) = s.tamanho_posicao
        GROUP BY s.empresa_codigo, s.produto_codigo, s.tamanho_posicao;
        """
    )


def build_time(conn: sqlite3.Connection, reference_date: str) -> None:
    raw_dates = [
        r[0]
        for r in conn.execute(
            """
            SELECT DISTINCT substr(MOV_DTE, 1, 10) FROM src.raw_movimento WHERE MOV_DTE IS NOT NULL
            UNION
            SELECT DISTINCT substr(MPR_DTA, 1, 10) FROM src.raw_movimentoproducao WHERE MPR_DTA IS NOT NULL
            UNION
            SELECT DISTINCT substr(data, 1, 10) FROM src.ext_inmet_clima_diario WHERE data IS NOT NULL
            UNION
            SELECT DISTINCT ano_mes || '-01' FROM src.ext_ibge_pmc WHERE ano_mes IS NOT NULL
            """
        )
    ]
    raw_dates.append(reference_date)
    for raw in raw_dates:
        value = date_only(raw)
        if not value:
            continue
        current = date.fromisoformat(value)
        eh_fim_mes = 1 if current.day >= 26 else 0
        conn.execute(
            "INSERT OR IGNORE INTO dim_tempo(tempo_sk, data, ano, trimestre, mes, ano_mes, semana_iso, dia_semana, eh_fim_mes) VALUES (?,?,?,?,?,?,?,?,?)",
            (
                int(current.strftime("%Y%m%d")),
                value,
                current.year,
                (current.month - 1) // 3 + 1,
                current.month,
                current.strftime("%Y-%m"),
                current.isocalendar().week,
                current.isoweekday(),
                eh_fim_mes,
            ),
        )


def create_unpivot_views(conn: sqlite3.Connection) -> None:
    parts = []
    for pos in range(1, 15):
        parts.append(
            f"SELECT MOI_COD item_codigo, MOI_MOV movimento_codigo, MOI_EMP empresa_codigo, MOI_FIL filial_codigo, MOI_LCD local_codigo, MOI_PRO produto_codigo, {pos} tamanho_posicao, CAST(MOI_Q{pos:02d} AS REAL) quantidade, MOI_SIT status_item FROM src.raw_movimentoitens WHERE COALESCE(CAST(MOI_Q{pos:02d} AS REAL),0)<>0"
        )
    conn.execute("CREATE TEMP VIEW item_tamanho AS " + " UNION ALL ".join(parts))

    parts = []
    for pos in range(1, 15):
        parts.append(
            f"SELECT PRL_EMP empresa_codigo, PRL_FIL filial_codigo, PRL_LCD local_codigo, PRL_PRO produto_codigo, {pos} tamanho_posicao, CAST(PRL_Q{pos:02d} AS REAL) disponivel, CAST(PRL_R{pos:02d} AS REAL) reservado FROM src.raw_produtolocal WHERE COALESCE(CAST(PRL_Q{pos:02d} AS REAL),0)<>0 OR COALESCE(CAST(PRL_R{pos:02d} AS REAL),0)<>0"
        )
    conn.execute("CREATE TEMP VIEW estoque_tamanho AS " + " UNION ALL ".join(parts))

    parts = []
    for pos in range(1, 15):
        parts.append(
            f"SELECT i.MPI_COD item_producao_codigo, i.MPI_MPR movimento_producao_codigo, i.MPI_POP ordem_codigo, i.MPI_EMP empresa_codigo, p.POP_FIL filial_codigo, i.MPI_DTA data_producao, i.MPI_SIT situacao, i.MPI_PRO produto_codigo, {pos} tamanho_posicao, CAST(i.MPI_Q{pos:02d} AS REAL) quantidade FROM src.raw_movimentoproducaoitens i LEFT JOIN src.raw_pcpordemproducao p ON p.POP_COD=i.MPI_POP AND p.POP_EMP=i.MPI_EMP WHERE COALESCE(CAST(i.MPI_Q{pos:02d} AS REAL),0)<>0"
        )
    conn.execute("CREATE TEMP VIEW producao_tamanho AS " + " UNION ALL ".join(parts))


def load_facts(conn: sqlite3.Connection, carga_sk: int, reference_date: str) -> None:
    create_unpivot_views(conn)
    ref_tempo_sk = int(date.fromisoformat(reference_date).strftime("%Y%m%d"))

    # 1) FatoMovimentoEstoque (exclui cancelados MOV_SIT = 'C')
    conn.execute(
        """
        INSERT INTO fato_movimento_estoque(
            movimento_codigo, movimento_item_codigo, documento, tempo_sk, produto_sk,
            filial_sk, operacao_sk, local_sk, carga_sk,
            quantidade_entrada, quantidade_saida, quantidade_assinada, status_movimento, status_item
        )
        SELECT
            m.MOV_COD, i.item_codigo, m.MOV_DOC,
            CAST(replace(substr(m.MOV_DTE,1,10),'-','') AS INTEGER),
            p.produto_sk, f.filial_sk, o.operacao_sk, l.local_sk, ?,
            CASE WHEN o.sinal_estoque = 1 THEN abs(i.quantidade) ELSE 0 END,
            CASE WHEN o.sinal_estoque = -1 THEN abs(i.quantidade) ELSE 0 END,
            o.sinal_estoque * i.quantidade,
            m.MOV_SIT, i.status_item
        FROM item_tamanho i
        JOIN src.raw_movimento m ON m.MOV_EMP = i.empresa_codigo AND m.MOV_FIL = i.filial_codigo AND m.MOV_COD = i.movimento_codigo
        JOIN dim_produto p ON p.empresa_codigo = i.empresa_codigo AND p.produto_codigo = i.produto_codigo AND p.tamanho_posicao = i.tamanho_posicao
        JOIN dim_filial f ON f.empresa_codigo = i.empresa_codigo AND f.filial_codigo = i.filial_codigo
        JOIN dim_operacao o ON o.empresa_codigo = m.MOV_EMP AND o.filial_codigo = m.MOV_FIL AND o.operacao_codigo = m.MOV_OPC
        LEFT JOIN dim_local l ON l.empresa_codigo = i.empresa_codigo AND l.filial_codigo = i.filial_codigo AND l.local_codigo = i.local_codigo
        JOIN dim_tempo t ON t.tempo_sk = CAST(replace(substr(m.MOV_DTE,1,10),'-','') AS INTEGER)
        WHERE COALESCE(m.MOV_SIT, '') <> 'C'
        """,
        (carga_sk,),
    )

    # 2) FatoEstoqueSnapshot (saldo comprovado na data de referência)
    conn.execute(
        """
        INSERT INTO fato_estoque_snapshot(
            tempo_sk, data_referencia, produto_sk, filial_sk, local_sk, carga_sk,
            quantidade_disponivel, quantidade_reservada
        )
        SELECT ?, ?, p.produto_sk, f.filial_sk, l.local_sk, ?, e.disponivel, e.reservado
        FROM estoque_tamanho e
        JOIN dim_produto p ON p.empresa_codigo = e.empresa_codigo AND p.produto_codigo = e.produto_codigo AND p.tamanho_posicao = e.tamanho_posicao
        JOIN dim_filial f ON f.empresa_codigo = e.empresa_codigo AND f.filial_codigo = e.filial_codigo
        LEFT JOIN dim_local l ON l.empresa_codigo = e.empresa_codigo AND l.filial_codigo = e.filial_codigo AND l.local_codigo = e.local_codigo
        """,
        (ref_tempo_sk, reference_date, carga_sk),
    )

    # 3) FatoProducao (ordens e entradas produtivas desdobradas por SKU)
    conn.execute(
        """
        INSERT INTO fato_producao(
            movimento_producao_codigo, ordem_codigo, item_producao_codigo, tempo_sk,
            produto_sk, filial_sk, carga_sk, quantidade_produzida, situacao
        )
        SELECT
            pr.movimento_producao_codigo, pr.ordem_codigo, pr.item_producao_codigo,
            CAST(replace(substr(pr.data_producao,1,10),'-','') AS INTEGER),
            p.produto_sk, f.filial_sk, ?, pr.quantidade, pr.situacao
        FROM producao_tamanho pr
        JOIN dim_produto p ON p.empresa_codigo = pr.empresa_codigo AND p.produto_codigo = pr.produto_codigo AND p.tamanho_posicao = pr.tamanho_posicao
        LEFT JOIN dim_filial f ON f.empresa_codigo = pr.empresa_codigo AND f.filial_codigo = pr.filial_codigo
        JOIN dim_tempo t ON t.tempo_sk = CAST(replace(substr(pr.data_producao,1,10),'-','') AS INTEGER)
        """,
        (carga_sk,),
    )

    # 4) FatoClimaDiario (integração INMET x DimFilial x DimTempo)
    conn.execute(
        """
        INSERT INTO fato_clima_diario(
            tempo_sk, filial_sk, carga_sk, estacao_cod,
            temp_media, temp_max, temp_min, chuva_total_mm, umidade_relativa_media, vento_velocidade_media
        )
        SELECT
            t.tempo_sk, f.filial_sk, ?, c.estacao_cod,
            c.temp_media, c.temp_max, c.temp_min, c.chuva_total_mm, c.umidade_relativa_media, c.vento_velocidade_media
        FROM src.ext_inmet_clima_diario c
        JOIN dim_tempo t ON t.data = substr(c.data, 1, 10)
        JOIN dim_filial f ON f.estacao_inmet = c.estacao_cod
        """,
        (carga_sk,),
    )

    # 5) FatoMercadoPMC (integração IBGE/SIDRA Tabela 8882 x DimTempo)
    conn.execute(
        """
        INSERT INTO fato_mercado_pmc(
            tempo_sk, carga_sk, territorio_nivel, territorio_cod, territorio_nome,
            atividade, indicador, variavel, valor_indice
        )
        SELECT
            t.tempo_sk, ?, p.territorio_nivel, p.territorio_cod, p.territorio_nome,
            p.atividade, p.indicador, p.variavel, p.valor
        FROM src.ext_ibge_pmc p
        JOIN dim_tempo t ON t.data = p.ano_mes || '-01'
        """,
        (carga_sk,),
    )


def validation(conn: sqlite3.Connection, carga_sk: int, out: Path) -> dict:
    fk_violations = len(conn.execute("PRAGMA foreign_key_check").fetchall())
    rules = {
        "itens_com_data_invalida": "SELECT COUNT(*) FROM src.raw_movimentoitens i LEFT JOIN src.raw_movimento m ON m.MOV_EMP=i.MOI_EMP AND m.MOV_FIL=i.MOI_FIL AND m.MOV_COD=i.MOI_MOV WHERE m.MOV_COD IS NULL OR date(substr(m.MOV_DTE,1,10)) IS NULL",
        "movimentos_cancelados_excluidos": "SELECT COUNT(*) FROM src.raw_movimento WHERE MOV_SIT='C'",
        "itens_sem_sku_no_dw": "SELECT COUNT(*) FROM item_tamanho i LEFT JOIN dim_produto p ON p.empresa_codigo=i.empresa_codigo AND p.produto_codigo=i.produto_codigo AND p.tamanho_posicao=i.tamanho_posicao WHERE p.produto_sk IS NULL",
        "fatos_movimento_carregados": "SELECT COUNT(*) FROM fato_movimento_estoque",
        "fatos_snapshot_carregados": "SELECT COUNT(*) FROM fato_estoque_snapshot",
        "fatos_producao_carregados": "SELECT COUNT(*) FROM fato_producao",
        "fatos_clima_carregados": "SELECT COUNT(*) FROM fato_clima_diario",
        "fatos_pmc_carregados": "SELECT COUNT(*) FROM fato_mercado_pmc",
        "dim_produto_sku": "SELECT COUNT(*) FROM dim_produto",
        "dim_produto_completos": "SELECT COUNT(*) FROM dim_produto WHERE cadastro_completo = 1",
        "dim_produto_incompletos": "SELECT COUNT(*) FROM dim_produto WHERE cadastro_completo = 0",
        "dim_filial": "SELECT COUNT(*) FROM dim_filial",
        "dim_tempo": "SELECT COUNT(*) FROM dim_tempo",
    }
    result = {name: conn.execute(query).fetchone()[0] for name, query in rules.items()}
    result["foreign_key_violations"] = fk_violations
    for name, amount in result.items():
        conn.execute(
            "INSERT INTO fato_qualidade_etl(carga_sk,regra,quantidade_registros,detalhe) VALUES(?,?,?,?)",
            (carga_sk, name, amount, "Validação automática da Entrega 2 (Modelo Estrela Puro)"),
        )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=ROOT / "database" / "tcc_demanda_25_10.db", help="SQLite com tabelas raw_* e ext_*")
    parser.add_argument("--target", type=Path, default=ROOT / "output" / "entrega2_dw_estrela.db")
    parser.add_argument("--validation", type=Path, default=ROOT / "output" / "entrega2_validacao.json")
    parser.add_argument("--reference-date", default="2026-10-25", help="Data do snapshot de estoque (AAAA-MM-DD)")
    parser.add_argument("--replace", action="store_true")
    args = parser.parse_args()

    if not args.source.is_file():
        raise SystemExit(f"Banco de origem não encontrado: {args.source}")
    if args.target.exists() and not args.replace:
        raise SystemExit(f"Destino já existe: {args.target}. Use --replace para recriar.")

    args.target.parent.mkdir(parents=True, exist_ok=True)
    if args.target.exists():
        args.target.unlink()

    with sqlite3.connect(args.target) as conn:
        conn.execute("ATTACH DATABASE ? AS src", (str(args.source.resolve()),))
        conn.executescript(SCHEMA.read_text(encoding="utf-8"))
        build_dimensions(conn)
        build_time(conn, args.reference_date)
        conn.execute(
            "INSERT INTO dim_carga(fonte,arquivo_origem,carregado_em,observacao) VALUES(?,?,?,?)",
            (
                "ERP SQLite + INMET + IBGE",
                args.source.name,
                datetime.now().isoformat(timespec="seconds"),
                "Carga reexecutável da Entrega 2 em Modelo Estrela Puro",
            ),
        )
        carga_sk = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        load_facts(conn, carga_sk, args.reference_date)
        result = validation(conn, carga_sk, args.validation)
        conn.commit()
        if result["itens_sem_sku_no_dw"] or result["foreign_key_violations"]:
            raise RuntimeError("Falha de integridade no DW; consultar output/entrega2_validacao.json.")
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
