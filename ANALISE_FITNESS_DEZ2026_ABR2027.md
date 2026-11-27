# Fitness: análise para um único corte da temporada

## Resultado executivo

Cobertura assumida: **1º de dezembro/2026 a 30 de abril/2027 (151 dias)**.
Um único corte, sem reposição da coleção. Quantidades somadas nas filiais 2 a 6,
não por loja. Sem receita, preços, custos ou outras variáveis financeiras.

Para os dez designs já propostos, o **cenário central preliminar é de 2.810
peças**, com cenários de sensibilidade de **2.215 a 3.890 peças**. São alvos
de vendas/disponibilidade, antes de estoque, produção programada e reserva.
**Não são uma ordem de corte aprovada nem intervalos de confiança.** A
incerteza pode ultrapassar esses cenários. O teste retrospectivo ainda teve
erro elevado, insuficiente para liberar um corte irreversível automaticamente.

As 485 peças da proposta anterior eram para quatro semanas. Não foram
multiplicadas para obter estes resultados. A proposta antiga fica substituída
para o planejamento atual, mas preservada como registro do cenário anterior.

## Designs e cores: cenário central

| Design | Menor | Central | Maior | Cores no cenário central |
|---|---:|---:|---:|---|
| BLUSA THAIS | 445 | 595 | 905 | Preto 205; branco 160; bege 140; rose 90 |
| REGATA TAINA | 45 | 65 | 75 | Branco 20; preto 15; rose 15; bege 15 |
| TOP MARILIA | 60 | 105 | 175 | Preto 45; ROMÃ 40; amarelo 20 |
| CALCA MARILIA | 40 | 75 | 140 | Preto 35; ROMÃ 30; amarelo 10 |
| TOP BRUNA | 175 | 225 | 315 | Preto 90; petróleo 70; verde militar 65 |
| SHORT BRUNA | 370 | 410 | 495 | Preto 160; petróleo 125; verde militar 125 |
| TOP SARAH | 380 | 480 | 645 | Laranja 170; petróleo 155; bege 155 |
| SHORT SARAH | 305 | 370 | 480 | Laranja 145; bege 115; petróleo 110 |
| CALCA SARAH | 130 | 180 | 275 | Petróleo 65; bege 60; laranja 55 |
| MACACAO MARIANA | 265 | 305 | 385 | Azul-marinho 135; preto 105; cereja 65 |
| **Total** | **2.215** | **2.810** | **3.890** | **Peças individuais, não conjuntos** |

Os nomes são referências de designs existentes para a nova coleção, não
desenhos técnicos novos. Nome igual foi tratado como design igual, conforme
a regra informada pela empresa. Não foi aplicado aumento de procura pelo
relançamento, mudança de tecido, campanha ou mudança de preço.

As cores mudaram em relação à proposta de quatro semanas porque agora a
referência histórica é dezembro a abril inteiro, não somente dezembro.
ROMÃ é a grafia no cadastro. Branco e off-white permanecem distintos.

Os tecidos **não foram identificados de forma confiável**. Cada total agrega
todos os tecidos do mesmo design: não repetir a quantidade para cada tecido.
As proporções de cores refletem vendas com disponibilidade desconhecida;
não demonstram preferências independentes do estoque.

## O que o histórico mostra

Fonte: banco `database/tcc_demanda_24_09.db`, exportação de 24/09/2026,
vendas observadas de abril/2024 até **20/09/2026**. Recorte Fitness de 2023 em
diante, pela coleção cadastrada no produto. Não equivale a todas as vendas
da empresa. O recorte contém 98.226 peças vendidas e 391 nomes de designs.

| Mês da temporada | Dez/2024–abr/2025 | Dez/2025–abr/2026 |
|---|---:|---:|
| Dezembro | 1.661 | 2.346 |
| Janeiro | 4.017 | 3.037 |
| Fevereiro | 4.057 | 3.260 |
| Março | 3.808 | 5.336 |
| Abril | 4.428 | 4.287 |
| **Total Fitness do recorte** | **17.971** | **18.266** |

Dezembro não concentrou a maior parte das vendas em nenhuma dessas duas
temporadas. Dimensionar o corte apenas pelo Natal deixaria de considerar
janeiro a abril. Isso descreve vendas observadas e sortimento; não prova
um efeito sazonal puro, pois não controla rupturas, lançamentos e promoções.

Distribuição indicativa das **2.810 peças dos dez designs**, sem cortes mensais:

| Mês | Peças no cenário central |
|---|---:|
| Dezembro/2026 | 365 |
| Janeiro/2027 | 664 |
| Fevereiro/2027 | 551 |
| Março/2027 | 680 |
| Abril/2027 | 550 |
| **Total** | **2.810** |

Essa distribuição ajuda a planejar saída e acompanhamento do estoque.
Todas as peças do lote seriam produzidas no único corte, não mês a mês.
Os 2.810 não representam o total de todas as coleções Fitness das lojas.
Produtos e estoques de outras coleções poderão competir com esses designs.

