# TCC — histórico, situação atual e próximos passos

Atualização documental em 05/11/2026 (seção 17): Ingestão da base `Dados25-10` concluída em `database/tcc_demanda_25_10.db`, integração das fontes externas no SQLite (SIDRA 8882 e INMET 2024-2026 via `scripts/etl_fontes_externas.py`) e resolução definitiva da transferência do Top Natalia confirmada pelo usuário.

Atualização documental em 10/10/2026: ver `ATUALIZACAO_PROJETO_20261010.md` para a apresentação de BI operacional concluída, a conferência de completude dos cadastros da base de 15/09 e o recebimento/inspeção de SIDRA, DTB e INMET. As fontes externas ainda não foram integradas ao SQLite. O recorte descritivo da apresentação não substitui o histórico dos experimentos do TCC documentado abaixo.

Atualizado em 05/10/2026. O novo pacote por coleção, linha e modelo/produto está em `output/demanda_colecoes/20261005_base24_09`; detalhes em `RESULTADO_MODELO_COLECOES.md` e execução em `PASSO_A_PASSO_COLECOES.md`. Usa os SQL de 24/09, sem variáveis financeiras, com corte em 20/09 e horizontes de 1 a 4 semanas. As seções abaixo preservam o histórico dos experimentos anteriores, incluindo a seção 16 sobre a base de 15/09. O modelo não está aprovado para automatizar produção.

## 1. Resumo executivo

Já existem uma base local SQLite, scripts de preparação e treinamento, experimentos reproduzíveis e uma planilha de conferência do Top Natalia preto. Foi concluída uma comparação temporal na base de 15/09, com teste final separado e documentação metodológica em rascunho. O trabalho estima vendas observadas, não demanda latente.

O modelo ainda **não está aprovado para orientar a produção**. No último experimento, a previsão constante zero venceu pelo MAE de validação. O XGBoost teve menor RMSE, mas não superou as referências em todos os critérios. Estoque, disponibilidade e produção ainda precisam ser incorporados de forma validada.

A auditoria do Top Natalia demonstrou por que saída física, venda, consignação e transferência precisam ser tratadas separadamente. O extrato posterior registra a entrada de uma peça G na filial 5 em 15/09; o vínculo documental com a baixa da matriz de 02/09 ainda depende do extrato da matriz.

## 2. Escopo acordado

- Filial 1: matriz/fábrica, não ponto de venda. Produção e transferências não são demanda do consumidor.
- Lojas (última confirmação do usuário em 10/10/2026, substitui a inversão informada anteriormente): 2 — Jerônimo Monteiro/ES; 3 — Muqui/ES; 4 — Colatina/ES; 5 — São José do Rio Preto/SP; 6 — Sombrio/SC.
- A errata anterior que invertia as filiais 5 e 6 foi revogada pelo usuário. Nenhum identificador de movimento nem saldo do ERP foi trocado; o mapeamento original é o correto. Estações INMET ainda exigem validação geográfica e de cobertura.
- Coleções: Fitness de 2023 em diante e Verão de 22-23 em diante. Outras coleções ficam fora do experimento.
- Unidade atual de previsão: empresa cadastral + modelo + coleção, reunindo cores, tamanhos e lojas. Sem modelo, há fallback por produto/coleção.
- Estoque deve continuar detalhado por filial, produto/cor e tamanho, mesmo com a previsão agregada.
- Alvo atual: vendas brutas semanais; devoluções separadas. Não representa automaticamente a demanda perdida por falta de estoque.
- Horizonte implementado: uma semana à frente, usando valores reais anteriores em cada origem de previsão.

## 3. O que foi feito e como

