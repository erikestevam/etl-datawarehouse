#!/usr/bin/env python3
"""Extrai visões e agregações do DW SQLite (entrega2_dw_estrela.db) em lotes SQL
compactos compatíveis com PostgreSQL/Supabase para carga idempotente das 8 tabelas BI.
"""
from __future__ import annotations

import argparse
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DW = ROOT / "output" / "entrega2_dw_estrela.db"


def sql_lit(val) -> str:
    if val is None:
        return "NULL"
    if isinstance(val, bool):
        return "TRUE" if val else "FALSE"
    if isinstance(val, int):
        return str(val)
    if isinstance(val, float):
        return str(round(val, 4))
    s = str(val).replace("'", "''").replace("\x00", "")
    return f"'{s}'"


def chunk_inserts(table: str, cols: list[str], rows: list[tuple], batch_size: int = 500) -> list[str]:
    if not rows:
        return []
    col_list = ",".join(cols)
    chunks: list[str] = []
    for start in range(0, len(rows), batch_size):
        slice_rows = rows[start : start + batch_size]
        values_sql = ",\n".join(
            "(" + ",".join(sql_lit(v) for v in row) + ")" for row in slice_rows
        )
        chunks.append(f"INSERT INTO public.{table} ({col_list}) VALUES\n{values_sql};")
    return chunks


