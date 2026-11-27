# ROTEIRO E ESTRUTURA DE SLIDES PARA DEFESA DE TCC

**Título**: Previsão de Demanda em Varejo de Moda Utilizando XGBoost  
**Aluno**: Erik Estevam Martins Rodrigues Oliveira  
**Orientador**: Prof. Dr. Jacson Rodrigues Correia da Silva  
**Avaliador**: Prof. Dr. Marcelo Otone Aguiar  
**Instituição**: Universidade Federal do Espírito Santo (UFES) - CCENS - Departamento de Computação  
**Tempo Recomendado**: 20 minutos de apresentação + 15 minutos de arguição da banca

---

### Slide 1: Capa e Identificação
- **Elementos Visuais**: Brasão da UFES, Título em destaque, Nomes do Aluno, Orientador e Membro da Banca, Data e Local (Alegre, ES - 2026).
- **Fala Sugerida**: "Cumprimento a banca examinadora, professor orientador Jacson e professor Marcelo. Apresento o Trabalho de Conclusão de Curso intitulado Previsão de Demanda em Varejo de Moda Utilizando XGBoost, um estudo aplicado de engenharia de dados e aprendizado de máquina voltado à indústria têxtil capixaba."

---

### Slide 2: Contextualização e Motivação
- **Pontos-Chave**:
  - Dinâmica da Indústria da Moda: Ciclo de vida efêmero (semanas), forte sazonalidade e alta imprevisibilidade.
  - O Custo do Erro no Varejo:
    - *Subestimação*: Ruptura de estoque, venda perdida e frustração do consumidor.
    - *Superestimação*: Sobrestoque, capital de giro imobilizado e liquidações forçadas com destruição de margem.
  - Limitações dos métodos tradicionais de PCP (planilhas manuais e médias móveis ingênuas).
- **Fala Sugerida**: "A moda tem ciclos extremamente curtos. Se uma coleção atrasa ou é cortada na quantidade errada, o prejuízo é imediato. Na prática fabril, o PCP tradicional usa médias móveis ou intuição, que falham drasticamente em viradas de estação."

---

### Slide 3: O Problema de Pesquisa e Pergunta Central
- **Problema Operacional**: A indústria têxtil em estudo opera fábrica própria e 5 filiais de varejo/atacado, enfrentando gargalos de corte e descompassos entre o catálogo do ERP e o chão de fábrica.
- **Pergunta Central**: "Como um modelo preditivo baseado em árvores com gradiente descendente (XGBoost), enriquecido por sinais meteorológicos e macroeconômicos, pode superar heurísticas clássicas e orientar decisões fabris de corte e estoque?"

---

### Slide 4: Objetivos
- **Objetivo Geral**: Desenvolver, avaliar e validar um pipeline integrado de previsão hierárquica de demanda para varejo de confecção têxtil com XGBoost e fontes externas.
- **Objetivos Específicos**:
  1. Construir banco analítico relacional unificado a partir de 1,2 milhão de linhas do ERP Firebird;
  2. Auditar e sanear documentalmente inconsistências de estoque (Caso Top Natália);
  3. Integrar dados meteorológicos diários do INMET e séries econômicas do IBGE/PMC;
  4. Realizar validação temporal estrita (*walk-forward out-of-time*) comparando XGBoost, Random Forest e Baselines;
  5. Validar em teste cego na temporada de Verão e diagnosticar necessidades de corte na Coleção 77 Fitness;
  6. Traduzir predições em recomendações práticas de PCP.

---

### Slide 5: Arquitetura de Dados e Engenharia de ETL
- **Elementos Visuais**: Exibir `fig_etl_pipeline.png`.
- **Destaques**:
  - Extração de 43 tabelas do ERP Firebird via IBExpert e conversão para CSV/SQLite (185,6 MB).
  - Delimitação estrita de unidades: Matriz (fábrica = almoxarifado/corte, sem venda balcão) vs. Lojas 2 a 6.
  - Filtro documental rígido: Apenas saídas comerciais puras (CFOP 5.102/6.102, `MOV_OPC = 5`), segregando transferências (CFOP 5.152/5.409) e cancelamentos.

---

