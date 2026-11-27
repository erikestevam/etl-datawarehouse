# ETAPA 1 — Seleção das bases, definição das KPIs e arquitetura inicial

**Projeto:** Inteligência de negócios para previsão de demanda e apoio ao planejamento de estoque e produção no varejo de moda  
**Data de referência da análise:** 17/09/2026  
**Equipe:** _preencher nomes_  

## 1. Tema, problema de negócio e relevância

O tema escolhido é o uso de *Business Intelligence* para acompanhar a demanda de produtos de moda por período, produto e filial e apoiar decisões de reposição, transferência e produção. O problema de negócio é reduzir a diferença entre o que é disponibilizado em cada loja e o que efetivamente é vendido, sem confundir ausência de venda com ausência de estoque.

Esse problema é relevante porque o varejo de moda combina sazonalidade, ciclos curtos de coleção, grande número de produtos e tamanhos, demanda intermitente e lojas localizadas em regiões climaticamente distintas. Decisões baseadas apenas no saldo atual ou em totais consolidados podem produzir excesso de estoque, ruptura, transferência desnecessária e planejamento de produção inadequado. A solução proposta deverá permitir responder, entre outras, às seguintes perguntas:

1. Quanto foi vendido e devolvido por semana, filial, coleção, modelo, cor e tamanho?
2. Quais produtos apresentam crescimento, queda, sazonalidade ou demanda intermitente?
3. Em quais lojas há maior risco de ruptura ou excesso, considerando apenas períodos com estoque historicamente comprovado?
4. Qual é a relação entre temperatura, chuva e demanda nas cidades das filiais?
5. Como o volume de demanda da empresa se compara à tendência mensal do segmento de tecidos, vestuário e calçados?
6. Qual é a acurácia das previsões em comparação com referências simples, e há viés sistemático de excesso ou falta?
7. Quais transferências e entradas de produção foram conciliadas e quais ainda possuem pendência documental?

## 2. Bases de dados selecionadas

### 2.1 Resumo das bases

| Base | Fonte e acesso | Período | Volume e variáveis | Formato e periodicidade | Situação em 17/09/2026 |
|---|---|---|---|---|---|
| Exportação transacional do ERP | Sistema operacional da empresa; extrações SQL locais | Vendas validadas de 15/04/2024 a 14/09/2026; produção até 15/09/2026 | 42 arquivos úteis e 1.154.817 registros importados. Tabelas principais: 56.977 movimentos, 495.348 itens, 17.886 produtos, 6 filiais, 2.488 movimentos de produção e 23.666 itens de produção. As tabelas brutas principais têm entre 9 e 413 colunas | Arquivos SQL e banco SQLite; eventos em nível transacional, consolidados semanalmente | Ingerida e auditada preliminarmente |
| INMET/BDMEP — dados meteorológicos históricos | Portal oficial do INMET: <https://bdmep.inmet.gov.br/> | Séries de longo prazo; o recorte pretendido cobrirá ao menos 2016–2026 e, quando disponível, 2000–2026 | O portal informa milhões de observações. O recorte será por estações próximas às filiais, com temperatura, precipitação, umidade, vento, pressão e radiação; a contagem exata será registrada após a extração | CSV; registros horários ou diários, agregados para dia/semana | Selecionada; ainda não integrada |
| IBGE/SIDRA — Pesquisa Mensal de Comércio, tabela 8882 | SIDRA/IBGE: <https://sidra.ibge.gov.br/Tabela/8882> | Janeiro/2000 a maio/2026 na consulta realizada | Recorte projetado de aproximadamente 1.268 combinações território–mês para Brasil, ES, SP e SC, antes da abertura por variável; índices e variações do volume de vendas do varejo por atividade, com foco em tecidos, vestuário e calçados | API/CSV/XLSX; mensal | Selecionada; ainda não integrada |
| IBGE — códigos dos municípios | IBGE: <https://www.ibge.gov.br/explica/codigos-dos-municipios.php> | Cadastro corrente, com atualização sistemática | Uma linha por município; código IBGE, nome e UF como atributos principais | Planilha/consulta web; atualização cadastral | Chaves já identificadas para as cidades das filiais |

As lojas serão associadas às seguintes localidades, conforme última confirmação do usuário em 10/10/2026: Jerônimo Monteiro/ES (filial 2, código IBGE 3203106), Muqui/ES (filial 3, 3203809), Colatina/ES (filial 4, 3201506), São José do Rio Preto/SP (filial 5, 3549805) e Sombrio/SC (filial 6, 4217709). A errata que invertia as filiais 5 e 6 foi revogada. A filial 1 continua sendo matriz/fábrica, fora do conjunto de lojas.

