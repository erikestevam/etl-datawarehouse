# Dados Analíticos Limpos (`csv_bi/`)

Esta pasta contém as versões em **CSV (UTF-8, padrão RFC-4180)** das 13 tabelas analíticas servidas no Supabase e consumidas pelo dashboard, mantendo exatamente as mesmas colunas dos scripts SQL de carga ([gerar_carga_supabase.py](../scripts/gerar_carga_supabase.py) e [gerar_carga_supabase_extra.py](../scripts/gerar_carga_supabase_extra.py)).

| Arquivo | Registros | Colunas (idênticas aos `.sql`) |
| --- | ---: | --- |
| `bi_filiais.csv` | 6 | `filial_sk`, `empresa_codigo`, `filial_codigo`, `nome`, `tipo`, `situacao`, `municipio`, `uf`, `codigo_ibge`, `latitude`, `longitude`, `estacao_inmet`, `estacao_inmet_nome`, `distancia_estacao_km` |
| `bi_qualidade_carga.csv` | 14 | `qualidade_fato_sk`, `carga_sk`, `fonte`, `arquivo_origem`, `carregado_em`, `regra`, `quantidade_registros`, `detalhe` |
| `bi_cadastros_resumo.csv` | 814 | `colecao_nome`, `grupo_nome`, `situacao`, `cadastro_completo`, `atributos_ausentes`, `total_skus`, `produtos_distintos` |
| `bi_cadastros_incompletos.csv` | 697 | `produto_sk`, `produto_codigo`, `tamanho_posicao`, `produto_nome`, `modelo_nome`, `colecao_nome`, `grupo_nome`, `cor_nome`, `grade_nome`, `tamanho_nome`, `situacao`, `atributos_ausentes` |
| `bi_producao_mensal.csv` | 426 | `ano`, `mes`, `ano_mes`, `filial_nome`, `colecao_nome`, `grupo_nome`, `total_ordens`, `produtos_distintos`, `quantidade_produzida` |
| `bi_estoque_geografia.csv` | 206 | `data_referencia`, `filial_codigo`, `filial_nome`, `filial_tipo`, `municipio`, `uf`, `latitude`, `longitude`, `estacao_inmet`, `local_nome`, `colecao_nome`, `grupo_nome`, `skus_com_saldo`, `saldo_disponivel`, `saldo_reservado` |
| `bi_demanda_clima.csv` | 186 | `data`, `ano`, `mes`, `ano_mes`, `filial_codigo`, `filial_nome`, `municipio`, `uf`, `vendas_brutas`, `devolucoes`, `demanda_liquida`, `temp_media`, `temp_max`, `temp_min`, `chuva_total_mm`, `umidade_relativa_media` |
| `bi_movimentos_mensal.csv` | 1.165 | `ano`, `mes`, `ano_mes`, `filial_codigo`, `filial_nome`, `uf`, `classificacao`, `sinal_estoque`, `colecao_nome`, `total_movimentos`, `documentos_distintos`, `quantidade_entrada`, `quantidade_saida`, `quantidade_assinada` |
| `bi_previsao_mensal.csv` | 198 | `ano_mes`, `tipo`, `filial_nome`, `real_vendas`, `pred_xgboost`, `pred_random_forest`, `pred_media_movel` |
| `bi_previsao_metricas.csv` | 12 | `nivel`, `horizonte`, `wmape_xgb`, `wmape_rf`, `wmape_mm8`, `mae_xgb`, `mae_rf`, `bias_xgb`, `bias_rf` |
| `bi_previsao_shap.csv` | 21 | `feature`, `mean_abs_shap` |
| `bi_vendas_mix.csv` | 493 | `ano`, `filial_codigo`, `filial_nome`, `uf`, `colecao_nome`, `vendas_brutas`, `devolucoes`, `demanda_liquida` |
| `bi_vendas_grade.csv` | 1.218 | `ano`, `grupo_nome`, `tamanho_nome`, `vendas_brutas`, `devolucoes`, `demanda_liquida` |
