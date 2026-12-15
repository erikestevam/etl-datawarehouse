# Entrega 2 — Implementação do Data Warehouse e ETL (Modelo Estrela Puro)

**Disciplina:** COM11075 – Tópicos Especiais em BD II (UFES)  
**Aluno:** Erik Estevam  
**Arquivo gerado:** `output/entrega2_dw_estrela.db`  
**Diagramas:** `Banco de Dados/figuras_entrega2/`

---

## 1. Arquitetura implementada e organização de pastas

```text
ERP SQLite privado (raw_*) + Bases públicas IBGE e INMET (ext_*)
        |
        v  (leitura read-only via ATTACH)
scripts/etl_entrega2.py + sql/schema_estrela.sql
        |
        +-- Unificação Produto + Variante em dim_produto (sem floco de neve)
        +-- Enriquecimento de dim_filial com IBGE (município/UF) + estação INMET
        +-- Desdobramento das grades Q01..Q14 por SKU
        +-- Classificação operacional composta (filial + código) e sinal físico
        +-- Exclusão auditada de movimentos cancelados (MOV_SIT = 'C')
        +-- Carga das 6 dimensões, 6 fatos e 6 views semânticas
        +-- Validação automática + PRAGMA foreign_key_check
        v
output/entrega2_dw_estrela.db  +  output/entrega2_validacao.json
```

Estrutura organizada no projeto:

- `sql/schema_estrela.sql`: DDL completo do Data Warehouse em Modelo Estrela Puro, índices e 6 *views* semânticas (`vw_kpi_*` e `vw_demanda_clima_diaria`).
- `scripts/etl_entrega2.py`: processo ETL reexecutável em Python (`sqlite3`), idempotente com a flag `--replace`, sem alterar o banco de origem.
- `scripts/gerar_diagramas_entrega2.py`: geração dos diagramas de Modelo Estrela e Arquitetura ETL.
- `docs/ENTREGA_2.md` e `docs/EXEMPLOS_TRANSFORMACAO.md`: documentação técnica e exemplos antes/depois.
- `Banco de Dados/Entrega_2_Data_Warehouse_Estrela.pptx` e `apresentacoes/Entrega_2_ETL_Data_Warehouse.pptx`: apresentação completa da Etapa 2.

---

## 2. Modelo Estrela Puro (sem Floco de Neve)

Por definição de projeto, **Produto e Variante foram unificados em uma única tabela dimensão (`dim_produto`)**, evitando subdimensões normalizadas em floco de neve. Da mesma forma, **Filial, Município/UF (IBGE) e Estação INMET** foram consolidados diretamente em `dim_filial`.

### Dimensões conformadas (6 tabelas)

| Dimensão | Grão / Chave | Principais atributos | Registros |
|---|---|---|---:|
| `dim_produto` | `produto_sk` (empresa + produto + posição grade) | `produto_nome`, `modelo_*`, `grupo_*`, `colecao_*`, `cor_*`, `grade_*`, `tamanho_nome`, `codigo_barras`, `ean`, `situacao`, `cadastro_completo`, `atributos_ausentes` | 74.980 |
| `dim_filial` | `filial_sk` (empresa + filial) | `nome`, `tipo`, `municipio`, `uf`, `codigo_ibge`, `latitude`, `longitude`, `estacao_inmet`, `distancia_estacao_km` | 6 |
| `dim_tempo` | `tempo_sk` (`YYYYMMDD`) | `data`, `ano`, `trimestre`, `mes`, `ano_mes`, `semana_iso`, `dia_semana`, `eh_fim_mes` (dias 26–31) | 1.313 |
| `dim_operacao` | `operacao_sk` (empresa + filial + operação) | `nome`, `classificacao` (`VENDA`, `DEVOLUCAO_VENDA`, `TRANSFERENCIA_ENTRADA`, `TRANSFERENCIA_SAIDA`, `REMESSA_CONSIGNADO`, etc.), `sinal_estoque` (`-1`, `0`, `+1`) | 190 |
| `dim_local` | `local_sk` (empresa + filial + local) | `nome`, `situacao` | 8 |
| `dim_carga` | `carga_sk` (execução ETL) | `fonte`, `arquivo_origem`, `carregado_em`, `observacao` | 1 |

### Tabelas Fato (6 tabelas)

| Tabela Fato | Grão | Dimensões conectadas | Medidas principais | Registros |
|---|---|---|---|---:|
| `fato_movimento_estoque` | Item de movimento × SKU | Tempo, Produto, Filial, Operação, Local, Carga | `quantidade_entrada`, `quantidade_saida`, `quantidade_assinada` | 742.355 |
| `fato_producao` | Item de produção × SKU | Tempo, Produto, Filial, Carga | `quantidade_produzida` | 85.146 |
| `fato_estoque_snapshot` | Data ref. × SKU × Filial × Local | Tempo, Produto, Filial, Local, Carga | `quantidade_disponivel`, `quantidade_reservada` | 24.256 |
| `fato_clima_diario` | Dia × Filial (INMET) | Tempo, Filial, Carga | `temp_media`, `temp_max`, `temp_min`, `chuva_total_mm`, `umidade` | 6.024 |
| `fato_mercado_pmc` | Mês × Território × Variável (IBGE 8882) | Tempo, Carga | `valor_indice` | 15.312 |
| `fato_qualidade_etl` | Regra de qualidade por carga | Carga | `quantidade_registros` | 14 |

