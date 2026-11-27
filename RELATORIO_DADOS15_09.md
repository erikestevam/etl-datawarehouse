# Importação e tratamento da exportação dados15-09

Atualizado em 17/09/2026. Os bancos e resultados anteriores foram preservados.

## Resultado

Na primeira verificação, a pasta continha apenas estrutura. A exportação foi concluída posteriormente e passou a conter os dados necessários.

| Arquivo | Tamanho em bytes | Conteúdo observado |
|---|---:|---|
| Fonte selecionada | Resultado |
|---|---|
| Arquivos SQL úteis | 42 arquivos, aproximadamente 1,2 GB |
| Registros importados | 1.154.817, conforme manifesto de importação |
| Tabelas obrigatórias | Todas presentes, incluindo itens fiscais, saldo de código de barras e produção |
| Banco gerado | `database/tcc_demanda_15_09.db` |
| Integridade SQLite | `ok` |

Foi executada a importação em um novo banco, sem substituir `tcc_demanda_01_09.db`:

```powershell
python scripts/prepare_sql_exports_for_sqlite.py --source dados15-09 --db database/tcc_demanda_15_09.db
```

Foram importados 56.977 cabeçalhos de movimento, 495.348 itens de movimento, 2.488 movimentos de produção, 23.666 itens de produção, 189.025 itens fiscais, 17.886 produtos, 39.333 produtos por filial e 28.154 registros por produto/local, entre outras tabelas.

Os tratamentos executados foram:

1. Criação das dimensões e views normalizadas do SQLite.
2. Aplicação da regra da matriz como fábrica e das regras de varejo para as lojas 2–6.
3. Seleção das 13 coleções Fitness 2023+ e Verão 22-23+.
4. Criação de 150.016 fatos de venda/devolução e 2.037.955 linhas SKU–loja–semana, com semanas completas até 13/09/2026.
5. Criação da base agregada por modelo/coleção para as cinco lojas: 1.075 grupos e 99.879 semanas agregadas.
6. Auditoria de estoque, movimentos, transferências e produção em banco derivado, sem alterar a origem.

Resultados principais da auditoria: 397.697 itens no escopo de estoque, 224.399 peças de transferências conciliadas por vínculo/filial/grade e 129.362 peças em entradas de produção com vínculo conciliado. Ainda existem transferências sem contraparte ou com divergência de grade. Elas são pendências documentais, não perdas presumidas.

Datas máximas de cabeçalhos por filial: matriz, lojas 2 e 5 até 14/09; loja 3 até 14/09; loja 4 até 11/09; loja 6 até 13/09. Essas datas não comprovam que todos os lançamentos de cada filial foram extraídos.

O caso Top Natalia foi reconferido: a entrada de Sombrio em 03/09 contém 1 P, 2 M e 1 G, vinculada à saída de 21/08. Um extrato posterior registra, em 15/09, a entrada de 1 G na filial 5. O banco termina em 14/09, portanto essa entrada ainda não aparece na auditoria SQLite. Falta somente o documento da matriz para vincular formalmente o recebimento à baixa de 02/09.

## Situação do treino com estoque

O novo teste temporal está disponível: 30/08 a 13/09, com 3.208 linhas agregadas e 5.013 vendas brutas. A previsão seguinte é 20/09.

O ajuste de XGBoost com estoque não foi executado porque não há nenhuma âncora de saldo histórico validada. Por isso, existem zero registros de estoque em treino, validação e teste. `PRODUTOLOCAL` e `SALDOCODIGOBARRAS` são saldos exportados sem referência temporal comprovada; não foram usados para preencher o passado nem como feature do modelo.

## Próximos passos

1. No ERP, obter o documento da matriz que vincule a baixa G de 02/09 ao recebimento da filial 5 em 15/09 e conferir a diferença entre a saída contábil de 21/08 e o envio físico relatado em 03/09 para Sombrio.
2. Obter saldos de fechamento por produto/cor/tamanho, filial e local, com data e evidência. Preencher somente âncoras comprovadas em `database/validacao_estoque.json`.
3. Confirmar se a loja 4 possui export completo até 14/09 ou se seu último lançamento foi realmente 11/09.
4. Executar novamente a auditoria de estoque e então o experimento com estoque, usando a base 15/09 e a cópia agregada atualizada.
5. Quando houver cobertura de estoque, treinar e comparar XGBoost com e sem estoque contra zero, última semana e média móvel, preservando 30/08–13/09 como teste final.