## Método reproduzível

1. Somar quantidades das vendas (operação 5), lojas 2–6, excluindo canceladas
   e itens sem grade. Devoluções (operação 12) são auditadas separadamente.
   Usar a soma absoluta das posições Q01–Q14, ou QTD se não houver quantidade
   nessas posições, sem contar ambas. Não juntar notas fiscais aos itens.
2. Para cada design, calcular a taxa diária nos 91 dias de 22/06 a 20/09/2026
   e nos 28 dias de 24/08 a 20/09. Usar a média das duas taxas, em pesos iguais.
   Quando a primeira venda observada é posterior ao começo da janela,
   contar somente os dias desde essa venda. Isso não garante disponibilidade
   nem identifica a verdadeira data de lançamento.
3. Nas temporadas completas 2024/2025 e 2025/2026, selecionar designs que
   tiveram vendas na janela de junho a setembro anterior. Para cada um,
   calcular a mesma taxa de referência e observar suas vendas em dezembro
   a abril, inclusive zero quando não houve vendas futuras observadas.
4. Agrupar os exemplos por tipo da peça e idade observada em setembro
   (menos de 91 dias ou mais). Exigir dez exemplos. Se insuficiente, usar
   tipo; depois idade; por último geral. A idade é de histórico observado,
   não uma data de lançamento validada. Os dez exemplos são uma regra de
   prudência fixa, não uma garantia de confiabilidade estatística.
5. Para o grupo escolhido, calcular:

   `conversão = soma das vendas dez–abr / soma das taxas diárias de referência`

   `cenário central do design = taxa diária atual × conversão do grupo`

   A conversão incorpora manutenção/queda de vendas dos designs existentes
   entre setembro e a temporada, evitando supor que todos manterão o giro
   recente durante 151 dias. Não identifica separadamente obsolescência,
   ruptura ou migração para a coleção seguinte.
6. Cenários menor/maior: extremos das combinações entre taxa de 28/91 dias
   e conversões do grupo em cada temporada anterior. São sensibilidade,
   não quantis probabilísticos. As duas temporadas não são amostra suficiente
   para intervalos confiáveis. O cenário central usa os exemplos reunidos,
   ponderados pela exposição histórica, não média simples dos cenários.
7. Arredondar para múltiplos de cinco, apenas como convenção de planejamento.
   Não é uma restrição de enfesto validada. Dividir por mês conforme as vendas
   mensais do grupo de referência, reconciliando o total inteiro.
8. Cores: média das proporções vendidas na temporada dez/2025–abr/2026 e
   na janela recente de 91 dias, quando ambas existem; caso contrário,
   somente janela recente. Selecionar três cores, ou quatro em THAIS/TAINA,
   normalizar e distribuir pelo método de maiores restos em blocos de cinco.
   Essa seleção redistribui o total entre as cores escolhidas; não demonstra
   que a procura de uma cor excluída será automaticamente transferida.

Pesos, limiar de idade, mínimo de exemplos, número de cores e arredondamento
são escolhas explícitas de planejamento, não parâmetros otimizados no teste.

## Verificação retrospectiva e confiança

Teste temporal: informações até 20/09/2025 para prever dez/2025–abr/2026.
As conversões usadas no teste vieram somente da temporada encerrada em
abril/2025. A proposta atual incorpora também a temporada encerrada em
abril/2026, já conhecida em setembro/2026.

Comparação nos **314 designs que tiveram vendas em junho–setembro/2025**:

| Método | Erro absoluto ponderado (WAPE) | Viés agregado |
|---|---:|---:|
| Giro recente + sazonalidade geral | 176,4% | +151,5% |
| Giro recente constante por 151 dias | 106,4% | +53,0% |
| Giro recente + conversão por grupos | **99,4%** | **+48,1%** |

WAPE = soma dos erros absolutos por design / soma das vendas reais. O viés
positivo indica excesso previsto. Não se trata de erro de 99,4% necessariamente
em cada design. A conversão por grupos foi a melhor dessas três referências
nesse teste, **mas continuou pouco precisa e superestimou o agregado**:
20.070 peças previstas contra 13.552 observadas nos designs avaliados.

Outras 4.714 peças da temporada foram vendidas em designs sem vendas na
janela de referência, inclusive designs novos. Elas não entraram no alvo
do teste por design; não foram ignoradas no total histórico de 18.266.
Não se deve comparar a previsão dos designs existentes diretamente a todo
o mercado como se o conjunto de produtos permanecesse igual.

Há somente um teste completo fora da temporada usada para ajuste. A escolha
do método utilizou esse teste, portanto ele não é uma validação final intocada.
A avaliação é de vendas brutas observadas, não demanda reprimida por ruptura.
As classificações atuais do catálogo também podem ser retroativas.

