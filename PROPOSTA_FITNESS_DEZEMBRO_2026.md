# Proposta provisoria para dezembro/2026

> Registro do cenario anterior de quatro semanas. Para o unico corte de
> dezembro/2026 a abril/2027, consultar `ANALISE_FITNESS_DEZ2026_ABR2027.md`.
> As 485 pecas abaixo nao sao uma ordem de corte para a temporada inteira.

Objetivo: lote inicial para quatro semanas, nas cinco lojas juntas (filiais 2 a 6).
Unidade: nome do produto/design, somando cores, tamanhos e tecidos do historico.
Fonte: SQL de 24/09, dados observados de abril/2024 a 20/09/2026. Somente
colecoes Fitness de 2023 em diante. Nao utiliza dados financeiros.

Esta e uma proposta heuristica de disponibilidade inicial, nao uma previsao
validada do XGBoost para dezembro, nem uma ordem de producao. Os modelos
treinados anteriormente tem horizontes de 1 a 4 semanas a partir de 20/09.

## Designs e cores

| Design | Total de pecas | Distribuicao por cor |
|---|---:|---|
| BLUSA THAIS | 80 | Branco 30; rose 20; preto 15; bege 15 |
| REGATA TAINA | 40 | Branco 15; bege 10; preto 10; rose 5 |
| TOP MARILIA | 35 | Preto 15; roma 15; azul-claro 5 |
| CALCA MARILIA | 35 | Preto 15; roma 15; azul-claro 5 |
| TOP BRUNA | 40 | Preto 15; petroleo 15; verde-militar 10 |
| SHORT BRUNA | 40 | Preto 15; petroleo 15; verde-militar 10 |
| TOP SARAH | 80 | Laranja 30; petroleo 25; bege 25 |
| SHORT SARAH | 40 | Laranja 15; bege 15; petroleo 10 |
| CALCA SARAH | 45 | Petroleo 15; bege 15; laranja 15 |
| MACACAO MARIANA | 50 | Azul-marinho 25; preto 15; cereja 10 |
| Total | 485 | Pecas, nao conjuntos |

O cadastro chama a cor Roma de `ROMÃ`. Preserve o codigo da cor ao gerar uma
ficha de producao. Branco e off-white nao foram tratados como equivalentes.

THAIS tem 2.426 vendas no historico do recorte e 67 em dezembro/2025. TAINA
tem 927 e 79, respectivamente. MARILIA teve 62 vendas em dezembro/2025 para
cada uma das duas pecas. Esses designs fornecem referencias sazonais diretas.

SARAH teve suas primeiras vendas observadas em julho/2026, e MARIANA em
junho/2026. Nao possuem dezembro observado. SHORT BRUNA tambem e recente.
As quantidades desses designs sao apostas de teste apoiadas no giro recente;
nao possuem validacao sazonal por design. TOP BRUNA tem historico anterior,
mas nenhuma venda em dezembro/2025. Isso nao prova ausencia de procura.

## Metodo de calculo

1. Extraia vendas brutas por design/cor das lojas, excluindo fabrica,
   transferencias, consignacoes, cancelamentos e materiais sem grade.
2. Calcule a media entre as vendas das ultimas 4 semanas (24/08 a 20/09)
   e a taxa das ultimas 13 semanas (22/06 a 20/09) projetada para 4 semanas.
   Para lancamentos recentes, use apenas semanas desde o primeiro evento
   observado, sem somar semanas anteriores ao lancamento como venda zero.
3. Como cenario sazonal, use a media das razoes de vendas diarias de dezembro
   sobre junho-agosto, em 2024 e 2025: 0,7573 e 0,5864, media 0,6719.
   Fitness teve 1.661 vendas em dezembro/2024 e 2.346 em dezembro/2025.
   Este fator descreve vendas e mix disponivel; nao identifica causalmente
   a sazonalidade da procura nem controla ruptura.
4. Se o design tem vendas em dezembro/2025, combine em pesos iguais esse
   dezembro convertido de 31 para 28 dias e o cenario recente ajustado.
   Se nao tem, use somente o cenario recente ajustado, com maior incerteza.
5. Arredonde totais para multiplos de cinco. Distribua por ate tres cores
   principais, ou quatro em THAIS/TAINA. Nos designs com dezembro observado,
   combine os percentuais de cor de dezembro/2025 e das ultimas 13 semanas;
   nos demais, use o percentual recente. Normalize as cores selecionadas e
   arredonde por maiores restos em lotes de cinco.

Os pesos, numero de cores e lotes de cinco sao decisoes de planejamento,
nao parametros estimados por validacao. Nao foram calculados intervalos
estatisticos de confianca. As outras colecoes/produtos vendidos em dezembro
nao foram projetados neste lote: 485 nao e o total previsto de todo o fitness.

## Antes de produzir

- Trate os numeros como alvo de disponibilidade para a nova colecao. Se ja
  houver saldo aproveitavel do MESMO design, tecido, cor e grade, ou producao
  programada compativel, desconte-o. Nao desconte pecas de tecido diferente
  automaticamente. Nenhum saldo atual foi descontado nesta proposta porque
  nao esta validado para a data de lancamento.
- Os totais sao por design, nao por tecido: nao produza esse total novamente
  para cada tecido. O cadastro consultado nao permitiu identificar de forma
  validada o efeito isolado de cada tecido.
- Mantenha como referencia o tecido ja aprovado pela empresa. Para tecido
  novo, reserve um lote piloto dentro do total, apos aprovar caimento,
  opacidade, conforto e acabamento. A proposta nao escolhe um tecido tecnico
  sem essa evidencia.
- A divisao de tamanhos e lojas ainda precisa de conferencias especificas.
  Nao divida 485 igualmente entre lojas, pois seus giros podem ser diferentes.
- Atualize as vendas e saldos em novembro antes de liberar a ordem. Uma cor
  menos vendida pode ter tido pouca disponibilidade. Nao confunda esse efeito
  com preferencia do consumidor.

## Evidencia e limites

Consulta SQL reproduzivel: `.tmp/analisar_fitness_dezembro.py`.
Calculo do cenario: `.tmp/propor_fitness_dezembro.py`.
Dados calculados: `.tmp/fitness_dezembro_historico.json` e
`.tmp/proposta_fitness_dez2026.json`.

A consulta do grafo documental (graphify) confirmou a dependencia de ancoras
historicas validadas para reconstruir disponibilidade; por isso a proposta nao
usa saldos nao validados para afirmar preferencia por cor ou necessidade de
producao. Referencia documental: `PASSO_A_PASSO_ESTOQUE.md`, secao 5.

A PMC do IBGE mede volume agregado de tecidos, vestuario e calcados, nao
designs nem cores. Serve de contexto, nao para distribuir este lote:
https://www.ibge.gov.br/estatisticas/economicas/agricultura-e-pecuaria/9227-pesquisa-mensal-de-comercio.html