### Camada Semântica (6 *Views* para BI)

- `vw_kpi_completude_cadastros`: apura 74.980 SKUs (16.801 produtos-base), com **99,07%** completos (74.283) e 697 incompletos.
- `vw_kpi_producao_mensal`: produção agregada por ano/mês, coleção, grupo e filial (606 linhas).
- `vw_kpi_transferencias_fluxo`: entradas e saídas de transferência por mês e filial (228 linhas).
- `vw_kpi_estoque_geografia`: snapshot por filial, município, UF, estação INMET e coleção (206 linhas).
- `vw_kpi_qualidade_carga`: trilha completa das 14 regras de auditoria da carga.
- `vw_demanda_clima_diaria`: cruzamento diário de demanda líquida com temperatura e chuva (3.495 linhas).

---

## 3. Principais transformações realizadas no ETL

1. **Unificação Produto + Variante em `dim_produto`:** reúne código de produto, modelo, coleção, grupo, cor, grade, posição de tamanho, nome do tamanho, código de barras e EAN em um único registro de SKU, calculando ainda `cadastro_completo` e `atributos_ausentes`.
2. **Desdobramento das grades `Q01` a `Q14`:** converte colunas horizontais de tamanho em linhas atômicas nos fatos de movimento, produção e snapshot, descartando posições com quantidade igual a zero.
3. **Resgate de SKUs históricos:** constrói `sku_origem` pela união (`UNION`) de `raw_codigobarras`, `raw_movimentoitens`, `raw_produtolocal` e `raw_movimentoproducaoitens`, impedindo perda de itens antigos sem código de barras atual.
4. **Classificação operacional sensível à filial:** resolve conflitos em que o mesmo código (`OPC_COD = 11`) significa `VENDA` na matriz (Filial 1) e `TRANSFERENCIA_SAIDA` nas lojas (Filiais 2–6), atribuindo corretamente `sinal_estoque` (`-1`, `0`, `+1`).
5. **Exclusão auditada de cancelados:** movimentos com `MOV_SIT = 'C'` (571 movimentos) não entram em `fato_movimento_estoque` e são registrados em `fato_qualidade_etl`.
6. **Enriquecimento e integração IBGE + INMET:** incorpora municípios/IBGE e estações meteorológicas diretamente em `dim_filial` e carrega séries históricas em `fato_clima_diario` e `fato_mercado_pmc` ligadas à `dim_tempo`.

---

## 4. Demonstração da carga executada e validação

Comando reexecutável:

```bash
python3 scripts/etl_entrega2.py \
  --source database/tcc_demanda_25_10.db \
  --target output/entrega2_dw_estrela.db \
  --validation output/entrega2_validacao.json \
  --reference-date 2026-10-25 \
  --replace
```

A execução foi realizada duas vezes consecutivas para comprovar idempotência (zero diferenças entre execuções), resultando em:

- `foreign_key_violations`: **0** (`PRAGMA foreign_key_check`)
- `itens_com_data_invalida`: **0**
- `itens_sem_sku_no_dw`: **0**
- `movimentos_cancelados_excluidos`: **571**
- `dim_produto_sku`: **74.980** (`74.283` completos / `697` incompletos)
- `fatos_movimento_carregados`: **742.355**
- `fatos_producao_carregados`: **85.146**
- `fatos_snapshot_carregados`: **24.256**
- `fatos_clima_carregados`: **6.024**
- `fatos_pmc_carregados`: **15.312**

---

## 5. Dificuldades encontradas e soluções adotadas

| Dificuldade | Solução adotada |
|---|---|
| Risco de o modelo virar Floco de Neve ao separar `DimProduto` e `DimVariante` (e `DimFilial` e `DimGeografia`) | Unificação de Produto + Variante na dimensão única `dim_produto` (grão SKU) e inclusão de município/UF/IBGE/INMET em `dim_filial`. |
| Mesmo código de operação (`OPC_COD = 11`) com significados distintos entre Matriz e Lojas | Classificação composta por `(empresa, filial, operacao_codigo)` em `dim_operacao`, preservando sinal físico e categoria corretos. |
| Grade de tamanhos em colunas horizontais (`Q01` a `Q14`) no ERP legado | Visões temporárias de *unpivot* (`item_tamanho`, `estoque_tamanho`, `producao_tamanho`) normalizando apenas quantidades não nulas. |
| SKUs antigos movimentados sem código de barras vigente em `raw_codigobarras` | Coleta de `sku_origem` por `UNION` entre código de barras, movimentos, saldos e produção, zerando órfãos (`itens_sem_sku_no_dw = 0`). |
| Ausência de série histórica diária de estoque no ERP | Modelagem explícita como *snapshot* pontual (`fato_estoque_snapshot`) ancorado em `data_referencia`, sem inventar saldo histórico. |
| Sigilo comercial e financeiro da empresa | Exclusão total de preços, custos e descontos do DW, mantendo no Git apenas código, DDL, validações e exemplos fictícios. |