### 2.2 Principais variáveis do ERP

| Conjunto | Registros | Variáveis | Variáveis de maior interesse analítico |
|---|---:|---:|---|
| `raw_movimento` | 56.977 | 151 | movimento, empresa, filial, operação, situação, data, documento e referências operacionais |
| `raw_movimentoitens` | 495.348 | 76 | produto, filial, local, data, grade, quantidades Q01–Q14, quantidade total, cor e situação |
| `raw_produto` | 17.886 | 111 | produto, descrição, situação, modelo, artigo, cor, grade, grupo, coleção, marca, cadastro e atributos comerciais |
| `raw_filial` | 6 | 413 | código, nome, tipo e situação; somente os atributos necessários serão levados ao DW |
| `raw_movimentoproducao` | 2.488 | 9 | movimento de produção, data, empresa, operação, filial e liberação |
| `raw_movimentoproducaoitens` | 23.666 | 48 | ordem/parte, produto, data, situação, quantidades Q01–Q14, quantidade total e vínculos de movimento |
| `raw_produtolocal` | 28.154 | 51 | empresa, produto, filial, local, grade, saldos e reservas por posição de tamanho |

Após as transformações já realizadas, a camada analítica contém 150.016 fatos de venda/devolução e 2.037.955 combinações SKU–loja–semana em `fato_demanda_periodo`, entre 28/04/2024 e 13/09/2026.

### 2.3 Justificativa da escolha

A base do ERP fornece a granularidade necessária para análises de produto, tamanho, filial, operação e tempo. As bases públicas complementares atendem a duas lacunas: o INMET permite avaliar o efeito de temperatura e precipitação sobre a procura por roupas; a PMC/SIDRA fornece uma referência externa de longo prazo para distinguir mudanças internas de tendências do varejo de vestuário. Os códigos municipais do IBGE funcionam como chave geográfica comum entre filial e estação/território.

O conjunto é adequado para uma arquitetura de BI porque combina fatos transacionais de alto volume, dimensões cadastrais e séries externas temporal e geograficamente integráveis. Também permite análises descritivas, diagnósticas e preditivas, sem obrigar que o modelo de previsão seja tratado como resultado correto antes da validação temporal.

> **Ponto crítico de aderência ao enunciado:** a exportação do ERP é real, porém privada, e seu histórico validado possui cerca de 2 anos e 5 meses, não os 10 anos preferenciais. Portanto, a aprovação do professor para o uso híbrido deve ser obtida antes de considerar a seleção definitiva. As bases INMET e IBGE são públicas e têm mais de 10 anos, mas não substituem a demanda interna em nível de SKU. Se a disciplina exigir que todas as bases primárias sejam públicas, o projeto deverá ser reformulado para analisar apenas o mercado agregado de vestuário, e não a operação da empresa.

## 3. Análise preliminar da qualidade dos dados

| Achado | Evidência atual | Impacto e tratamento proposto |
|---|---|---|
| Histórico interno inferior a 10 anos | 15/04/2024 a 14/09/2026 no recorte de vendas validado | Limita sazonalidade de longo prazo; complementar com INMET e PMC e declarar a restrição |
| Fonte principal privada | Dados extraídos do ERP da empresa | Solicitar aprovação; não publicar dados brutos ou identificadores sensíveis no GitHub; versionar somente código, esquema e dados autorizados/anônimos |
| Datas ausentes ou incompatíveis com o corte | 4.504 itens sem data e 46 itens após 14/09/2026, chegando a 26/09/2026 | Quarentena no ETL, verificação com o cabeçalho do movimento e regra explícita de corte |
| Campos financeiros privados | O ERP possui campos de preço, custo, desconto e valores monetários | Excluir esses campos do DW analítico, dos painéis e dos dados publicados; utilizar somente quantidades e indicadores operacionais |
| Grade ausente | 18.183 itens sem grade | Permite análise por produto, mas restringe tamanho/variante; registrar membro “Não informado” e acompanhar taxa de completude |
| Classificação operacional dependente de chave composta | Uma mesma operação pode representar venda em uma filial e transferência em outra | Classificar por empresa–filial–operação e manter tabela de regras auditável |
| Estoque histórico ainda não validado | 100% das 2.037.955 linhas semanais estão sem `estoque_final`; fatos de estoque continuam vazios | KPIs de ruptura, cobertura e *sell-through* ficam condicionais até existirem âncoras históricas e cobertura comprovada |
| Esparsidade da demanda | 1.917.048 combinações semanais sem venda, cerca de 94,1% do total | Não excluir zeros; diferenciar zero de venda, produto fora da janela comercial e estoque desconhecido |
| Conciliação incompleta de transferências | Auditoria anterior encontrou linhas com diferenças e entradas/saídas sem par documental | Manter status de conciliação e não presumir perda ou entrada sem evidência |
| Vínculo de variante incompleto | Parte dos itens possui tamanho/posição, mas não encontra variante canônica | Construir variante a partir da grade Q01–Q14; código de barras será atributo opcional |
| Campos excessivos e potencialmente sensíveis | Algumas tabelas brutas possuem centenas de colunas | Aplicar minimização de dados e levar ao DW apenas atributos necessários e autorizados |