| Etapa | Como foi realizada | Resultado e ressalva |
|---|---|---|
| Levantamento do ERP | Exportações SQL do Firebird/IBExpert e relatórios Excel fornecidos pelo usuário | Material de estrutura, cadastros, vendas, estoque, transferências e produção |
| Entendimento do banco | Análise do DDL e mapas graphify | Chaves e dependências documentadas; substituição das associações apenas inferidas pelos relacionamentos declarados |
| Seleção dos arquivos | Scripts Python de inventário, limpeza e preparação | Separação das exportações úteis; limpeza destrutiva exige confirmação, não deve ser repetida como rotina |
| Banco local | Python e SQLite | Camada de origem, dimensões, fatos e views analíticas; consulta pelo DB Browser |
| Regras de negócio | Python/SQL, com classificação por filial e operação | Matriz separada das lojas, coleções filtradas e tratamento de status de movimentos |
| Base de aprendizado inicial | Python/SQL | Calendário denso SKU–loja–semana, defasagens e médias históricas |
| Primeiro fluxo de modelagem | Python, XGBoost e scikit-learn | Modelos direto e em duas etapas, métricas e referências simples |
| Restrição do escopo | Reconstrução das tabelas analíticas | Fitness 2023+ e Verão 22-23+, nas cinco lojas |
| Experimento agregado | `experimento_empresa.py` | Modelo/coleção somando lojas, cores e tamanhos; comparação incluindo referências na seleção |
| Execução reproduzível | Scripts PowerShell e Python | Cópia independente do SQLite por execução, logs e ZIP com resultados |
| Estoque e produção | Inventário das tabelas disponíveis e estrutura para complementos | Ainda não são features do modelo agregado; não houve reconstrução completa de toda a empresa |
| Estudo Top Natalia | Conciliação de extrato, registros do banco e esclarecimentos do usuário | Regras de efeito físico, consignação, cancelamentos e transferências testadas neste caso |
| Planilha Top Natalia | Geração programática em JavaScript, com fórmulas e verificações | Arquivo Excel com estoque final, diário, movimentos e conferência; sem alterar o banco |
| Documentação | Guias Markdown e relatório de pesquisa sobre XGBoost | Este documento consolida o histórico e as pendências |

OpenRefine, dashboards Power BI/Tableau e dados externos de clima foram discutidos. Não há nesta consolidação evidência de que tenham sido incorporados ao pipeline executado.

## 4. Estrutura e rastreabilidade dos dados

O projeto utiliza uma arquitetura analítica com origem preservada e camadas derivadas. Modelo estrela é uma organização para análise, não uma exigência de normalizar todas as tabelas operacionais da mesma forma. O Python pode consultar diretamente o SQLite; os scripts antigos de CSV não são requisito do fluxo atual.

A análise de DDL registrou 512 tabelas, 8.877 campos, 494 chaves primárias e 745 chaves estrangeiras, das quais 409 são compostas. As junções devem respeitar a chave inteira.

Relacionamentos confirmados no grafo existente:

| Origem | Destino | Utilização |
|---|---|---|
| `MOVIMENTOITENS.MOI_MOV` | `MOVIMENTO.MOV_COD` | Vincular item ao cabeçalho e status do movimento |
| `MOVIMENTOITENS.(MOI_EMP, MOI_PRO, MOI_FIL, MOI_LCD)` | `PRODUTOLOCAL.(PRL_EMP, PRL_PRO, PRL_FIL, PRL_LCD)` | Identificar o contexto completo do estoque |
| `MOVIMENTOPRODUCAOITENS.(MPI_POP, MPI_PRT)` | `PCPORDEMPRODUCAO.(POP_COD, POP_PRT)` | Vincular produção à ordem e parte |
| `MOVIMENTOPRODUCAOITENS.MPI_MPR` | `MOVIMENTOPRODUCAO.MPR_COD` | Vincular item de produção ao cabeçalho |

As colunas de grade Q01–Q14 precisam ser interpretadas junto ao cadastro de grade e convertidas em linhas de tamanho quando necessário. Não se deve somar todas as etapas de produção como se fossem peças concluídas diferentes.

Fontes: `metadata/analise-ddl/RELATORIO_FINAL_METADATA.md`, `metadata/analise-ddl/chaves_estrangeiras_confirmadas.csv` e `metadata/graphify-out/graph.json`.

## 5. Experimentos e resultados

### 5.1 Experimento SKU–loja

Execução: `output/execucoes/20260908_231729_252029/`.

O calendário tinha aproximadamente 1,96 milhão de combinações semanais. Cerca de 95,97% dos alvos eram zero após o tratamento de vendas líquidas negativas. O XGBoost direto apresentou WMAPE de teste de aproximadamente 146,58%, contra 100% da referência zero.

Muitas combinações sem vendas podem refletir demanda intermitente, descontinuação, início de ciclo, falta de disponibilidade ou combinação pouco vendida. Sem histórico de disponibilidade validado, não é possível atribuir todos os zeros a uma única causa.

### 5.2 Experimento por modelo/coleção para a empresa

Execução: `output/empresa/20260909_152820_993413/`.

- 1.067 grupos e 96.663 registros grupo–semana.
- 66,49% das semanas com vendas brutas zero na base agregada; no teste, aproximadamente 80,46% dos alvos são zero.
- Treino: alvos até 28/12/2025; validação até 26/04/2026; teste posterior até 23/08/2026.
- Foram identificados 114 grupos no teste não vistos no treino.
- Features: calendário, idade da série, defasagens de vendas, médias de 4 e 8 semanas, devoluções, preço e número de lojas com venda no período anterior.
- Estoque e produção complementares não foram usados como features neste experimento.

