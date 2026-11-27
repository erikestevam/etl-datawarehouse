# Exemplos de transformações do ETL

Os valores abaixo são fictícios e servem somente para mostrar o efeito das regras.

## Desdobramento de grade

Antes, um item do ERP guarda tamanhos em colunas:

| MOI_COD | MOI_PRO | MOI_Q01 | MOI_Q02 | MOI_Q03 |
|---:|---:|---:|---:|---:|
| 9001 | 120 | 2 | 0 | 1 |

Depois, o ETL cria linhas no fato para as posições que têm quantidade:

| movimento_item_codigo | produto_codigo | tamanho_posicao | quantidade_assinada |
|---:|---:|---:|---:|
| 9001 | 120 | 1 | -2 |
| 9001 | 120 | 3 | -1 |

O sinal depende da operação. Uma saída recebe sinal negativo; uma entrada recebe sinal positivo.

## Produto e variante unificados

Antes, os atributos podiam estar distribuídos entre um cadastro de produto e outro de variante. Depois, uma linha de `dim_produto` reúne tudo:

| produto_sk | produto_codigo | modelo_nome | colecao_nome | cor_nome | tamanho_nome | codigo_barras |
|---:|---:|---|---|---|---|---|
| 501 | 120 | Modelo A | Coleção Verão | Azul | M | 7890000000000 |

Assim, todas as tabelas fato possuem apenas `produto_sk` e continuam em modelo estrela.

## Cancelamento

Movimentos com `MOV_SIT = 'C'` são contados na tabela de qualidade e não são carregados em `fato_movimento_estoque`.