Um caso auditado, o produto Top Natalia, confirmou 54 peças no extrato das cinco lojas e 114 movimentos analisados. Esse resultado é útil para validar regras, mas não deve ser generalizado para todo o estoque. A entrada de uma peça G na filial 5 em 15/09 permanece dependente do documento da matriz para comprovar formalmente o vínculo com a saída registrada em 02/09.

## 4. KPIs propostos

### 4.1 KPIs disponíveis com os dados atuais

Por decisão de escopo e confidencialidade, não serão utilizados receita, preço, custo, desconto ou outros valores financeiros do ERP. Os indicadores serão calculados exclusivamente com quantidades e informações operacionais.

| KPI | Finalidade | Cálculo |
|---|---|---|
| Unidades vendidas brutas | Medir volume de saída comercial sem mascarar devoluções | `Σ quantidade_vendida` |
| Unidades devolvidas | Acompanhar retorno de mercadoria | `Σ quantidade_devolvida` |
| Demanda líquida | Medir o saldo entre venda e devolução | `Σ quantidade_vendida − Σ quantidade_devolvida` |
| Taxa de devolução | Identificar produtos ou lojas com retorno elevado | `Σ quantidade_devolvida / Σ quantidade_vendida × 100` |
| Crescimento de demanda | Identificar aceleração ou queda | `(demanda do período − demanda do período anterior) / demanda do período anterior × 100` |
| Participação da filial | Comparar contribuição das lojas | `demanda líquida da filial / demanda líquida total × 100` |
| Participação de coleção/modelo | Priorizar famílias relevantes | `demanda da coleção ou modelo / demanda total × 100` |
| Intermitência | Identificar séries com poucos períodos ativos | `períodos com venda / períodos elegíveis × 100`; complementar com intervalo médio entre vendas |
| Índice de conciliação de transferências | Medir confiabilidade documental do fluxo entre lojas | `quantidade conciliada / quantidade transferida × 100` |

### 4.2 KPIs condicionais à validação do estoque e à implementação da previsão

| KPI | Finalidade | Cálculo e condição |
|---|---|---|
| Taxa de ruptura | Medir indisponibilidade | `dias SKU–filial com estoque final zero / dias SKU–filial com estoque conhecido × 100`; não calcular com estoque desconhecido |
| Cobertura de estoque | Estimar quantos dias o saldo suporta | `estoque final / média diária recente da demanda`; exige saldo histórico confiável |
| *Sell-through* | Medir escoamento da disponibilidade | `unidades vendidas / (unidades vendidas + estoque final) × 100`, por coorte/período comparável |
| WMAPE da previsão | Avaliar erro relativo ponderado | `Σ|real − previsto| / Σ real × 100` |
| MAE da previsão | Medir erro médio em unidades | `média(|real − previsto|)` |
| Viés da previsão | Detectar excesso ou falta sistemática | `Σ(previsto − real) / Σ real × 100` |
| Ganho sobre o *baseline* | Verificar se o modelo agrega valor | `(erro_baseline − erro_modelo) / erro_baseline × 100` |

## 5. Análises temporais e perguntas analíticas

As análises serão feitas principalmente em granularidade semanal para reduzir a intermitência, mantendo possibilidade de detalhamento diário quando a qualidade permitir. Serão considerados:

- evolução semanal e mensal de unidades vendidas, demanda líquida e devoluções;
- comparação semana contra semana, mês contra mês e ano contra ano, respeitando o curto histórico interno;
- médias móveis de 4, 8 e 13 semanas;
- sazonalidade por mês, semana do ano, dia da semana, feriado e coleção;
- ciclo de vida do produto: lançamento, maturidade e fim de coleção;
- comparação entre filiais e regiões climáticas;
- associação entre demanda, faixas de temperatura e precipitação;
- comparação da tendência interna com o índice mensal de tecidos, vestuário e calçados da PMC;
- avaliação temporal de previsões com treino, validação e teste em ordem cronológica, sem sorteio aleatório;
- análise separada de itens novos, maduros e de demanda intermitente.