| Método | MAE validação | MAE teste | WMAPE teste | RMSE teste |
|---|---:|---:|---:|---:|
| Zero | 1,3142 | 1,0132 | 100,00% | 4,5844 |
| Última semana | 1,6051 | 1,3872 | 136,91% | 5,2868 |
| Média de 4 semanas | 1,4036 | 1,1660 | 115,08% | 3,9512 |
| XGBoost | 1,3699 | 1,2195 | 120,36% | 3,7003 |

O critério previamente implementado foi MAE de validação, incluindo as referências: selecionou zero. Isso evidencia uma limitação do experimento, não uma recomendação de produzir zero. O menor RMSE do XGBoost mostra uma vantagem nesse critério específico, insuficiente para aprovar uso operacional.

A redução de zeros após agregação não comprova isoladamente melhoria preditiva: granularidade, alvo e regras de calendário também mudaram. A previsão seguinte desta execução termina em 30/08/2026 e está desatualizada. O planejamento operacional está bloqueado; não existe quantidade de produção validada.

Fonte dos números: `metrics_empresa.json`, `auditoria_empresa.json` e relatórios associados da execução acima. O teste já foi examinado; novos ajustes precisam de validação temporal e de um novo período final reservado.

## 6. Caso auditado: Top Natalia preto — 007534.001

### 6.1 Identificação e regras observadas

Produto do banco 17204, modelo 8959, coleção FITNESS INVERNO 2026. Produtos homônimos de outra coleção não devem ser unidos por nome.

Foram analisados 114 movimentos do extrato, de 21/05/2026 a 08/09/2026. As entradas de produção conciliadas somam 97 peças. A ordem com quantidade planejada de 98 não comprova produção física de 98 nem perda de uma peça.

- Remessa consignada reduz estoque físico na loja, mas não é venda confirmada por si só.
- Devolução consignada devolve a peça ao estoque físico.
- Acerto consignado pode reconhecer venda sem nova baixa física: a peça já saiu na remessa.
- Vendas canceladas não devem gerar demanda nem nova baixa de estoque.
- O nome/código de operação não deve ser interpretado isoladamente, sem filial, status e comportamento do saldo.
- Alguns acertos já estavam contabilizados nos fatos de venda. Reintroduzi-los duplicaria a demanda.

### 6.2 Estoque reconstruído na planilha

Arquivo: `outputs/natalia_20260910/Estoque_Top_Natalia_Preto.xlsx`.

| Filial | PP | P | M | G | GG | Total físico | Em consignação, separado |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 — Matriz | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2 | 0 | 1 | 10 | 1 | 2 | 14 | 1 |
| 3 | 0 | 1 | 0 | 2 | 1 | 4 | 0 |
| 4 | 0 | 4 | 11 | 5 | 2 | 22 | 0 |
| 5 | 0 | 1 | 0 | 1 | 0 | 2 | 0 |
| 6 | 0 | 4 | 4 | 4 | 1 | 13 | 2 |
| Total | 0 | 11 | 25 | 13 | 5 | 54 | 3 |

Estes são saldos do extrato das cinco lojas, considerados atuais em 15/09/2026 porque o usuário confirmou que não houve vendas, transferências ou outros movimentos após a última linha de cada filial. O total confirmado é 54 peças: P=11, M=25, G=13 e GG=5.

A planilha contém as abas Estoque, Diario, Movimentos e Conferencia. Inclui 666 registros dia–filial, fórmulas e comparação de saldo total/grade com o extrato. As verificações realizadas na geração não apontaram diferenças nos 114 movimentos analisados.

### 6.3 Transferência pendente

Uma saída de quatro peças da matriz em agosto foi conciliada com entrada na filial 6 em 03/09, fora do corte do banco anterior.

O extrato posterior registra o recebimento de uma peça **G** na filial 5 em **15/09/2026**, documento 168, sequencial 542923, Integração 63821. O recebimento é compatível com a baixa de uma G na matriz em 02/09, documento 1267, item 536250, mas o arquivo das cinco lojas não contém a aba da matriz. Assim, a associação entre os dois lançamentos permanece uma hipótese até a conferência do documento/saída na matriz.

A peça P da filial 5 decorre da devolução de venda de 07/07. O acerto consignado de 31/07 não a retirou do saldo. Portanto, uma P no estoque não explica a G da transferência pendente.

Falta apenas confirmar no ERP/documentação da matriz o vínculo formal entre saída e recebimento. Não foi lançada entrada artificial nem classificada perda: o recebimento consta no extrato da filial 5.

## 7. Arquivos e fluxo de execução