### Slide 6: Auditoria de Estoque: O Caso Top Natália
- **Contexto**: A confiabilidade do saldo é vital para modelos supervisionados.
- **O Fato**: Ao cruzar inventário físico e ERP, detectou-se 1 peça tamanho G recebida na Loja Rio Preto sob o cupom 168 sem lançamento contábil de baixa por transferência na Matriz.
- **Resolução**: Comprovação de envio físico e omissão de digitação no ERP Matriz, saneando o saldo analítico para exatamente 54 peças auditadas na rede (P=11, M=25, G=13, GG=5).
- **Lição Acadêmica**: Separação indispensável entre fluxo documental contábil e movimento físico de mercadorias.

---

### Slide 7: Integração de Fontes Públicas Abertas
- **INMET (BDMEP)**:
  - Mapeamento geodésico de cada filial para a estação automática mais próxima: A617 (Alegre - 25 km), A613 (Santa Teresa - 47 km), A736 (Ariranha - 60 km), A867 (Araranguá - 22 km).
  - 4.016 dias analisados e 96.384 medições horárias consolidadas em $T_{\max}$, $T_{\min}$, $T_{\text{méd}}$ e Precipitação ($P$).
- **IBGE / SIDRA**:
  - Tabela PMC 8882 (Tecidos, vestuário e calçados): 15.312 registros mensais, com índice de volume com defasagem de 30 dias para evitar *data leakage*.

---

### Slide 8: Desenho Experimental: Validação Temporal Estrita
- **Esquema Cronológico**: *Walk-Forward Out-of-Time*.
  - **Treino**: Histórico até 31/05/2026 (~80 mil séries).
  - **Validação**: 01/06/2026 a 23/08/2026 (12 semanas de inverno - afinação de hiperparâmetros e *early stopping*).
  - **Teste Cego**: 30/08/2026 a 18/10/2026 (8 semanas - abertura real de verão, nenhum dado visto no treino).
- **Níveis Hierárquicos**: Linha Macro, Coleção e Modelo individual.
- **Horizontes**: Semanas $H_1, H_2, H_3, H_4$.

---

### Slide 9: Modelos em Confronto: Boosting vs. Bagging
- **XGBoost (Chen & Guestrin, 2016)**:
  - Otimização sequencial de gradientes com expansão de Taylor de 2ª ordem.
  - Regularização $L_1$ e $L_2$ e manuseio nativo de valores ausentes por direção ótima padrão.
- **Random Forest (Breiman, 2001)**:
  - Paradigma de *Bagging* com amostragem aleatória de atributos ($m_{\text{try}} = \sqrt{m}$).
  - Redução assintótica de variância para dados esparsos.
- **Baselines**: Média Móvel de 8 semanas e Previsão Ingênua (*Lag 1*).

---

### Slide 10: Desempenho Preditivo Comparativo
- **Exibição**: Tabela Comparativa de Métricas (Tabela 4.1 da monografia).
- **Principais Conclusões**:
  - *No Nível de Modelo (granular)*: O Random Forest superou o XGBoost em MAE (1,62 vs 1,65) e RMSE (4,02 vs 4,32) em $H_1$, confirmando o teorema de Breiman sobre redução de variância em ruído estocástico.
  - *Nos Níveis de Coleção e Linha (agregados)*: O XGBoost dominou amplamente. Em Linha $H_2$, WMAPE de 61,1% contra 71,7% do RF.
  - *Viés Operacional*: XGBoost manteve viés moderado (+4,8% a +12,6%), enquanto o RF tendeu à superestimação excessiva (+18% a +33%).

---

### Slide 11: Prova Real na Abertura da Moda Praia
- **Elementos Visuais**: Exibir `fig_serie_temporal_praia.png` e Tabela 4.2.
- **Dados Impactantes**:
  - **Venda Real Observada**: 5.542 peças.
  - **Previsão XGBoost**: 5.528 peças (**Apenas -14 peças de erro, ou -0,25%!**).
  - **Previsão Random Forest**: 6.580 peças (+18,7% no nível coleção; 5.918 peças na soma *bottom-up* de modelos).
  - **Média Móvel 8s**: 3.465 peças (**Subestimou em 2.077 peças, erro de -37,5%**).
- **Conclusão de Negócio**: Se a empresa usasse a média móvel, teria sofrido um colapso por ruptura de arara e perda colossal de vendas no pico de setembro/outubro.