Perguntas prioritárias para os painéis:

1. Quais filiais, coleções e modelos explicam a maior parte da demanda em unidades?
2. Quais itens cresceram ou caíram nas últimas 4, 8 e 13 semanas?
3. Onde há devolução acima da média?
4. A demanda muda significativamente em semanas mais frias, quentes ou chuvosas?
5. O comportamento interno acompanha ou diverge do setor de vestuário no estado?
6. Quais SKUs têm demanda intermitente e exigem política diferente de reposição?
7. Quando houver estoque validado, quais lojas apresentam ruptura, excesso e baixa cobertura?
8. O XGBoost supera previsão ingênua, média móvel, último período e métodos para demanda intermitente?

## 6. Dimensões de análise

| Dimensão | Atributos principais | Hierarquias propostas |
|---|---|---|
| Tempo | data, dia da semana, semana, mês, trimestre, ano, feriado, estação do ano | dia → semana → mês → trimestre → ano |
| Produto | produto, descrição, modelo, artigo, grupo, coleção, marca, situação, data de cadastro | produto → modelo → coleção; produto → grupo |
| Variante | cor, grade, posição e tamanho, código de barras quando existente | variante → produto → modelo |
| Filial/Geografia | filial, município, código IBGE, UF, região | filial → município → UF → região |
| Operação | empresa, filial, código e descrição da operação, tipo de demanda, efeito físico e status | operação → classe de operação |
| Canal | canal de venda, quando preenchido e validado | canal → agrupamento de canal |
| Clima | estação, temperatura mínima/média/máxima, precipitação, umidade e faixas climáticas | observação horária → dia → semana; estação → município |
| Contexto econômico | território, atividade PMC, tipo de índice e mês de referência | atividade → total do varejo; UF → Brasil |
| Carga e qualidade | fonte, arquivo, data de extração, lote, regra aplicada e status de qualidade | registro → lote → fonte |

## 7. Modelo multidimensional proposto

Será adotada uma constelação de fatos com dimensões conformadas. A estrela principal atende aos painéis gerenciais; fatos especializados de estoque, produção e previsão reutilizam as mesmas dimensões.

### 7.1 Fato principal: `FatoDemandaSemanal`

**Granularidade:** uma linha por semana × filial × produto × variante, limitada à janela comercial válida do item. Para análises menos esparsas, será criada uma visão agregada por semana × filial × modelo/cor.

**Medidas:** quantidade vendida, quantidade devolvida, demanda líquida, número de transações e indicadores de disponibilidade conhecidos.

**Dimensões:** `DimTempo`, `DimProduto`, `DimVariante`, `DimFilial`, `DimGeografia`, `DimOperacao`, `DimCanal`, `DimClima` e `DimCarga`.

### 7.2 Fatos complementares

- `FatoVendaItem`: uma linha por item de movimento desdobrado por tamanho; preserva rastreabilidade transacional.
- `FatoEstoqueDiario`: uma linha por dia × filial × local × produto × variante; somente será carregada para intervalos com âncora e movimentos completos.
- `FatoProducao`: uma linha por evento de produção × ordem/parte × produto × variante.
- `FatoPrevisao`: uma linha por data de origem × horizonte × semana-alvo × filial × produto/modelo-cor, com valores previstos e realizados.
- `FatoMercadoMensal`: uma linha por mês × território × atividade da PMC, para referência externa.

```mermaid
flowchart LR
    DT[DimTempo] --> FD[FatoDemandaSemanal]
    DP[DimProduto] --> FD
    DV[DimVariante] --> FD
    DF[DimFilial] --> FD
    DG[DimGeografia] --> FD
    DO[DimOperacao] --> FD
    DC[DimCanal] --> FD
    DCL[DimClima] --> FD
    DQ[DimCarga e Qualidade] --> FD

    DT --> FE[FatoEstoqueDiario]
    DP --> FE
    DV --> FE
    DF --> FE

    DT --> FP[FatoProducao]
    DP --> FP
    DV --> FP
    DF --> FP

    DT --> FPR[FatoPrevisao]
    DP --> FPR
    DF --> FPR

    DT --> FM[FatoMercadoMensal]
    DG --> FM
```

As chaves substitutas serão inteiras. A dimensão de produto deverá preservar mudanças relevantes de cadastro por SCD Tipo 2 quando houver histórico confiável; correções puramente cadastrais poderão usar Tipo 1. O valor “Desconhecido” será empregado para chaves ausentes, mas não para substituir estoque desconhecido por zero.

## 8. Arquitetura inicial da solução de BI