| Arquivo | Papel |
|---|---|
| `scripts/cleanup_sql_exports.py` | Seleção/limpeza das exportações, com confirmação para exclusão |
| `scripts/prepare_sql_exports_for_sqlite.py` | Preparação/importação dos SQLs para SQLite |
| `scripts/build_local_db.py` | Construção das camadas locais e regras de negócio |
| `scripts/apply_factory_rules.py` | Ajustes relativos à matriz/fábrica |
| `scripts/build_xgboost_dataset.py` | Fatos filtrados e dataset semanal do fluxo SKU |
| `scripts/train_xgboost.py` | Treinamento do fluxo SKU |
| `scripts/executar_experimento.py` e `EXECUTAR_XGBOOST.ps1` | Orquestração do experimento SKU |
| `scripts/experimento_empresa.py` e `EXECUTAR_EMPRESA.ps1` | Fluxo atual agregado para as cinco lojas |
| `scripts/test_fluxo_xgboost.py` e `scripts/test_experimento_empresa.py` | Testes automatizados existentes |
| `PASSO_A_PASSO_XGBOOST.md` | Guia do fluxo anterior por SKU |
| `PASSO_A_PASSO_EMPRESA.md` | Guia principal do experimento atual |
| `output/research/relatorio_xgboost_tcc.docx` | Relatório de pesquisa existente sobre XGBoost |
| `outputs/natalia_20260910/Estoque_Top_Natalia_Preto.xlsx` | Entrega de conferência do estoque do caso auditado |

Não é necessário executar todos os scripts em sequência. Não rode novamente exclusões ou importações antigas apenas para treinar.

Para conferir o ambiente atual sem iniciar treinamento:

```powershell
cd "C:\Users\marke\Desktop\VS-Dados\dados23-07"
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1 -SomenteVerificar
```

