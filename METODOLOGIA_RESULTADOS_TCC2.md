# Rascunho de Metodologia e Resultados — TCC 2

Atualizado em 24/09/2026. Texto-base a adaptar às normas da UFES e à versão integral do TCC.

## Metodologia

### Desenho e escopo

Estudo quantitativo aplicado de previsão temporal, comparando XGBoost e referências simples para estimar vendas semanais registradas com horizonte de uma semana. O alvo é **vendas brutas observadas**, uma aproximação limitada da demanda: sem histórico validado de disponibilidade, ausência de venda não prova ausência de procura nem quantifica venda perdida.

A fonte é `database/tcc_demanda_15_09.db`, derivada da extração do ERP concluída em 15/09/2026. A população analítica abrange lojas 2–6; a filial 1 é fábrica/matriz e não ponto de venda. Incluem-se 13 coleções Fitness 2023+ e Verão 22-23+. A unidade é grupo–semana: empresa + modelo + coleção, agregando cores, tamanhos e as cinco lojas; sem modelo, empresa + produto + coleção. Entram grupos com ao menos um evento no recorte. Vendas são alvo bruto; devoluções ficam separadas. Transferências e movimentos de estoque não são vendas ao consumidor.

### Tratamento, variáveis e divisão dos dados

`scripts/experimento_empresa.py` copia o SQLite e reconstrói os fatos semanalmente, sem modificar a origem. As semanas sem venda entre o primeiro evento e o corte global são representadas por zero de venda registrada; isso não implica disponibilidade comprovada. Os totais agregados são conciliados com os fatos de origem.

As features são identificador categórico do grupo, mês, semana e ano do alvo; vendas defasadas em 1, 2, 4 e 8 semanas; médias de 4 e 8 semanas; devoluções e lojas com venda na semana anterior; preço unitário médio anterior; e idade da série em semanas. Estoque, clima, promoções e produção não entram no modelo principal por falta de cobertura histórica validada e temporalmente alinhada. Devoluções são contexto, não subtração do alvo.

Treino: alvos até 28/12/2025. Validação: 04/01–26/04/2026. Desenvolvimento e ajuste final: 03/05–23/08/2026. Teste final: 30/08–13/09/2026, com três alvos semanais (30/08, 06/09 e 13/09). Escolhe-se na validação o método de menor MAE, incluindo referências. A parada antecipada do XGBoost usa apenas validação; seu número de árvores é congelado e o modelo final é reajustado com todo o período anterior ao teste. As métricas do teste não participam de seleção ou ajuste.

Ressalva de transparência: o relatório de extração já divulgava o número de linhas e a soma das vendas do intervalo final (3.208 linhas e 5.013 unidades). Os erros comparativos não haviam sido calculados nem usados para decisões de modelagem. Portanto, há exposição descritiva prévia, não cegamento completo; não se deve ajustar o modelo com base nos erros reportados aqui. Um novo ajuste exigirá novo período futuro reservado.

### Métodos e métricas

Comparam-se: previsão zero; repetição da semana anterior; média das últimas quatro semanas; e XGBoost (`reg:squarederror`, 500 árvores máximas, taxa de aprendizagem 0,05, profundidade 6, `min_child_weight=5`, `subsample=0,8`, `colsample_bytree=0,8`, `reg_alpha=0,1`, `reg_lambda=1`, `hist`, semente 42, quatro processos, parada após 50 iterações sem melhora). A validação selecionou a referência zero pelo MAE. O XGBoost final usou 94 árvores (melhor iteração 93 na validação).

MAE é o erro absoluto médio em peças por grupo-semana; RMSE penaliza mais os erros grandes; WMAPE é erro absoluto agregado dividido pelas vendas observadas absolutas; viés percentual negativo indica subprevisão. WMAPE acima de 100% é possível e não significa percentual de previsões corretas. Para subgrupos, inédito significa ausente do ajuste final. O volume histórico é separado pela mediana de 117 vendas por grupo: baixo até 117, alto acima de 117, ou sem venda pré-teste.

## Resultados

### Cobertura e conciliação

Há 150.016 linhas de fatos de venda/devolução, 2.037.955 combinações SKU–loja–semana antes da agregação e 99.879 observações grupo–semana depois, em 1.075 grupos. As vendas e devoluções agregadas conciliam com os fatos: 154.191 vendas brutas e 6.970 devoluções. Zeros: 94,07% no nível SKU–loja; 66,57% após agregação.