```mermaid
flowchart LR
    A[ERP: exportações SQL] --> L[Landing / dados brutos imutáveis]
    B[INMET: CSV] --> L
    C[IBGE SIDRA e municípios: API/CSV] --> L
    L --> E[ETL em Python: validação, padronização, classificação e integração]
    E --> Q[Camada de qualidade e quarentena]
    E --> D[Data Warehouse dimensional em SQLite]
    D --> M[Camada semântica e métricas]
    M --> P[Power BI]
    D --> X[Pipeline de previsão XGBoost + baselines]
    X --> D
    P --> R[Dashboards gerenciais]
```

### Tecnologias propostas

- **Ingestão e ETL:** Python, `sqlite3`, Pandas e scripts versionados já existentes.
- **Armazenamento:** SQLite na entrega acadêmica, por ser reprodutível e já estar implementado; PostgreSQL poderá substituir o SQLite se houver necessidade de concorrência ou maior volume.
- **Modelagem e previsão:** XGBoost comparado com último período, média móvel, zero e métodos de demanda intermitente; validação temporal obrigatória.
- **BI:** Power BI, com medidas documentadas e filtros por período, filial, produto, coleção, tamanho, UF e clima.
- **Versionamento:** Git/GitHub para código, documentação, diagramas, dicionário de dados e amostras públicas ou anonimizadas. Dados privados brutos e credenciais não serão publicados.
- **Auditoria:** manifesto de carga, contagens antes/depois, regras de qualidade, rejeições em quarentena e rastreabilidade até arquivo/lote de origem.

### Fluxo de atualização

1. Extrair cada fonte para uma área bruta imutável, registrando origem, data, período e hash.
2. Validar esquema, chaves, datas, duplicidades, nulos e limites de corte.
3. Classificar operações por empresa–filial–operação e despivotar quantidades Q01–Q14.
4. Padronizar produto, variante, filial, município e tempo; agregar clima para dia/semana sem usar informação futura.
5. Carregar dimensões antes dos fatos e executar testes de reconciliação.
6. Atualizar tabelas agregadas, previsões e medidas do Power BI.
7. Publicar o painel somente quando as verificações de qualidade obrigatórias forem aprovadas.

## 9. Critérios de aceite e pendências antes da Etapa 2

1. Obter aprovação formal do professor para o uso da base privada do ERP em conjunto com bases públicas.
2. Baixar e catalogar o recorte INMET, escolhendo estações e regras para distância e falhas de observação.
3. Extrair a tabela 8882 do SIDRA para Brasil, ES, SP e SC e documentar a contagem final.
4. Resolver ou colocar em quarentena datas posteriores ao corte e itens sem data.
5. Concluir a classificação das operações e documentar vendas, devoluções, transferências, consignações e ajustes.
6. Definir âncoras de estoque com data e cobertura comprovadas; até lá, não divulgar ruptura, cobertura ou *sell-through* como indicadores calculados.
7. Validar o modelo estrela com consultas de reconciliação entre camada bruta, fato transacional e agregado semanal.
8. Registrar no README as limitações, os dados que podem ser publicados e as instruções de reprodução.

## 10. Referências e evidências utilizadas

- Documentação e artefatos locais do projeto: `STATUS_TCC.md`, `RELATORIO_DADOS15_09.md`, `PASSO_A_PASSO_ESTOQUE.md`, `PASSO_A_PASSO_EMPRESA.md`, `PASSO_A_PASSO_XGBOOST.md`, `database/README.md`, relatórios de metadados e banco `database/tcc_demanda_15_09.db`.
- INMET. BDMEP — Dados Históricos. <https://portal.inmet.gov.br/servicos/bdmep-dados-hist%C3%B3ricos>.
- IBGE/SIDRA. Pesquisa Mensal de Comércio — tabela 8882. <https://sidra.ibge.gov.br/Tabela/8882>.
- IBGE. Códigos dos Municípios. <https://www.ibge.gov.br/explica/codigos-dos-municipios.php>.

## 11. Conclusão da Etapa 1

A solução proposta acompanha demanda em unidades, devoluções, estoque, produção e previsão por tempo, produto, variante e filial, enriquecendo a análise com clima e contexto setorial. Receita, preço, custo, desconto e outros valores financeiros do ERP foram excluídos por confidencialidade. O DW já possui uma base analítica relevante para vendas e demanda semanal, mas os indicadores de estoque permanecem bloqueados por falta de histórico validado. A decisão mais importante antes da Etapa 2 é obter aprovação para o uso híbrido de dados privados e públicos; essa limitação não deve ser ocultada, pois altera a aderência ao enunciado e a possibilidade de publicar os dados no GitHub.
