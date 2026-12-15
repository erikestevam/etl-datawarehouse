# Exemplos de Transformações do ETL (Antes e Depois)

> Todos os identificadores e valores abaixo são **fictícios** para preservar a confidencialidade dos dados comerciais da empresa.

---

## 1. Desdobramento horizontal da grade (`Q01`–`Q14` → linhas por SKU)

**Antes (`raw_movimentoitens` no ERP):** cada linha concentra até 14 tamanhos em colunas separadas.

| MOI_COD | MOI_PRO | MOI_OPC | MOI_Q01 (P) | MOI_Q02 (M) | MOI_Q03 (G) |
|---:|---:|---:|---:|---:|---:|
| 9001 | 120 | 5 (Venda Loja) | 2 | 0 | 1 |

**Depois (`fato_movimento_estoque` no DW):** gera uma linha por posição de tamanho com quantidade diferente de zero, descartando `Q02 = 0` e aplicando o sinal físico da operação.

| movimento_item_codigo | produto_sk | operacao_sk | classificacao | quantidade_entrada | quantidade_saida | quantidade_assinada |
|---:|---:|---:|---|---:|---:|---:|
| 9001 | 501 (120-P) | 15 | `VENDA` | 0 | 2 | -2 |
| 9001 | 503 (120-G) | 15 | `VENDA` | 0 | 1 | -1 |

---

## 2. Unificação Produto + Variante em `dim_produto` (Modelo Estrela Puro)

**Antes (ERP normalizado + código de barras separado):** os atributos ficavam divididos entre `raw_produto`, `raw_modelo`, `raw_colecao`, `raw_grupo`, `raw_cor`, `raw_grade` e `raw_codigobarras`.

**Depois (`dim_produto` única — sem `dim_variante`):** todos os atributos comerciais e de variante convergem para um único registro de SKU, mais as flags de completude para o painel de qualidade.

| produto_sk | produto_codigo | tamanho_pos | modelo_nome | colecao_nome | cor_nome | tamanho_nome | codigo_barras | cadastro_completo |
|---:|---:|---:|---|---|---|---|---|---:|
| 501 | 120 | 1 | Modelo Alfa | Verão 26/27 | Preto | P | 7890000000011 | 1 |
| 502 | 120 | 2 | Modelo Alfa | Verão 26/27 | Preto | M | 7890000000028 | 1 |
| 998 | 845 | 1 | *NULL* | *NULL* | Branco | P | *NULL* | 0 (`modelo,colecao`) |

---

## 3. Classificação operacional por chave composta (`filial + operação`)

**Antes (`raw_operacaocomercial`):** o código `11` possuía rótulos diferentes conforme a filial.

| OPC_FIL | OPC_COD | OPC_NOM |
|---:|---:|---|
| 1 (Matriz) | 11 | `VENDA` |
| 2 (Loja Fábrica) | 11 | `TRANSFERENCIA DE SAÍDA` |

**Depois (`dim_operacao`):** a regra analisa `(filial_codigo, operacao_codigo)` e gera classificações sem ambiguidade.

| operacao_sk | filial_codigo | operacao_codigo | classificacao | sinal_estoque |
|---:|---:|---:|---|---:|
| 11 | 1 | 11 | `VENDA` | -1 |
| 41 | 2 | 11 | `TRANSFERENCIA_SAIDA` | -1 |

---

## 4. Integração direta com fontes públicas (IBGE + INMET)

**Antes:** coordenadas municipais (`IBGE`), índices mensais de vendas (`PMC 8882`) e medições horárias meteorológicas (`INMET`) ficavam em tabelas externas isoladas.

**Depois:**
- `dim_filial` recebe diretamente `municipio`, `uf`, `codigo_ibge`, `estacao_inmet` e `distancia_estacao_km` (sem dimensão extra de geografia).
- `fato_clima_diario` vincula o clima diário diretamente a `(tempo_sk, filial_sk)`.
- `fato_mercado_pmc` vincula os índices mensais da PMC diretamente a `tempo_sk`.

---

## 5. Auditoria e exclusão de movimentos cancelados

Movimentos marcados com `MOV_SIT = 'C'` (571 registros na base de 25/10/2026) são filtrados antes da inserção em `fato_movimento_estoque` e contabilizados em `fato_qualidade_etl` na regra `movimentos_cancelados_excluidos`.