Para reproduzir o experimento existente:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1
```

Isso não incorpora automaticamente as correções ainda pendentes nem atualiza os dados do ERP. O banco padrão é `database/tcc_demanda_01_09.db`; uma base compatível e atualizada pode ser informada com `-Banco`. Não use como origem uma saída do próprio experimento agregado. Cada execução cria uma cópia e um `resultados_empresa_para_enviar.zip`; preserve os resultados anteriores.

## 8. Próximos passos, em ordem

| Prioridade | Ação | Entrega/critério de conclusão |
|---|---|---|
| 1 | Vincular formalmente a saída da matriz à entrada da filial 5 | Documento de transferência/expedição que relacione a baixa de 02/09 ao recebimento de 15/09 |
| 2 | Registrar o estoque atual confirmado do Top Natalia | P=11, M=25, G=13 e GG=5, com origem no extrato das cinco lojas |
| 3 | Generalizar a classificação dos movimentos | Regras por filial/operação/status separando venda, estoque físico, consignação e transferência; testar outros produtos |
| 4 | Reconstruir disponibilidade e produção concluída | Histórico diário por SKU/filial, saldo inicial comprovado e identificação de períodos sem cobertura; desconhecido permanece nulo, não zero |
| 5 | Atualizar a extração e a base de análise | Corte comum e comprovadamente completo para vendas, estoque e produção |
| 6 | Definir horizonte de negócio | Prazo real de produção e transporte; escolher horizonte compatível, sem multiplicar mecanicamente a previsão de uma semana |
| 7 | Preparar novo experimento | Features de disponibilidade usando apenas informação conhecida na origem, separando falta de venda de falta de estoque quando houver evidência |
| 8 | Validar previsões e decisão operacional | Comparação temporal com zero, última semana e média móvel; métricas e custos de falta/excesso definidos antes da avaliação final |
| 9 | Consolidar a redação do TCC | Metodologia, decisões, resultados, limitações, estudo de caso e condições para uso prático |

Clima, calendário e promoções podem ser uma etapa posterior. Antes disso, a prioridade é corrigir a representação de vendas e disponibilidade. Para clima futuro, usar apenas informação que estaria disponível na data da previsão, não a temperatura observada posteriormente.

Não excluir semanas zero indiscriminadamente. Produção, estoque atual e tempo até venda ajudam a analisar escoamento, mas não substituem histórico de vendas e disponibilidade nem identificam automaticamente vendas perdidas.

## 9. Uso do graphify e limites desta atualização

Nesta atualização documental foi consultado o grafo existente `metadata/graphify-out/graph.json`, com **1.027 nós e 2.238 arestas**, e conferidos relacionamentos de movimentos, estoque e produção. O relatório correspondente é `metadata/graphify-out/GRAPH_REPORT.md`; há visualização em `metadata/graphify-out/graph.html`.

O grafo representa a estrutura do ERP, não todo o histórico posterior de experimentos. Por isso, este documento também utiliza guias, scripts, métricas salvas e as conclusões da conferência anterior da planilha. Os relacionamentos declarados no DDL não bastam, sozinhos, para provar o significado comercial de cada operação.

Não foi realizada nova extração semântica, reconstrução do grafo nem novo treinamento nesta atualização. O módulo Python graphify não estava disponível no runtime consultado; a consulta ao JSON existente foi feita com a biblioteca padrão. Não foi possível medir o consumo de tokens desta atualização; ele não deve ser registrado como zero. As contagens/custos históricos do grafo não medem esta documentação.

## 10. Cuidados de segurança e manutenção

- Preservar fontes e cópias de execução; não corrigir o ERP ou o SQLite sem evidência e registro da alteração.
- O relatório de DDL sinaliza credencial em texto claro em um arquivo de origem: não compartilhar exports completos sem revisão e remoção de segredos; avaliar troca da credencial se houve exposição.
- Os ZIPs de resultados contêm informações comerciais, mesmo sem clientes ou banco completo.
- Atualizar este documento após cada execução relevante, registrando pasta, corte de dados, regra alterada, métricas e pendências resolvidas.
- Distinguir sempre: implementado em código, executado com resultado, validado por evidência e proposto para próxima etapa.

## 11. Atualização de 15/09/2026: avanço na auditoria e preparação

O usuário informou que a G destinada à filial 5 aparentemente foi lançada sem envio físico. Isso foi registrado como hipótese, sem editar o ERP, cancelar a transferência ou aumentar o estoque da matriz. Confirmou também o envio de 1 P, 2 M e 1 G para Sombrio em 03/09. Essa grade corresponde à entrada já existente no extrato, item 538106, documento 165, Integração 63032. A data física relatada difere da saída contábil vinculada de 21/08; as quatro peças não foram duplicadas.

Foram criados:

- `scripts/avancar_estoque_demanda.py`: classifica todos os movimentos do escopo, desdobra a grade, concilia transferências e vínculos de produção e reconstrói estoque apenas com âncoras comprovadas.
- `database/validacao_estoque.json`: ocorrências documentadas e estrutura para saldos de referência; nenhuma âncora global foi presumida.
- `scripts/auditar_caso_natalia.py`: conferência independente do extrato com a nova classificação, preservando a planilha.
- `scripts/treinar_empresa_estoque.py`: prepara features históricas de estoque, exige um novo teste temporal e compara XGBoost com/sem estoque e referências simples quando os dados permitem.
- `scripts/test_estoque_demanda.py`: testes de regras, conciliação, reconstrução e limites temporais.
- `PASSO_A_PASSO_ESTOQUE.md`: guia atual da continuação, requisitos e comandos.

A primeira execução de auditoria processou 389.347 itens de 4.107 produtos, entre 25/04/2024 e 26/08/2026. Nenhum item ficou sem regra candidata de efeito físico e não houve diferença entre soma da grade e quantidade total. Isso não valida presença física, completude do export ou o significado de todas as operações por confirmação no ERP.

As transferências conciliadas por vínculo, filial e grade somaram 218.315 peças de cada lado. Foram encontradas 407 linhas de grade com diferença de quantidade, 2.704 linhas de saída sem entrada vinculada e 195 linhas de entrada sem saída conciliada. São pendências documentais no recorte, não perdas presumidas. Um documento pode ocupar várias linhas de grade.

A produção do Top Natalia conciliou oito entradas e 97 peças. A conferência independente dos 114 movimentos do extrato manteve o total registrado de 54 peças. Os saldos de setembro não foram misturados ao corte geral de agosto.

Dos 114 itens do extrato, 106 foram encontrados no SQLite. Um dos oito ausentes, item 532452, está datado de 25/08, apesar de a maior data registrada no banco ser 26/08. Isso reforça a necessidade de comprovar completude por fonte/filial, sem usar apenas a data máxima como garantia.

O novo dataset de aprendizado foi gerado e a tentativa de treinamento foi bloqueada antes do ajuste: estoque histórico validado ausente e ausência de período novo de teste a partir de 30/08. Não foram produzidas novas métricas de XGBoost nem ordem de produção. As features de produção ainda não foram incorporadas. A execução real do ajuste com estoque depende dos dados e do ambiente Python com os pacotes de aprendizado.

Passaram 14 testes automatizados, incluindo os seis testes anteriores. O hash SHA-256 confirmou que a origem SQLite não mudou na auditoria; a planilha original também foi verificada e preservada. Os resultados finais desta rodada e seus caminhos são registrados no guia de execução/relatório da entrega.

Próxima dependência externa: export atualizado e completo, saldos de referência com evidência/cobertura e confirmação do prazo real de produção/transporte. A contagem física das lojas e a regularização do lançamento G não podem ser realizadas apenas com os arquivos disponíveis.

## 12. Atualização de 16/09/2026: export atualizado

A exportação `dados15-09` foi completada e importada em `database/tcc_demanda_15_09.db`, preservando o banco de 01/09. Foram carregados 42 arquivos úteis, com 1.154.817 registros no manifesto, e a integridade SQLite foi aprovada.

A base semanal atualizada possui 150.016 fatos de venda/devolução e 2.037.955 combinações SKU–loja–semana. O recorte das lojas 2–6 e das 13 coleções foi mantido. A última semana completa é 13/09/2026; a previsão h1 seguinte é 20/09/2026.

A auditoria de estoque atualizada cobriu 397.697 itens. Conciliou 224.399 peças de transferências e 129.362 peças de produção com vínculos completos. A entrada do Top Natalia em Sombrio, 1 P, 2 M e 1 G, aparece em 03/09 e está vinculada à saída de 21/08. O extrato posterior de 15/09 registra uma entrada G na filial 5; ela ainda não está no banco, cujo corte termina em 14/09.

O novo recorte permite separar um teste posterior, 30/08–13/09, com 3.208 linhas agregadas e 5.013 vendas brutas. Entretanto, o modelo com estoque continua bloqueado: não há âncoras históricas validadas e os saldos sem data comprovada não foram usados como substituto. Não foram geradas métricas novas nem recomendação de produção.

## 13. Atualização de 17/09/2026: conciliação posterior do Top Natalia

Foi conferido `Extrato_filiais.xlsx`, com uma aba para cada loja. Em 15/09 a filial 5 registrou uma transferência de entrada da matriz de uma unidade no tamanho G, deixando seu saldo em P=1 e G=1. O saldo consolidado confirmado pelo usuário para as cinco filiais é P=11, M=25, G=13 e GG=5, totalizando 54 peças.

As últimas linhas de cada filial são consideradas válidas em 15/09 porque não ocorreram movimentos posteriores: filial 2 em 15/09, filial 3 em 08/09, filial 4 em 28/08, filial 5 em 15/09 e filial 6 em 03/09. Data anterior não representa ausência de estoque nem exige preenchimento artificial de zeros.

O extrato confirma o recebimento na filial 5, mas não prova sozinho que ele corresponde à baixa G de 02/09 na matriz, pois a matriz não está no arquivo. O próximo passo operacional é obter o documento/expedição da matriz que conecte esses lançamentos e, em seguida, importar uma extração que inclua 15/09 antes de usar essa entrada em qualquer feature histórica.

## 14. Atualização de 18/09/2026: corte validado e âncoras auditáveis

Foi validado o banco `database/tcc_demanda_15_09.db`: `PRAGMA integrity_check` retornou `ok`, a origem permaneceu inalterada durante a auditoria e o corte de movimentos do escopo termina em 14/09/2026. Para o produto Top Natalia preto (17204), as últimas datas no SQLite por filial coincidem com os extratos: filial 2 em 02/09, filial 3 em 08/09, filial 4 em 28/08, filial 5 em 31/07 e filial 6 em 03/09.

Foram incluídas 20 âncoras validadas em `database/validacao_estoque.json`, cobrindo os quatro tamanhos P, M, G e GG, nas cinco lojas e no local 1. Cada âncora registra data do saldo, sequencial de evidência, cobertura até 14/09, data em que se tornou conhecida e confirmação de cobertura de movimentos e locais. A auditoria reconstruiu 384 registros dia–tamanho sem saldo negativo ou movimento não classificado no intervalo.

No fim de 14/09, o saldo reconstruído é P=11, M=25, G=12 e GG=6. O estoque atual informado pelo usuário em 15/09, P=11, M=25, G=13 e GG=5, é coerente com a entrada de uma G na filial 5 e a saída de uma GG na filial 2, ambos em 15/09 e fora do corte SQLite. As âncoras têm `conhecido_em=17/09`; por isso, elas servem à auditoria e não podem alimentar retrospectivamente o treino do XGBoost.

O resultado auditável está em `output/estoque/20260918_090335_504166/`, com o banco derivado, `auditoria.json`, relatório e ZIP. O modelo ainda não recebe estoque histórico completo: as âncoras cobrem somente o Top Natalia, e o agregador exige cobertura de todos os produtos/tamanhos do grupo antes de criar uma feature de estoque para treinamento.

Foi criado também `scripts/gerar_ancoras_corte_erp.py` para ampliar a coleta. No corte de 14/09, ele encontrou 56.510 saldos produto–filial–local–tamanho de 4.133 produtos elegíveis, sem chave duplicada. Como `PRODUTOLOCAL` não registra a data de seu saldo, as 56.510 linhas foram exportadas somente como candidatas, com `validado=false`, em `output/ancoras/20260918_090804_515577/`. Elas não foram incorporadas à auditoria nem ao modelo. A validação exige um relatório do ERP que declare saldo de fechamento, data e cobertura de todos os locais; somente então o script pode ser executado com a confirmação explícita.

## 15. Atualização de 22/09/2026: caso Maiô Tassia e previsão exploratória

Foi conferido o extrato consolidado das seis filiais para o **Maiô Tassia preto**, referência `232-6`, código informado no ERP `006986.001`. O saldo final do extrato, em 15/09/2026, é P=3, M=3, G=1 e GG=1, total de 8 peças. A última linha é uma remessa consignada na filial 5, que reduz uma peça M no saldo disponível. O extrato consolida a empresa, mas a reconstrução de cada loja deve sempre agrupar os movimentos pela coluna `Filial` e conciliar transferências nas duas pontas.

No banco `database/tcc_demanda_15_09.db`, a tabela bruta `raw_produtolocal` contém o saldo exportado das demais cores da mesma referência, somando filiais 1 a 6: Azul Royal=10, Coral=14, Laranja=26 e Verde=1, total de 51 peças. Essas linhas não são âncoras auditáveis porque a tabela não informa data de fechamento. Para o preto, a mesma fonte apresenta 9 peças, uma M a mais que o extrato; a diferença é compatível com a peça em remessa consignada. Portanto, o saldo auditado do preto continua sendo 8 e não se deve somar os dois saldos como se fossem fontes independentes.

Foi criado `scripts/prever_lancamento_maio_tassia.py`, que lê o SQLite em modo somente leitura e grava apenas uma saída derivada. O script treina XGBoost exclusivamente com as versões pretas do Maiô Tassia que tiveram vendas observadas (referências 189-6, 220-6 e 232-6), usando calendário semanal, idade desde a primeira venda observada, lags de demanda e preço de lançamento informado na execução. A validação simula a referência 232-6 como lançamento novo, sem usar dados posteriores a ela; depois, o ajuste final usa todo o histórico anterior ao corte para estimar as primeiras semanas da nova disponibilidade.

Uma execução de teste para lançamento em 01/10/2026, horizonte de quatro semanas e preço assumido de R$ 140,00 gerou 14,39 peças de demanda prevista no total. O erro da validação foi MAE=2,74 e WMAPE=365,07% em apenas quatro semanas observadas. Esse resultado é exploratório: não pode definir quantidade de produção nem ser apresentado como demanda não atendida. Ele ainda mede vendas registradas condicionais à disponibilidade, pois faltam estoque histórico completo, data comprovada de disponibilização por filial, preço futuro confirmado e informações de promoção.

Os próximos passos para esse produto são: confirmar o preço e a data efetiva do novo lote; obter saldos e movimentações históricas por filial para todas as cores; ampliar o histórico comparável com as cores da mesma linha apenas após registrar suas diferenças; e repetir os backtests de lançamento antes de calcular um cenário de produção com estoque de segurança.

## 16. Atualização de 24/09/2026: metodologia e teste final

Foi executado o experimento empresarial atualizado sobre `database/tcc_demanda_15_09.db`, sem alterar a origem. A cópia de trabalho, auditorias, modelo, métricas e ZIP estão em `output/empresa/20260924_103324_142219/`. A execução conciliou 154.191 vendas brutas e 6.970 devoluções com os fatos. O escopo manteve lojas 2–6, 13 coleções Fitness 2023+/Verão 22-23+ e 1.075 grupos modelo/coleção.

Foi separado como teste final o período 30/08–13/09/2026 (3 semanas-alvo), após validação até 26/04 e desenvolvimento até 23/08. O número de árvores foi determinado na validação; o XGBoost final foi reajustado apenas com dados anteriores ao teste. Ressalva: 3.208 linhas e 5.013 vendas totais do período já apareciam no relatório de extração, mas as métricas de erro não tinham sido calculadas nem usadas para ajuste. Esse conhecimento descritivo foi documentado; não ajustar novamente sobre esses erros.

O teste contém 3.208 grupo-semanas, 1.074 grupos e 5.013 vendas observadas; 69,17% dos alvos são zero. Métricas MAE/RMSE/WMAPE/viés:

| Método | MAE | RMSE | WMAPE | Viés |
|---|---:|---:|---:|---:|
| Zero | 1,563 | 4,876 | 100,00% | −100,00% |
| Última semana | 2,050 | 5,154 | 131,18% | −0,36% |
| Média móvel de 4 semanas | 1,577 | 3,989 | 100,94% | −31,37% |
| XGBoost | 1,580 | 3,984 | 101,14% | −12,40% |

Na validação, zero venceu por MAE (1,314), à frente de XGBoost (1,370), média móvel (1,404) e última semana (1,605). No teste, zero manteve menor MAE/WMAPE; XGBoost teve RMSE ligeiramente menor. Portanto, não há superioridade consistente nem recomendação operacional de produção. Em 11 grupos inéditos (19 observações), XGBoost também ficou atrás da média móvel em MAE (6,00 contra 5,02). Há variação por faixa de volume, detalhada em `subgrupos_teste_final.json`.

Foi criado `METODOLOGIA_RESULTADOS_TCC2.md` como rascunho de redação, com desenho, variáveis, divisão temporal, métricas, resultados e limites. O guia `PASSO_A_PASSO_EMPRESA.md` agora indica a base atualizada e a divisão final. A previsão futura do pacote é para 20/09 e já está desatualizada em 24/09; o planejamento registrou `PREVISAO_FORA_DA_SEMANA_ATUAL_OU_SEGUINTE`, portanto não gerou quantidade operacional.

Próximas ações para fechar a versão acadêmica: adaptar o rascunho ao texto e normas da UFES; confirmar completude e corte por filial com o ERP; discutir limites do teste curto e da exposição prévia aos totais; não fazer ajustes sobre este teste; para experimento revisado, coletar disponibilidade histórica validada e reservar um novo período final. O caso Tassia segue complementar, não evidência central.

## 17. Atualização de 05/11/2026: Base 25/10, Resolução do Top Natalia e Integração das Fontes Externas

Em 05/11/2026 foram concluídos três marcos estruturantes:

1. **Resolução da transferência do Top Natalia (Passo 3)**:
   * O usuário confirmou explicitamente que a peça **G** recebida na filial 5 em 15/09/2026 (documento 168, sequencial 542923) foi enviada fisicamente pela matriz, sendo a ausência de registro de baixa no ERP da matriz decorrente de omissão humana no lançamento contábil/operacional.
   * O registro em `database/validacao_estoque.json` foi atualizado para `CONFIRMADO_ENVIO_FISICO_MATRIZ_OMISSAO_SISTEMICA_HUMANA`. O estoque físico consolidado das lojas permanece confirmado em **54 peças** (P=11, M=25, G=13, GG=5) e a hipótese de perda física ou descompasso documental foi encerrada. O lançamento de entrada consta formalmente no banco atualizado (`MOI_COD: 542923`).

2. **Ingestão da base `Dados25-10` (Passo 1)**:
   * Criado o script `scripts/ingerir_base_25_10.py` e gerado o banco `database/tcc_demanda_25_10.db` (185,6 MB).
   * Respeitada a regra de precedência: 38 tabelas carregadas diretamente de `Dados25-10` e 5 tabelas complementadas de `Dados24-09` (`MOVIMENTOPRODUCAO`, `MOVIMENTOPRODUCAOITENS`, `NOTAFISCALITENS`, `MODELOCUSTOPRECOVENDA`, `NCM`).
   * Foram importados 1.217.512 registros no total, com criação dos índices analíticos e aprovação estrita no `PRAGMA integrity_check`.
   * A janela de eventos operacionais avançou: `raw_movimento` agora estende-se até **23/10/2026** e `raw_movimentoitens` até **30/10/2026**, adicionando mais de um mês de dados reais em relação ao corte anterior de setembro.

3. **ETL e Carga das Fontes Externas (Passo 2)**:
   * Implementado o script reexecutável `scripts/etl_fontes_externas.py`, que carregou diretamente no SQLite as seguintes tabelas analíticas:
     * `ext_ibge_pmc`: 15.312 registros da Pesquisa Mensal de Comércio (tabela 8882 do SIDRA), cobrindo receita nominal e volume de vendas de tecidos, vestuário e calçados para Brasil, ES, SP e SC (2000 a 2026), preservando símbolos originais (`-`, `..`, `X`).
     * `ext_inmet_estacoes`: metadados e coordenadas das 4 estações de referência (A617 Alegre/ES, A613 Santa Teresa/ES, A736 Ariranha/SP e A867 Araranguá/SC).
     * `ext_inmet_clima_diario`: 4.016 registros diários agregados com temperatura média, máxima, mínima, precipitação total e contagem de leituras horárias válidas (2024 a 2026).
     * `ext_inmet_clima_horario`: 96.384 registros horários observados.
     * `ext_filial_geografia`: cadastro georreferenciado das 6 filiais da empresa, com endereços, códigos municipais IBGE e cálculo das distâncias geodésicas até as estações meteorológicas de referência.
