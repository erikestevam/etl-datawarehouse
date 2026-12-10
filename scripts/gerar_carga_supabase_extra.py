#!/usr/bin/env python3
"""
Gera lotes SQL para as 5 tabelas complementares do BI no Supabase:
  1. bi_previsao_mensal   (Historico 2024-04..2026-09 + Previsao Out/Nov/Dez 2026)
  2. bi_previsao_metricas (Metricas de backtest H1..H4 do estudo XGBoost vs RF)
  3. bi_previsao_shap     (Importancia SHAP das variaveis)
  4. bi_vendas_mix        (Vendas varejo por ano, filial, UF e colecao)
  5. bi_vendas_grade      (Vendas varejo por ano, grupo de produto e tamanho)
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import sqlite3
from collections import defaultdict
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from xgboost import XGBRegressor

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DW = ROOT / "output" / "entrega2_dw_estrela.db"
METRICS_JSON = (
    ROOT
    / "output"
    / "comparacao_xgboost_random_forest"
    / "metricas_comparativas.json"
)
SHAP_CSV = (
    ROOT
    / "output"
    / "comparacao_xgboost_random_forest"
    / "feature_importance_shap.csv"
)


def sql_val(v) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, (int, np.integer)):
        return str(int(v))
    if isinstance(v, (float, np.floating)):
        if math.isnan(float(v)) or math.isinf(float(v)):
            return "NULL"
        return str(round(float(v), 2))
    s = str(v).replace("'", "''")
    return f"'{s}'"


def write_batches(
    out_dir: Path,
    prefix: str,
    table: str,
    columns: list[str],
    rows: list[tuple],
    batch_size: int = 350,
) -> list[Path]:
    files: list[Path] = []
    col_str = ", ".join(columns)
    for idx in range(0, max(1, len(rows)), batch_size):
        chunk = rows[idx : idx + batch_size]
        if not chunk:
            continue
        part = idx // batch_size + 1
        path = out_dir / f"{prefix}_{part:02d}.sql"
        lines = [f"INSERT INTO public.{table} ({col_str}) VALUES"]
        for i, row in enumerate(chunk):
            vals = ", ".join(sql_val(x) for x in row)
            sep = ";" if i == len(chunk) - 1 else ","
            lines.append(f"({vals}){sep}")
        path.write_text("\n".join(lines), encoding="utf-8")
        files.append(path)
    return files


def add_months(ano_mes: str, delta: int) -> str:
    ano, mes = map(int, ano_mes.split("-"))
    total = ano * 12 + (mes - 1) + delta
    return f"{total // 12:04d}-{(total % 12) + 1:02d}"


def build_monthly_features(
    history_map: dict[str, float],
    ano_mes: str,
    filial_codigo: int,
    store_avg: float,
) -> list[float]:
    _, mes_str = ano_mes.split("-")
    mes = int(mes_str)
    lag_1 = history_map.get(add_months(ano_mes, -1), store_avg)
    lag_2 = history_map.get(add_months(ano_mes, -2), lag_1)
    lag_3 = history_map.get(add_months(ano_mes, -3), lag_2)
    lag_12 = history_map.get(add_months(ano_mes, -12), store_avg)
    rolling_3 = float(np.mean([lag_1, lag_2, lag_3]))
    sin_mes = math.sin(2.0 * math.pi * mes / 12.0)
    cos_mes = math.cos(2.0 * math.pi * mes / 12.0)
    return [
        float(filial_codigo),
        float(store_avg),
        float(mes),
        sin_mes,
        cos_mes,
        float(lag_1),
        float(lag_2),
        float(lag_3),
        float(lag_12),
        rolling_3,
    ]


def generate_forecasts(cur: sqlite3.Cursor) -> list[tuple]:
    """Treina XGBoost e Random Forest na serie mensal real das 5 lojas (2024-04..2026-09)
    e projeta Out, Nov e Dez/2026 de forma recursiva com reconciliacao bottom-up."""
    raw = cur.execute(
        """
        SELECT f.filial_codigo, f.nome, t.ano_mes, SUM(fm.quantidade_saida) AS vendas
        FROM fato_movimento_estoque fm
        JOIN dim_tempo t ON t.tempo_sk = fm.tempo_sk
        JOIN dim_filial f ON f.filial_sk = fm.filial_sk
        JOIN dim_operacao o ON o.operacao_sk = fm.operacao_sk
        WHERE f.filial_codigo != 1
          AND o.classificacao = 'VENDA'
          AND t.ano_mes <= '2026-09'
        GROUP BY 1, 2, 3
        ORDER BY 1, 3
        """
    ).fetchall()

    stores: dict[int, str] = {}
    series: dict[int, dict[str, float]] = defaultdict(dict)
    all_months_set: set[str] = set()
    for cod, nome, am, vendas in raw:
        stores[int(cod)] = nome
        series[int(cod)][am] = float(vendas)
        all_months_set.add(am)

    hist_months = sorted(all_months_set)
    forecast_months = ["2026-10", "2026-11", "2026-12"]

    store_avgs = {
        cod: float(np.mean(list(series[cod].values()))) for cod in sorted(stores)
    }

    X_train: list[list[float]] = []
    y_train: list[float] = []
    train_meta: list[tuple[int, str]] = []

    for cod in sorted(stores):
        for idx, am in enumerate(hist_months):
            if idx < 3:
                continue
            feats = build_monthly_features(series[cod], am, cod, store_avgs[cod])
            X_train.append(feats)
            y_train.append(series[cod][am])
            train_meta.append((cod, am))

    X_arr = np.array(X_train, dtype=float)
    y_arr = np.array(y_train, dtype=float)

    xgb_model = XGBRegressor(
        n_estimators=120,
        max_depth=3,
        learning_rate=0.08,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
    )
    xgb_model.fit(X_arr, y_arr)

    rf_model = RandomForestRegressor(
        n_estimators=200,
        max_depth=5,
        min_samples_leaf=2,
        random_state=42,
    )
    rf_model.fit(X_arr, y_arr)

    # Predicoes por loja (historico + previsao recursiva 3 passos)
    store_results: dict[tuple[int, str], dict] = {}
    for cod in sorted(stores):
        hist_xgb = dict(series[cod])
        hist_rf = dict(series[cod])
        hist_mm = dict(series[cod])

        # Historico
        for am in hist_months:
            real_v = series[cod].get(am, 0.0)
            feats = np.array(
                [build_monthly_features(series[cod], am, cod, store_avgs[cod])],
                dtype=float,
            )
            p_xgb = max(0.0, float(xgb_model.predict(feats)[0]))
            p_rf = max(0.0, float(rf_model.predict(feats)[0]))
            lags_mm = [
                series[cod].get(add_months(am, -k))
                for k in range(1, 7)
                if add_months(am, -k) in series[cod]
            ]
            p_mm = float(np.mean(lags_mm)) if lags_mm else real_v
            store_results[(cod, am)] = {
                "tipo": "HISTORICO",
                "real": real_v,
                "xgb": p_xgb,
                "rf": p_rf,
                "mm": p_mm,
            }

        # Previsao recursiva Out, Nov, Dez/2026
        for am in forecast_months:
            f_xgb = np.array(
                [build_monthly_features(hist_xgb, am, cod, store_avgs[cod])],
                dtype=float,
            )
            f_rf = np.array(
                [build_monthly_features(hist_rf, am, cod, store_avgs[cod])],
                dtype=float,
            )
            p_xgb = max(0.0, float(xgb_model.predict(f_xgb)[0]))
            p_rf = max(0.0, float(rf_model.predict(f_rf)[0]))
            lags_mm = [hist_mm[add_months(am, -k)] for k in range(1, 7) if add_months(am, -k) in hist_mm]
            p_mm = float(np.mean(lags_mm)) if lags_mm else store_avgs[cod]

            hist_xgb[am] = p_xgb
            hist_rf[am] = p_rf
            hist_mm[am] = p_mm

            store_results[(cod, am)] = {
                "tipo": "PREVISAO",
                "real": None,
                "xgb": p_xgb,
                "rf": p_rf,
                "mm": p_mm,
            }

    # Consolidacao bottom-up em lista final (Total Varejo + 5 lojas)
    output_rows: list[tuple] = []
    all_timeline = hist_months + forecast_months
    for am in all_timeline:
        tipo = "PREVISAO" if am in forecast_months else "HISTORICO"
        tot_real = 0.0 if tipo == "HISTORICO" else None
        tot_xgb = 0.0
        tot_rf = 0.0
        tot_mm = 0.0
        for cod in sorted(stores):
            rec = store_results[(cod, am)]
            if tot_real is not None and rec["real"] is not None:
                tot_real += rec["real"]
            tot_xgb += rec["xgb"]
            tot_rf += rec["rf"]
            tot_mm += rec["mm"]
            output_rows.append(
                (
                    am,
                    rec["tipo"],
                    stores[cod],
                    None if rec["real"] is None else round(rec["real"], 1),
                    round(rec["xgb"], 1),
                    round(rec["rf"], 1),
                    round(rec["mm"], 1),
                )
            )
        output_rows.append(
            (
                am,
                tipo,
                "Total Varejo (5 Lojas)",
                None if tot_real is None else round(tot_real, 1),
                round(tot_xgb, 1),
                round(tot_rf, 1),
                round(tot_mm, 1),
            )
        )

    return output_rows


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dw", default=str(DEFAULT_DW))
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(args.dw)
    cur = conn.cursor()

    # 1. bi_previsao_mensal
    prev_rows = generate_forecasts(cur)
    files_prev = write_batches(
        out_dir,
        "extra_01_prev_mensal",
        "bi_previsao_mensal",
        [
            "ano_mes",
            "tipo",
            "filial_nome",
            "real_vendas",
            "pred_xgboost",
            "pred_random_forest",
            "pred_media_movel",
        ],
        prev_rows,
        batch_size=300,
    )

    # 2. bi_previsao_metricas
    with METRICS_JSON.open(encoding="utf-8") as f:
        metricas_json = json.load(f)
    metricas_rows = [
        (
            m["nivel"],
            int(m["horizonte"]),
            round(float(m["teste"]["xgboost"]["wmape_percent"]), 2),
            round(float(m["teste"]["random_forest"]["wmape_percent"]), 2),
            round(float(m["teste"]["media_movel_8"]["wmape_percent"]), 2),
            round(float(m["teste"]["xgboost"]["mae"]), 2),
            round(float(m["teste"]["random_forest"]["mae"]), 2),
            round(float(m["teste"]["xgboost"]["bias_percent"]), 2),
            round(float(m["teste"]["random_forest"]["bias_percent"]), 2),
        )
        for m in metricas_json
    ]
    files_met = write_batches(
        out_dir,
        "extra_02_prev_metricas",
        "bi_previsao_metricas",
        [
            "nivel",
            "horizonte",
            "wmape_xgb",
            "wmape_rf",
            "wmape_mm8",
            "mae_xgb",
            "mae_rf",
            "bias_xgb",
            "bias_rf",
        ],
        metricas_rows,
        batch_size=100,
    )

    # 3. bi_previsao_shap
    with SHAP_CSV.open(encoding="utf-8") as f:
        shap_rows = [
            (r["feature"], round(float(r["mean_abs_shap"]), 4))
            for r in csv.DictReader(f)
        ]
    files_shap = write_batches(
        out_dir,
        "extra_03_prev_shap",
        "bi_previsao_shap",
        ["feature", "mean_abs_shap"],
        shap_rows,
        batch_size=100,
    )

    # 4. bi_vendas_mix
    mix_rows = cur.execute(
        """
        SELECT t.ano,
               f.filial_codigo,
               f.nome,
               COALESCE(f.uf, 'NI'),
               COALESCE(p.colecao_nome, 'NAO INFORMADO'),
               SUM(CASE WHEN o.classificacao = 'VENDA' THEN fm.quantidade_saida ELSE 0 END) AS vendas_brutas,
               SUM(CASE WHEN o.classificacao = 'DEVOLUCAO_VENDA' THEN fm.quantidade_entrada ELSE 0 END) AS devolucoes,
               SUM(CASE WHEN o.classificacao = 'VENDA' THEN fm.quantidade_saida
                        WHEN o.classificacao = 'DEVOLUCAO_VENDA' THEN -fm.quantidade_entrada
                        ELSE 0 END) AS demanda_liquida
        FROM fato_movimento_estoque fm
        JOIN dim_tempo t ON t.tempo_sk = fm.tempo_sk
        JOIN dim_filial f ON f.filial_sk = fm.filial_sk
        JOIN dim_produto p ON p.produto_sk = fm.produto_sk
        JOIN dim_operacao o ON o.operacao_sk = fm.operacao_sk
        WHERE f.filial_codigo != 1
          AND o.classificacao IN ('VENDA', 'DEVOLUCAO_VENDA')
        GROUP BY 1, 2, 3, 4, 5
        ORDER BY 1, 2, 6 DESC
        """
    ).fetchall()
    files_mix = write_batches(
        out_dir,
        "extra_04_vendas_mix",
        "bi_vendas_mix",
        [
            "ano",
            "filial_codigo",
            "filial_nome",
            "uf",
            "colecao_nome",
            "vendas_brutas",
            "devolucoes",
            "demanda_liquida",
        ],
        mix_rows,
        batch_size=260,
    )

    # 5. bi_vendas_grade
    grade_rows = cur.execute(
        """
        SELECT t.ano,
               COALESCE(p.grupo_nome, 'NAO INFORMADO'),
               COALESCE(p.tamanho_nome, 'NI'),
               SUM(CASE WHEN o.classificacao = 'VENDA' THEN fm.quantidade_saida ELSE 0 END) AS vendas_brutas,
               SUM(CASE WHEN o.classificacao = 'DEVOLUCAO_VENDA' THEN fm.quantidade_entrada ELSE 0 END) AS devolucoes,
               SUM(CASE WHEN o.classificacao = 'VENDA' THEN fm.quantidade_saida
                        WHEN o.classificacao = 'DEVOLUCAO_VENDA' THEN -fm.quantidade_entrada
                        ELSE 0 END) AS demanda_liquida
        FROM fato_movimento_estoque fm
        JOIN dim_tempo t ON t.tempo_sk = fm.tempo_sk
        JOIN dim_filial f ON f.filial_sk = fm.filial_sk
        JOIN dim_produto p ON p.produto_sk = fm.produto_sk
        JOIN dim_operacao o ON o.operacao_sk = fm.operacao_sk
        WHERE f.filial_codigo != 1
          AND o.classificacao IN ('VENDA', 'DEVOLUCAO_VENDA')
        GROUP BY 1, 2, 3
        ORDER BY 1, 4 DESC
        """
    ).fetchall()
    files_grade = write_batches(
        out_dir,
        "extra_05_vendas_grade",
        "bi_vendas_grade",
        [
            "ano",
            "grupo_nome",
            "tamanho_nome",
            "vendas_brutas",
            "devolucoes",
            "demanda_liquida",
        ],
        grade_rows,
        batch_size=320,
    )

    print("Counts:", {
        "bi_previsao_mensal": len(prev_rows),
        "bi_previsao_metricas": len(metricas_rows),
        "bi_previsao_shap": len(shap_rows),
        "bi_vendas_mix": len(mix_rows),
        "bi_vendas_grade": len(grade_rows),
    })
    for f in files_prev + files_met + files_shap + files_mix + files_grade:
        print(f"Wrote {f.name}: {f.stat().st_size / 1024:.1f} KB")

    # Resumo Out/Nov/Dez 2026 Total Varejo
    for r in prev_rows:
        if r[2] == "Total Varejo (5 Lojas)" and r[1] == "PREVISAO":
            print("Forecast", r[0], "XGB:", r[4], "RF:", r[5], "MM6:", r[6])


if __name__ == "__main__":
    main()