O cenário só de sazonalidade resultaria em **4.470 peças** para esses dez
designs; foi descartado como referência central devido à superestimação.
Não foi aplicado um desconto percentual arbitrário ao resultado de 2.810.

Os modelos XGBoost já existentes têm horizonte de uma a quatro semanas a
partir de setembro/2026. **Não foram usados nem renomeados como previsão
para dezembro/2026–abril/2027.** Este é um novo cálculo empírico exploratório.

## Leitura de negócio por design

- THAIS: maior referência central (595), com 797 vendas na temporada
  anterior. Giro recente forte, mas cenário amplo de 445–905.
- TAINA: 426 vendas na temporada anterior, mas apenas 47 nos 91 dias
  recentes e 13 nos 28 dias. Cenário central cai para 65. Antes de concluir
  perda de interesse, conferir se havia estoque disponível.
- MARILIA: 251/253 vendas na temporada anterior (top/calça), mas giro
  recente menor. Referências atuais 105/75; não presumir demanda igual
  para as duas peças só porque formam conjunto.
- BRUNA: top e short têm trajetórias diferentes. O short começou a vender
  em julho/2026. Não há temporada anterior observada para essas referências
  na janela analisada; os valores de 225/410 são estimativas por similares.
- SARAH: primeiras vendas observadas em julho/2026, sem temporada dez–abr
  própria. O giro de lançamento pode não persistir. Quantidades por peça:
  top 480, short 370 e calça 180, não 480 conjuntos completos.
- MARIANA: sem temporada dez–abr própria e poucos macacões comparáveis.
  O cálculo precisou usar o grupo amplo de idade observada. As 305 peças
  têm evidência menos específica; exigir revisão especial antes do corte.

MARIANA usa 479 exemplos de idade observada semelhante; isso **não significa
479 macacões**. Para designs recentes, faltaram dez exemplos do mesmo tipo
e faixa de idade, e foi necessário usar somente o tipo da peça. As coortes
completas, contagens e taxas estão no JSON de auditoria.

## Da estimativa para a ordem de corte

`produção = máximo(0, vendas-alvo + reserva − saldo compatível − produção programada compatível)`

Não foi adicionada uma reserva automática. Produzir o cenário maior reduz
alguns riscos de falta, mas aumenta o risco de sobra; não assegura um nível
de serviço. A empresa precisa escolher essa tolerância antes do único corte,
sem necessidade de compartilhar dados financeiros.

Para liberar uma ordem real, ainda é necessário:

- Atualizar vendas até perto da data do corte e conferir disponibilidade
  histórica dos designs e cores; os dados atuais param em 20/09/2026.
- Confirmar o estoque utilizável no lançamento e a produção em andamento.
  Não tratar saldo desconhecido como zero. Descontar apenas variantes
  compatíveis de design, tecido, cor e tamanho.
- Escolher tecido(s), mapear as variantes e dividir o total entre eles.
  Uma mudança de tecido pode alterar a procura; essa diferença não foi
  estimada pelo histórico agrupado por nome.
- Identificar tamanhos por grade real e distribuir as quantidades. Q01 não
  significa automaticamente P em todos os produtos. Esta análise não
  definiu um mix de tamanhos nem metros de tecido para o enfesto.
- Confirmar combinações de conjuntos, capacidade, mínimos de corte e o
  sortimento de outras coleções que continuará nas lojas.
- Confirmar se a estreia é realmente em 1º de dezembro. Se for depois,
  recalcular a cobertura; não presumir os 31 dias de dezembro.

**Decisão atual:** usar 2.810 como orçamento exploratório de peças para os
dez designs, não autorizar automaticamente o corte de 2.810 ou de 3.890.
Não existe, com esses dados, justificativa para prometer o número exato que
evita simultaneamente ruptura e sobras.

## Evidência, skill e reprodução

A consulta BFS do grafo documental, via **graphify**, encontrou a dependência
de âncoras validadas para disponibilidade e reconstrução temporal. A leitura
direta de `PASSO_A_PASSO_ESTOQUE.md`, §5, confirmou que saldos sem data e
movimentos sem cobertura não permitem reconstruir disponibilidade. Isso
influenciou a análise: não descontar saldo não validado nem declarar que as
cores mais vendidas são necessariamente as mais procuradas.

Script: `scripts/analisar_temporada_fitness.py` (biblioteca padrão, banco
somente para leitura). Saída: `output/fitness_temporada_dez2026_abr2027/analise.json`.
O JSON reúne contagens, coortes, cenários, alocações, teste por design e contexto
do grafo. Contagens foram reconciliadas com a análise anterior; somas de
designs, cores e meses foram verificadas automaticamente.

A separação entre cenários e intervalos probabilísticos segue a distinção
metodológica apresentada em [Forecasting: Principles and Practice — Prediction
intervals](https://otexts.robjhyndman.com/fpp3/prediction-intervals.html).
Nenhuma série externa foi usada para estimar cores ou quantidades.
