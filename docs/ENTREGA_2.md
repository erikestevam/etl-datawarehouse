# Entrega 2 - Implementação do Data Warehouse

## Arquitetura implementada

```text
ERP SQLite privado (raw_*)
        |
        v
scripts/etl_entrega2.py
        |
        +-- padronização e desdobramento das grades
        +-- dimensões e fatos em SQLite
        +-- regras de qualidade e arquivo de validação
        v
output/entrega2_dw_estrela.db
```

O processo recebe um SQLite com as tabelas brutas `raw_*`, cria outro SQLite e mantém as fontes sem alteração. Ele é reexecutável porque o destino só é recriado quando o parâmetro `--replace` é informado.

## Modelo estrela

`dim_produto` é a dimensão única de produto. Seu grão é **empresa + código de produto + posição do tamanho**. Assim, o mesmo registro reúne os atributos que antes poderiam ficar em Produto e Variante: descrição, modelo, coleção, grupo, cor, grade, tamanho, código de barras, EAN e situação. Nenhuma tabela fato possui chave para uma dimensão Variante.

| Tabela | Grão | Medidas principais |
|---|---|---|
| `fato_movimento_estoque` | item de movimento e SKU | entrada, saída e quantidade assinada |
| `fato_estoque_snapshot` | data de referência, SKU, filial e local | quantidade disponível e reservada |
| `fato_producao` | item de produção e SKU | quantidade produzida |
| `fato_qualidade_etl` | execução e regra de qualidade | quantidade de registros |

As dimensões Tempo, Filial, Operação, Local e Carga ficam ligadas diretamente aos fatos. Filial e Local preservam as chaves naturais do ERP, enquanto as chaves substitutas do DW são inteiras.

## Transformações

1. As quantidades `Q01` a `Q14` do ERP são desdobradas em uma linha por posição de tamanho com quantidade diferente de zero.
2. As fontes de SKU são reunidas a partir de código de barras, itens de movimento e saldos por local. Isso impede perder um SKU histórico sem código de barras atual.
3. Produto, modelo, coleção, grupo, cor, grade e tamanho são carregados na única `dim_produto`.
4. As operações recebem classificação e sinal de estoque. Entradas usam `+1`, saídas usam `-1` e operações sem efeito físico usam `0`.
5. Movimentos cancelados (`MOV_SIT = 'C'`) não entram na tabela fato.
6. O saldo de `raw_produtolocal` recebe a data de referência informada no comando. Ele é um snapshot, não uma série diária histórica.
7. Regras de qualidade são gravadas no DW e exportadas para JSON.

Os exemplos publicados usam apenas estrutura e valores fictícios; exportações do ERP, identificadores comerciais e dados financeiros não fazem parte do repositório.

## Demonstração de carga executada

A carga foi executada contra `database/tcc_demanda_25_10.db`, com snapshot datado de 25/10/2026. Resultado:

| Indicador | Resultado |
|---|---:|
| SKUs na dimensão produto | 74.378 |
| Filiais | 6 |
| Fatos de movimento carregados | 742.355 |
| Fatos de snapshot carregados | 24.256 |
| Fatos de produção carregados | 82.953 |
| Itens sem SKU no DW | 0 |
| Itens com data inválida | 0 |
| Movimentos cancelados excluídos | 571 |

Também foi executado `PRAGMA foreign_key_check`, sem violações. O arquivo local `output/entrega2_validacao.json` registra essas contagens ao final de cada execução.

## Dificuldades e decisões

| Situação | Decisão adotada |
|---|---|
| O cadastro atual pode não ter código de barras de SKU histórico | A dimensão coleta tamanhos também de movimentos e saldos, mantendo o SKU histórico. |
| Uma ordem de produção pode conter itens repetidos para o mesmo SKU | O fato preserva `item_producao_codigo`; o ETL não agrega linhas sem uma regra de negócio. |
| Saldo não possui histórico diário confiável | O DW registra apenas o snapshot com sua data de referência. Não transforma ausência de histórico em saldo zero. |
| Dados empresariais são privados | Bancos, arquivos brutos e saídas locais estão no `.gitignore`; são versionados código, DDL e documentação. |

## Próxima etapa

As consultas do Power BI devem usar o DW gerado. Indicadores de saldo devem sempre exibir a data de referência. A conciliação documental de transferências pode ser acrescentada em uma iteração posterior quando houver uma regra aprovada para parear origem e destino.