def extract_batches(dw_path: Path, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("batch_*.sql"):
        old.unlink()

    con = sqlite3.connect(str(dw_path))
    cur = con.cursor()

    # 1. bi_filiais (6 linhas)
    r_filiais = cur.execute(
        """
        SELECT filial_sk, empresa_codigo, filial_codigo, COALESCE(nome, 'FILIAL'),
               tipo, situacao, municipio, uf, codigo_ibge, latitude, longitude,
               estacao_inmet, estacao_inmet_nome, distancia_estacao_km
        FROM dim_filial
        ORDER BY filial_codigo
        """
    ).fetchall()

    # 2. bi_qualidade_carga (14 linhas)
    r_qual = cur.execute(
        """
        SELECT q.qualidade_fato_sk, q.carga_sk, c.fonte, c.arquivo_origem,
               c.carregado_em, q.regra, q.quantidade_registros, q.detalhe
        FROM fato_qualidade_etl q
        JOIN dim_carga c ON c.carga_sk = q.carga_sk
        ORDER BY q.qualidade_fato_sk
        """
    ).fetchall()

    # 3. bi_cadastros_resumo (814 linhas)
    r_cad_res = cur.execute(
        """
        SELECT COALESCE(colecao_nome, 'NAO INFORMADO') AS colecao_nome,
               COALESCE(grupo_nome, 'NAO INFORMADO') AS grupo_nome,
               COALESCE(situacao, 'NI') AS situacao,
               cadastro_completo,
               atributos_ausentes,
               COUNT(*) AS total_skus,
               COUNT(DISTINCT produto_codigo) AS produtos_distintos
        FROM dim_produto
        GROUP BY 1, 2, 3, 4, 5
        ORDER BY total_skus DESC
        """
    ).fetchall()

    # 4. bi_cadastros_incompletos (697 linhas)
    r_cad_inc = cur.execute(
        """
        SELECT produto_sk, produto_codigo, tamanho_posicao, produto_nome,
               modelo_nome, colecao_nome, grupo_nome, cor_nome,
               grade_nome, tamanho_nome, situacao,
               COALESCE(atributos_ausentes, '') AS atributos_ausentes
        FROM dim_produto
        WHERE cadastro_completo = 0
        ORDER BY produto_codigo, tamanho_posicao
        """
    ).fetchall()

    # 5. bi_producao_mensal (entradas reais de producao acabada: PRODUCAO_ENTRADA)
    r_prod = cur.execute(
        """
        SELECT t.ano, t.mes, t.ano_mes,
               COALESCE(f.nome, 'Matriz / Fábrica') AS filial_nome,
               COALESCE(p.colecao_nome, 'NAO INFORMADO') AS colecao_nome,
               COALESCE(p.grupo_nome, 'NAO INFORMADO') AS grupo_nome,
               COUNT(*) AS total_ordens,
               COUNT(DISTINCT p.produto_codigo) AS produtos_distintos,
               SUM(fm.quantidade_entrada) AS quantidade_produzida
        FROM fato_movimento_estoque fm
        JOIN dim_tempo t ON t.tempo_sk = fm.tempo_sk
        JOIN dim_produto p ON p.produto_sk = fm.produto_sk
        JOIN dim_operacao o ON o.operacao_sk = fm.operacao_sk
        LEFT JOIN dim_filial f ON f.filial_sk = fm.filial_sk
        WHERE o.classificacao = 'PRODUCAO_ENTRADA'
        GROUP BY 1, 2, 3, 4, 5, 6
        ORDER BY t.ano, t.mes
        """
    ).fetchall()

    # 6. bi_estoque_geografia (206 linhas: por filial, local e colecao)
    r_est = cur.execute(
        """
        SELECT fs.data_referencia, f.filial_codigo, COALESCE(f.nome, 'FILIAL'),
               COALESCE(f.tipo, 'NI'), COALESCE(f.municipio, 'NI'), COALESCE(f.uf, 'NI'),
               f.latitude, f.longitude, f.estacao_inmet,
               COALESCE(l.nome, 'PADRAO') AS local_nome,
               COALESCE(p.colecao_nome, 'NAO INFORMADO') AS colecao_nome,
               'GERAL' AS grupo_nome,
               COUNT(DISTINCT fs.produto_sk) AS skus_com_saldo,
               SUM(fs.quantidade_disponivel) AS saldo_disponivel,
               SUM(fs.quantidade_reservada) AS saldo_reservado
        FROM fato_estoque_snapshot fs
        JOIN dim_filial f ON f.filial_sk = fs.filial_sk
        JOIN dim_produto p ON p.produto_sk = fs.produto_sk
        LEFT JOIN dim_local l ON l.local_sk = fs.local_sk
        GROUP BY 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11
        ORDER BY f.filial_codigo, local_nome
        """
    ).fetchall()

    # 7. bi_demanda_clima (agregado mensal por filial - 186 linhas limpas para graficos)
    r_clima = cur.execute(
        """
        SELECT MIN(data) AS data, ano, mes, ano_mes, filial_codigo, COALESCE(filial_nome, 'FILIAL'),
               COALESCE(municipio, 'NI'), COALESCE(uf, 'NI'),
               SUM(vendas_brutas), SUM(devolucoes), SUM(demanda_liquida),
               AVG(temp_media), MAX(temp_max), MIN(temp_min),
               SUM(chuva_total_mm), AVG(umidade_relativa_media)
        FROM vw_demanda_clima_diaria
        GROUP BY ano, mes, ano_mes, filial_codigo, filial_nome, municipio, uf
        ORDER BY ano, mes, filial_codigo
        """
    ).fetchall()

    # 8. bi_movimentos_mensal (1165 linhas por ano, mes, filial, uf, classificacao)
    r_mov = cur.execute(
        """
        SELECT t.ano, t.mes, t.ano_mes, f.filial_codigo, COALESCE(f.nome, 'FILIAL'),
               COALESCE(f.uf, 'NI'), o.classificacao, o.sinal_estoque,
               'TODAS' AS colecao_nome,
               COUNT(DISTINCT fm.movimento_codigo) AS total_movimentos,
               COUNT(DISTINCT NULLIF(TRIM(fm.documento), '')) AS documentos_distintos,
               SUM(fm.quantidade_entrada) AS quantidade_entrada,
               SUM(fm.quantidade_saida) AS quantidade_saida,
               SUM(fm.quantidade_assinada) AS quantidade_assinada
        FROM fato_movimento_estoque fm
        JOIN dim_tempo t ON t.tempo_sk = fm.tempo_sk
        JOIN dim_filial f ON f.filial_sk = fm.filial_sk
        JOIN dim_operacao o ON o.operacao_sk = fm.operacao_sk
        GROUP BY 1, 2, 3, 4, 5, 6, 7, 8
        ORDER BY t.ano, t.mes, f.filial_codigo
        """
    ).fetchall()

    con.close()

    files_to_write: list[tuple[str, str]] = []

    b1 = (
        chunk_inserts("bi_filiais", [
            "filial_sk", "empresa_codigo", "filial_codigo", "nome", "tipo", "situacao",
            "municipio", "uf", "codigo_ibge", "latitude", "longitude",
            "estacao_inmet", "estacao_inmet_nome", "distancia_estacao_km"
        ], r_filiais, 100)
        + chunk_inserts("bi_qualidade_carga", [
            "qualidade_fato_sk", "carga_sk", "fonte", "arquivo_origem",
            "carregado_em", "regra", "quantidade_registros", "detalhe"
        ], r_qual, 100)
        + chunk_inserts("bi_demanda_clima", [
            "data", "ano", "mes", "ano_mes", "filial_codigo", "filial_nome", "municipio", "uf",
            "vendas_brutas", "devolucoes", "demanda_liquida",
            "temp_media", "temp_max", "temp_min", "chuva_total_mm", "umidade_relativa_media"
        ], r_clima, 250)
    )
    files_to_write.append(("batch_01_base_clima.sql", "\n\n".join(b1)))

    files_to_write.append((
        "batch_02_estoque.sql",
        "\n\n".join(chunk_inserts("bi_estoque_geografia", [
            "data_referencia", "filial_codigo", "filial_nome", "filial_tipo", "municipio", "uf",
            "latitude", "longitude", "estacao_inmet", "local_nome", "colecao_nome", "grupo_nome",
            "skus_com_saldo", "saldo_disponivel", "saldo_reservado"
        ], r_est, 300))
    ))

    for i, chk in enumerate(chunk_inserts("bi_cadastros_resumo", [
        "colecao_nome", "grupo_nome", "situacao", "cadastro_completo",
        "atributos_ausentes", "total_skus", "produtos_distintos"
    ], r_cad_res, 450), 1):
        files_to_write.append((f"batch_03_resumo_{i:02d}.sql", chk))

    for i, chk in enumerate(chunk_inserts("bi_cadastros_incompletos", [
        "produto_sk", "produto_codigo", "tamanho_posicao", "produto_nome",
        "modelo_nome", "colecao_nome", "grupo_nome", "cor_nome",
        "grade_nome", "tamanho_nome", "situacao", "atributos_ausentes"
    ], r_cad_inc, 240), 1):
        files_to_write.append((f"batch_04_incompletos_{i:02d}.sql", chk))

    for i, chk in enumerate(chunk_inserts("bi_producao_mensal", [
        "ano", "mes", "ano_mes", "filial_nome", "colecao_nome", "grupo_nome",
        "total_ordens", "produtos_distintos", "quantidade_produzida"
    ], r_prod, 350), 1):
        files_to_write.append((f"batch_05_producao_{i:02d}.sql", chk))

    for i, chk in enumerate(chunk_inserts("bi_movimentos_mensal", [
        "ano", "mes", "ano_mes", "filial_codigo", "filial_nome", "uf", "classificacao", "sinal_estoque",
        "colecao_nome", "total_movimentos", "documentos_distintos",
        "quantidade_entrada", "quantidade_saida", "quantidade_assinada"
    ], r_mov, 400), 1):
        files_to_write.append((f"batch_06_movimentos_{i:02d}.sql", chk))

    for fname, content in files_to_write:
        fpath = out_dir / fname
        fpath.write_text(content, encoding="utf-8")
        print(f"Wrote {fname}: {len(content.encode('utf-8')) / 1024:.1f} KB")

    print("Counts:", {
        "bi_filiais": len(r_filiais),
        "bi_qualidade_carga": len(r_qual),
        "bi_cadastros_resumo": len(r_cad_res),
        "bi_cadastros_incompletos": len(r_cad_inc),
        "bi_producao_mensal": len(r_prod),
        "bi_estoque_geografia": len(r_est),
        "bi_demanda_clima": len(r_clima),
        "bi_movimentos_mensal": len(r_mov),
    })


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dw", type=Path, default=DEFAULT_DW)
    parser.add_argument("--out-dir", type=Path, required=True)
    args = parser.parse_args()
    extract_batches(args.dw, args.out_dir)
