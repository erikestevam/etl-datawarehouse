# Modelo de previsao de vendas por colecao

Treino realizado em 05/10/2026, sobre os SQL de 24/09/2026. O pacote esta em
`output/demanda_colecoes/20261005_base24_09`.

## Entrega

12 modelos XGBoost: colecao, linha e modelo/produto, cada nivel com horizontes
de 1 a 4 semanas. As previsoes vao de 27/09 a 18/10, com origem em 20/09.
Em 05/10, os dois primeiros alvos ja passaram: nao sao previsoes atualizadas
com vendas de outubro. Para usa-las, considere o atraso da base ou importe
uma extracao recente.

O recorte contem 13 colecoes, 1.078 grupos de modelo/produto, 154.798 unidades
vendidas e 7.010 devolvidas. A filial 1, materiais sem grade e dados financeiros
nao entram nas variaveis do modelo.

## Classificacao

Todos os 76 cadastros de colecao foram auditados e receberam uma decisao de
inclusao/exclusao. Fitness desde 2023 e Verao desde 22-23 compoem o treino.
Fitness Verao pertence exclusivamente a Fitness.

Dos 17.920 produtos, 946 nao possuem colecao identificavel. Nao houve
recuperacao por `MODELO.MDL_CLO` nem pelo CSV anterior. Esses cadastros foram
listados, nao classificados por suposicao. Seus eventos representam 233
unidades de vendas/devolucoes nas lojas, fora do recorte identificado.

## Avaliacao por colecao

Treino ate 03/05/2026. Validacao de 10/05 a 26/07. Teste retrospectivo de
02/08 a 20/09. A escolha do metodo usa apenas MAE de validacao.

| Horizonte | MAE XGBoost no teste | Menor MAE no teste | Metodo escolhido na validacao |
|---|---:|---|---|
| 1 semana | 80,49 unidades | Media de 8 semanas: 79,53 | XGBoost |
| 2 semanas | 83,75 unidades | Media de 8 semanas: 76,37 | Media de 4 semanas |
| 3 semanas | 83,89 unidades | Media de 4 semanas: 75,15 | XGBoost |
| 4 semanas | 79,46 unidades | Ultima semana: 68,53 | Ultima semana |

O menor erro no teste e descritivo: nao foi usado para trocar retroativamente
o metodo escolhido. Parte desse periodo apareceu em experimentos anteriores,
portanto nao e um holdout totalmente inedito.

No nivel de modelo/produto, a referencia zero venceu pelo MAE. Isso reflete
a intermitencia das series e nao constitui uma recomendacao de produzir zero.
Nao aprove esse nivel para planejamento de producao com base nesse resultado.

## Uso e limites

`previsoes.csv` possui tanto `previsao_xgboost` quanto `previsao_recomendada`.
Os modelos JSON permitem inferencia sem novo treino. Cada nivel e independente,
sem reconciliacao dos totais entre linha, colecao e produto.

O pacote estima vendas observadas, nao demanda perdida por ruptura. O treino
esta pronto para experimentacao e previsao operacional acompanhada, mas nao
ha aprovacao para automatizar ordens de producao. Disponibilidade, estoque
utilizavel, producao programada e prazo ainda precisam de validacao.

O importador concluiu as tabelas brutas necessarias, com integridade SQLite
confirmada e contagens iguais ao manifesto SQL. A camada analitica antiga
nao foi criada por ausencia de `SALDOCODIGOBARRAS` na exportacao; o novo modelo
nao depende dela. Nenhum saldo antigo foi apresentado como saldo de 24/09.

Para executar, atualizar a base e usar inferencia, consulte
`PASSO_A_PASSO_COLECOES.md` e `EXECUTAR_COLECOES.ps1`.