| Conjunto | Alvos | Linhas | Zeros |
|---|---|---:|---:|
| Treino | 05/05/2024–28/12/2025 | 61.462 | 61,76% |
| Validação | 04/01/2026–26/04/2026 | 16.592 | 73,41% |
| Desenvolvimento | 03/05/2026–23/08/2026 | 17.542 | 80,46% |
| Teste final | 30/08/2026–13/09/2026 | 3.208 | 69,17% |

O teste representa 1.074 grupos e 5.013 vendas observadas. Embora haja 1.075 grupos no histórico, nem todos aparecem em cada conjunto.

### Métricas comparativas

| Método | MAE validação | MAE teste | RMSE teste | WMAPE teste | Viés teste |
|---|---:|---:|---:|---:|---:|
| Zero | **1,314** | **1,563** | 4,876 | **100,00%** | −100,00% |
| Última semana | 1,605 | 2,050 | 5,154 | 131,18% | −0,36% |
| Média móvel de 4 semanas | 1,404 | 1,577 | 3,989 | 100,94% | −31,37% |
| XGBoost | 1,370 | 1,580 | **3,984** | 101,14% | −12,40% |

A referência zero venceu pelo MAE de validação e também teve menor MAE/WMAPE no teste. XGBoost obteve o menor RMSE, por margem pequena frente à média móvel. Não existe superioridade consistente do XGBoost; os resultados não justificam uso operacional para decidir produção. A previsão zero é uma referência de comparação, não uma recomendação de produzir zero.

### Subgrupos e discussão

Onze grupos inéditos no ajuste final contribuíram com 19 observações; neles, média móvel teve MAE 5,02 e WMAPE 75,66%, enquanto XGBoost teve MAE 6,00 e WMAPE 90,45%. O subconjunto é pequeno e os valores são apenas descritivos. Nos grupos vistos (1.063 grupos; 3.189 observações), XGBoost teve MAE 1,55 e WMAPE 101,41%, quase empatado com média móvel (1,56; 101,60%) e pior que zero em MAE/WMAPE.

Grupos de baixo volume histórico somaram 2.108 vendas; XGBoost teve MAE 1,25 e WMAPE 86,07%, melhor que as referências nesse subgrupo. Grupos de alto volume somaram 2.622 vendas; zero apresentou menor MAE (1,82) que XGBoost (2,07). Grupos sem venda pré-teste somaram 283 vendas no teste; média móvel teve MAE 0,69, XGBoost 0,88 e zero 0,89. Essa heterogeneidade não altera a decisão global nem deve ser usada para seleção pós-hoc por segmento.

A concentração de zeros pode refletir intermitência, início/fim do ciclo, indisponibilidade ou falta de registro. Sem estoque disponível histórico por produto, tamanho e loja, as causas não são distinguíveis. MAE e RMSE podem apontar modelos diferentes: o primeiro representa erro típico, e o segundo dá peso maior a erros grandes. Como zero obtém WMAPE de 100% quando todas as vendas são não negativas, métrica alguma deve ser lida isoladamente.

O teste contém apenas três semanas; a completude das extrações por filial precisa ser confirmada. O cadastro atual pode refletir alterações retroativas; a agregação por modelo/coleção pode ocultar ruptura de cor/tamanho; grupos sem qualquer evento não são incluídos; e não há associação de vendas a lotes para medir escoamento. Estoque, clima e produção não foram usados. A previsão h1 de 20/09/2026 está defasada em relação à execução de 24/09 e não é recomendação atual.

O resultado conclui a comparação retrospectiva prevista, não uma recomendação de produção nem uma estimativa de demanda potencial. Para a etapa seguinte, obter histórico de disponibilidade com cobertura, datas efetivas de lançamento, promoções e prazo de abastecimento; definir novo desenho e reservar outro teste temporal antes de ajustes. O caso Maiô Tassia, inclusive a previsão anterior de 14,39 peças sob preço assumido, permanece exploratório e não integra a evidência central.

## Artefatos de reprodução

- Fonte: `database/tcc_demanda_15_09.db` (lida sem alteração).
- Código: `scripts/experimento_empresa.py`.
- Execução: `output/empresa/20260924_103324_142219/`.
- ZIP: `output/empresa/20260924_103324_142219/resultados_empresa_para_enviar.zip`.
- Relatórios detalhados: `metrics_empresa.json`, `auditoria_empresa.json`, `subgrupos_teste_final.json`; previsões por série na cópia `experimento_empresa.db`.
- Comando: `powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1 -Banco .\database\tcc_demanda_15_09.db`.