---

### Slide 12: Estudo de Ablação: O Valor das Fontes Externas
- **Exibição**: Tabela 4.3 (Modelo Interno Puro vs. Completo com Clima e IBGE).
- **Resultados**:
  - Em Coleção $H_2$: MAE reduziu de 94,02 para 88,63 (**melhora de 5,74%**) e WMAPE caiu 5,0 p.p. (86,3% para 81,3%).
  - Em Coleção $H_4$: Ganho de 2,86% no MAE e 2,4 p.p. no WMAPE.
  - Em Linha $H_2$ e $H_3$: Ganhos consistentes de +1,49% e +2,49%.
- **Insight**: Variáveis externas são fundamentais para horizontes médios ($H_2$ a $H_4$), onde a inércia dos *lags* semanais imediatos perde força preditiva.

---

### Slide 13: Interpretabilidade via Tree SHAP
- **Elementos Visuais**: Exibir `fig_feature_importance_shap.png`.
- **Hierarquia Aprendida pelo Modelo**:
  - **1º e 2º**: Média móvel 4 semanas (37,03 peças) e Lag 4 (32,32 peças) governam a velocidade da coleção.
  - **7º Lugar Geral**: **Chuva Acumulada Semanal (INMET)** com impacto médio de 4,58 peças. Semanas de tempestades e alta precipitação retraem sistematicamente as vendas das lojas de comércio de rua.
  - **Temperatura Máxima**: Impulsiona positivamente o volume de biquínis e maiôs.
  - **Índice PMC (IBGE)**: Fornece a calibragem de poder de compra do setor têxtil capixaba.

---

### Slide 14: Diagnóstico Operacional: Déficit na Coleção 77 Fitness
- **Elementos Visuais**: Exibir `fig_deficit_fitness_clo77.png` e Tabela 4.5.
- **O Problema Diagnosticado no Chão de Fábrica**:
  - O PCP abriu Ordens de Produção (OPs) programando apenas **3.347 peças** para a nova Coleção 77 Fitness.
  - A coleção homóloga anterior vendeu 4.961 peças, e o modelo projetou **4.950 peças** para o quadrimestre Dez/2026 a Mar/2027.
  - **Déficit Estrutural Diagnosticado**: **1.603 peças a menos** (cobertura de apenas 67,6%).
  - Detalhamento por modelo: Blusa Bianca (+182 peças), Macacão Daniele (+176), Calça Charlotte (+194).

---

### Slide 15: Recomendações Práticas para a Indústria
- **5 Diretrizes Acionáveis para o PCP Fabril**:
  1. *Corte Adicional Imediato da Coleção 77*: Programar ordem suplementar de 1.603 peças;
  2. *Planejamento por Código Físico Perene*: Desvincular o corte fabril do nome de catálogo anual cadastrado no ERP para mitigar canibalização;
  3. *Uso Híbrido dos Ensembles*: Adotar XGBoost para metas financeiras e compras de tecido agregadas; adotar Random Forest para balanceamento de grade fina e estoque de segurança por SKU;
  4. *Incorporação dos Gatilhos Meteorológicos*: Monitorar previsão do tempo (limiar de 30°C acelera praia em +35%; chuvas >15mm exigem remarcação ou promoções em canal digital);
  5. *Automatização Contínua do Pipeline*: Execução semanal do script de ingestão e *re-fitting*.

---

### Slide 16: Conclusões e Trabalhos Futuros
- **Conclusões**:
  - O trabalho integrou com êxito dados transacionais reais de ERP e dados públicos federais em uma arquitetura limpa e reproduzível;
  - Comprovou a superioridade dos modelos de aprendizado de máquina sobre heurísticas ingênuas (-0,25% de erro do XGBoost vs -37,5% da Média Móvel);
  - Demonstrou o valor científico e econômico da interpretabilidade (SHAP) e das covariáveis meteorológicas na indústria têxtil.
- **Trabalhos Futuros**:
  - Modelagem multivariada com dados de tráfego de e-commerce e redes sociais;
  - Otimização automática de curvas de grade (P, M, G, GG) via grafos de produto;
  - Teste de arquiteturas neurais de difusão temporal para novos lançamentos (*zero-shot forecasting*).
- **Agradecimentos e Abertura para Perguntas**.
