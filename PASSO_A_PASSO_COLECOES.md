# Previsao por colecao de verao e fitness

## Escopo

O script `scripts/treinar_demanda_colecoes.py` treina XGBoost para prever unidades
vendidas nas lojas 2 a 6. A filial 1 e materiais sem grade ficam fora. Nao usa
receita, preco, custo ou desconto. Colecoes Fitness desde 2023 e Verao desde
22-23 seguem o recorte do projeto. `FITNESS VERAO` pertence a Fitness, sem dupla
contagem.

Existem tres niveis independentes: colecao, linha (Fitness/Verao) e modelo por
colecao. Cores, tamanhos e lojas sao somados neste pacote. Os totais dos tres
niveis nao sao reconciliados: escolha o nivel adequado a decisao. Para totais
por colecao, use diretamente o nivel `colecao`.

## Preparacao dos dados

SQL mais recente e a fonte principal. O importador existente pode ser usado
com `--raw-only`; o modelo precisa de `raw_movimento`, `raw_movimentoitens`,
`raw_produto`, `raw_modelo` e `raw_colecao`. Nao precisa de tabelas financeiras,
notas fiscais ou saldo de estoque para treinar.

As categorias vem de `PRODUTO.PRO_CLO`. Se esse campo nao identifica uma
colecao, tenta `MODELO.MDL_CLO`, registrando a origem da recuperacao. O CSV
anterior tambem e conferido para os produtos sem colecao. Nao atribui verao,
fitness ou ano apenas pela descricao de uma peca.

Vendas sao operacao 5 e devolucoes, operacao 12, no contexto das lojas.
Transferencias, consignacoes e movimentos cancelados nao entram. Quantidades
de tamanhos sao somadas em valor absoluto; `MOI_QTD` so entra quando nao ha
quantidade por tamanho, evitando dupla contagem. Nao faz join com notas fiscais
que possa multiplicar itens.

O ultimo domingo completo depende da data da extracao e do ultimo evento
disponivel. A semana parcial nao entra. Series comecam no primeiro evento e
continuam ate o corte global. Zero significa ausencia de venda registrada,
nao prova de ausencia de procura nem de disponibilidade do produto.

## Treino

Execute `EXECUTAR_COLECOES.ps1`. Os argumentos `-Banco` e `-Extracao` permitem
atualizar a origem. O Python do runtime local e o padrao do script, e as
dependencias ML estao em `.tmp/ml_deps`. Para outro ambiente, instale pandas,
numpy e xgboost e ajuste `-Python`.

Cada nivel tem quatro modelos diretos: 1, 2, 3 e 4 semanas a frente. Cada modelo
usa defasagens, medias moveis, frequencia de venda, devolucoes e calendario.
Nao usa valores reais de semanas futuras para preencher os horizontes.

O teste sao as oito semanas finais. A validacao sao as doze semanas anteriores;
o treino usa apenas os alvos anteriores a validacao. Early stopping escolhe a
quantidade de arvores pela validacao. As alternativas sao zero, ultima semana,
media de 4 e media de 8 semanas. A recomendacao usa o menor MAE na validacao,
nao escolhe pelo teste. Depois da avaliacao, um novo XGBoost usa todo o historico
rotulado disponivel, com a quantidade de arvores ja escolhida.

Parte do periodo de teste ja apareceu em experimentos anteriores: os resultados
sao retrospectivos, nao um teste final completamente inedito. MAE e RMSE estao
em unidades, WMAPE e vies em porcentagem. Nao existe garantia de que XGBoost
supere as previsoes simples em todos os niveis e horizontes.

## Arquivos do pacote

- `previsoes.csv`: XGBoost e previsao recomendada, com origem, semana-alvo e horizonte.
- `xgboost_<nivel>_h<n>.json`: modelos refitados para uso.
- `avaliacao_<nivel>_h<n>.json`: modelos que produziram o backtest.
- `modelos.json`: nomes de variaveis e vocabularios categoricos para inferencia.
- `metricas.json` e `backtest_*.csv`: comparacao com baselines e resultados por serie.
- `serie_*.csv`: historico semanal utilizado.
- `categorias_colecoes.csv`, `categorias_produtos.csv`: classificacao auditavel.
- `produtos_sem_colecao.csv`, `conferencia_sem_colecao_csv.csv`: pendencias cadastrais.
- `auditoria.json`, `execucao.json`: recorte, totais, versoes e hashes.

## Inferencia sem retreinar

Com o mesmo ambiente Python do treino, execute:

```powershell
$env:PYTHONPATH = "$PWD\.tmp\ml_deps"
& 'C:\Users\marke\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' scripts/treinar_demanda_colecoes.py --inferir '<diretorio-do-pacote>' --serie '<diretorio-do-pacote>/serie_colecao.csv' --nivel colecao --output 'previsoes_colecao.csv'
```

Para previsoes atualizadas, prepare uma serie com semanas recentes e o mesmo
esquema, ou reexecute o treino sobre uma nova extracao. A inferencia nunca
altera o pacote salvo.

## Limites para a decisao de producao

O alvo e venda observada. Para estimar procura perdida por ruptura e calcular
quanto produzir, ainda sao necessarios disponibilidade historica validada,
estoque utilizavel, producao programada e prazo de reposicao. Nao transforme
automaticamente a previsao em uma ordem de producao. Uma colecao nova sem
historico exige uma estrategia especifica de lancamento e validacao.

## Testes

Execute `scripts/test_demanda_colecoes.py` no mesmo ambiente. Os testes cobrem
corte temporal, ausencia de vazamento nos quatro horizontes, conciliacao dos
tres niveis, categorias desconhecidas, exclusao financeira, materiais,
cancelamentos, transferencias, fabrica e calculo das quantidades do SQL.
