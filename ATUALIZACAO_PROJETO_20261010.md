# Atualização do projeto — 10/10/2026

Complemento em 15/10/2026: usuário forneceu links Google Maps das filiais 3–6. Foram extraídas as coordenadas dos pontos `!3d/!4d`, não o centro da câmera `@`. O link de Muqui aponta à Farmes; o usuário confirmou ser o mesmo ponto da filial 3. Metadados em `metadata/pontos_filiais_20261015.json` e destinos resolvidos em `output/auditoria_inmet_filiais/20261015/filial_*_maps.json`. A filial 2 mantém o candidato OSM de endereço correspondente. Auditoria reexecutada pelos pontos em `output/auditoria_inmet_filiais/20261015/`, sem alterações ao SQLite ou treinamento. Localização fornecida não equivale a representatividade meteorológica validada. O grafo de 10/10 ainda não incorpora estes complementos.

Complemento em 12/10/2026: o usuário autorizou especificamente as consultas dos cinco endereços ao Nominatim/OSM. Elas foram executadas; o bloqueio relatado na seção 8 é histórico. A filial 2 teve correspondência no número e estabelecimento; a filial 5 retornou apenas a rua; Muqui retornou avenida de nome diferente e não foi aceito; os shoppings não retornaram resultados. Não houve aprovação automática de coordenadas nem carga no SQLite. Ver `output/auditoria_inmet_filiais/20261010/geocodificacao/RELATORIO_20261012.md`. O grafo de 10/10 permanece uma fotografia anterior a este complemento.

Consolidação das decisões e verificações realizadas nesta conversa depois do registro de 05/10. Não representa nova extração do ERP, novo treinamento nem integração das fontes externas ao SQLite. Os resultados numéricos abaixo remetem às conferências de 06/10 e ao corte explicitamente indicado.

## 1. Dois escopos distintos

O TCC mantém o histórico de experimentos e planejamento documentado em `CONHECIMENTO_ATUAL_20261005.md`, `RESULTADO_MODELO_COLECOES.md` e nos guias de execução. A apresentação da disciplina de BI foi revisada para um escopo exclusivamente descritivo: cadastros, produção, transferências, estoque atual comprovado e qualidade. Isso não elimina nem invalida os experimentos anteriores.

A apresentação revisada está em `outputs/opitativa_bd_operacional/opitativa_bd_operacional.pptx`: 13 slides em 16:9, com notas de fala incorporadas. Foi feita com a skill codex-ppt, ferramenta integrada image_gen e montagem pelo script da skill. O original `outputs/opitativa_bd_moderno/opitativa_bd_moderno.pptx` foi preservado. Cada slide é uma imagem completa, sem elementos gráficos individualmente editáveis.

Documentação da revisão: `outputs/opitativa_bd_operacional/README.md`, `outline.md`, `speech.md`, `deck_spec.json` e `slide_jobs.json`. Os fatos operacionais e os cinco painéis apresentados são propostas, não mudanças já executadas no banco. A apresentação revisada exclui previsão, XGBoost, vendas semanais e métricas de erro. O SIDRA não consta como fonte da versão revisada; pode entrar posteriormente como contexto econômico descritivo mediante revisão explícita do roteiro.

## 2. Cadastro: total não é elegibilidade universal

Fonte da conferência: `database/tcc_demanda_15_09.db`, não a base de 24/09.

| Critério | Cadastros |
|---|---:|
| Linhas de raw_produto e pares únicos empresa/código | 17.886 |
| Modelo, coleção, cor e grade identificados em dim_produto | 16.941 |
| Completos nos quatro atributos e situação A | 16.799 |
| Não atendem aos quatro atributos | 945 |
| Recorte Fitness 2023+ e Verão 22–23+ | 4.133 |
| Recorte com movimentos nas lojas 2–6 | 3.465 |

O recorte possui 1.919 cadastros Fitness e 2.214 Verão. Os 3.465 com movimentos também estavam ativos na conferência. Completude não comprova estoque, venda, validade dos movimentos ou conciliação. Cadastros incompletos podem servir a análises que não exigem os atributos ausentes. Código de produto não equivale necessariamente a modelo distinto ou SKU por tamanho.

Reprodução das consultas: `outputs/opitativa_bd_operacional/auditoria_cadastros.sql`.

## 3. Grãos e contagens: registros não são peças

Na exportação de 15/09 há 2.488 linhas em `raw_movimentoproducao` e 23.666 em `raw_movimentoproducaoitens`. São cabeçalhos e detalhes da produção. Um movimento pode conter vários itens, e um item pode conter várias peças distribuídas por posições da grade. O total produzido exige quantidades, status e classificação válidos; não se obtém pela contagem de linhas nem pela soma indiscriminada de etapas.

Na camada analítica do mesmo corte, 150.016 fatos de venda/devolução e 2.037.955 combinações SKU–loja–semana têm grãos diferentes. O calendário denso inclui períodos elegíveis sem venda, além das operações agregadas. O relatório da Etapa 1 registra 1.917.048 combinações sem venda, cerca de 94,1%. Esses números não devem ser transportados para o experimento de 24/09 nem para a unidade agregada empresa/modelo/coleção. Zero de venda não comprova ausência de procura, estoque disponível ou atividade comercial naquela semana.

## 4. Fontes públicas recebidas e inspecionadas

### SIDRA 8882

Arquivo: `tabela8882.xlsx`. Seis abas de indicadores e uma aba de notas; setor Tecidos, vestuário e calçados; Brasil, Espírito Santo, São Paulo e Santa Catarina; receita nominal e volume de vendas. São 319 meses, de janeiro/2000 a julho/2026. A seleção contém 15.312 posições de valores: 6 variáveis × 2 tipos de índice × 4 territórios × 319 meses; nem todas são valores numéricos disponíveis.

O layout é largo, com meses e tipos nos cabeçalhos. O futuro ETL deve transformar em linhas com mês, território, atividade, variável, tipo de índice, unidade, valor e símbolo original. Preservar os códigos territoriais. A legenda do arquivo distingue `-`, `0`, `X`, `..` e `...`; não converter indiscriminadamente símbolos em zero ou nulo. Os índices ajustados das UFs exibem muitos `-` e exigem verificação específica da disponibilidade/metodologia antes do uso.

Uso proposto: contexto econômico mensal e comparação territorial, separado dos fatos do ERP. O índice de volume não representa peças vendidas, e índices e percentuais não são medidas aditivas entre meses ou territórios. A associação à empresa é por mês e UF, sem replicar um índice em cada item e depois somá-lo. Não representa uma integração já executada nem variável já utilizada no modelo.

### IBGE — Divisão Territorial Brasileira

Pasta: `DTB_2023/DTB_2023/`. Há versões XLS e ODS dos relatórios de município, distrito e subdistrito; são representações alternativas, não bases para concatenar em duplicidade. Para as filiais, o relatório municipal é suficiente.

A leitura de `RELATORIO_DTB_BRASIL_MUNICIPIO.ods` confirmou 5.570 municípios. Embora a pasta se chame DTB_2023, o cabeçalho informa data-base 22/11/2024. Preservar ambas as informações de proveniência, sem chamar essa referência de cadastro corrente de 2026.

Municípios encontrados: Jerônimo Monteiro (3203106), Muqui (3203809), Colatina (3201506), São José do Rio Preto (3549805) e Sombrio (4217709). O arquivo contém também UF e regiões geográficas imediatas e intermediárias. Códigos são identificadores e devem manter zeros e sua definição original.

Última confirmação do usuário em 10/10/2026: filial 2 — Jerônimo Monteiro/ES; filial 3 — Muqui/ES; filial 4 — Colatina/ES; filial 5 — São José do Rio Preto/SP (3549805); filial 6 — Sombrio/SC (4217709). A errata intermediária que invertia as filiais 5 e 6 foi revogada; o mapeamento original era correto. As estações INMET continuam candidatas, sem vínculo definitivo. Nenhum identificador de movimento ou saldo do SQLite foi alterado. As referências históricas e os slides originais usam o mapeamento confirmado; a atualização documental registra a revogação para impedir que a informação intermediária seja reutilizada.

### INMET

Pasta: `Inmet/`. Arquivos CSV de estações automáticas, observações horárias em UTC, separados por ano. Inventário conferido: 565 arquivos em 2024, 594 em 2025 e 1.276 em 2026. A pasta de 2025 possui um nível adicional `2025/2025/`; a leitura deve ser recursiva.

Em 2026 existem 639 códigos de estação, 637 com mais de uma versão, incluindo arquivos até agosto e até setembro. Não concatenar essas versões sem conciliar a chave estação/data/hora. Preferir uma versão completa conforme regra documentada, verificando conflitos e cobertura. Os arquivos de 2026 inspecionados terminam em 30/09/2026, além do corte do ERP; respeitar o período comum nas análises.

O formato possui oito linhas de metadados, delimitador ponto e vírgula, números com vírgula decimal e cabeçalho de dados. A leitura inspecionada utilizou latin1. Tratar campos vazios e códigos de ausência, preservando observações originais. Converter UTC para o calendário local somente com regra temporal explícita.

Estações candidatas, não mapeamento definitivo: Alegre A617, Marilândia A632, José Bonifácio A735 e Araranguá A867. A escolha para cada loja depende de localização, distância, continuidade e qualidade, não apenas do nome.

| Estação | Temperaturas ausentes em 2024 / 8.784 linhas | Em 2025 / 8.760 linhas | Em 2026 / 6.552 linhas |
|---|---:|---:|---:|
| Alegre A617 | 2 | 303 | 1 |
| Marilândia A632 | 3.288 | 110 | 48 |
| José Bonifácio A735 | 7.689 | 2.431 | 3 |
| Araranguá A867 | 0 | 14 | 5 |

Esses testes cobrem temperatura do ar nas quatro estações citadas, não todas as variáveis de todas as estações. Ausência de temperatura não significa ausência de precipitação, e linhas horárias existentes não garantem valores completos. O histórico baixado do INMET cobre três anos, não dez anos.

Na agregação, somar a precipitação horária apenas em intervalos não sobrepostos; obter médias, máximas e mínimas de temperatura conforme a variável; acompanhar cobertura para não tratar um dia parcial como completo.

## 5. Estado de implementação e próximos passos

Os arquivos externos foram recebidos e inspecionados, mas não há evidência nesta atualização de ETL externo concluído ou carga no SQLite. Nenhum novo treino, atualização de saldo ou alteração transacional foi executado nesta etapa.

1. Selecionar e validar as estações para os municípios das lojas, com alternativas onde há lacunas.
2. Implementar ETL reexecutável para SIDRA, DTB e INMET, preservando símbolos, metadados e versões originais.
3. Conciliar chaves, granularidades e corte temporal; armazenar fontes externas em estruturas próprias.
4. Construir os painéis descritivos e, somente se solicitado, revisar a apresentação com as novas evidências.
5. Incorporar este registro aos grafos, mantendo a distinção entre TCC preditivo, BI descritivo e integração proposta.

## 6. Fontes oficiais de acesso

- INMET, históricos anuais: https://portal.inmet.gov.br/dadoshistoricos
- INMET, BDMEP: https://bdmep.inmet.gov.br/
- SIDRA 8882: https://sidra.ibge.gov.br/tabela/8882
- IBGE, códigos dos municípios: https://www.ibge.gov.br/explica/codigos-dos-municipios.php

Os links foram conferidos na conversa de 06/10; as evidências numéricas desta atualização derivam dos arquivos locais, não de uma nova consulta aos portais em 10/10.

## 7. Atualização dos grafos: recorte aprovado

A contagem rápida pelo detector graphify em 10/10 encontrou 1.915 arquivos suportados: 979 de código/estrutura, 872 documentos, 2 PDFs e 62 imagens. Doze arquivos potencialmente sensíveis foram ignorados. Dependências temporárias e ambientes virtuais foram excluídos da contagem. A contagem de palavras não foi concluída; não apresentar zero como tamanho do corpus.

As cinco maiores subpastas nessa enumeração são WEAR (825), Dados24-09 (411), dados15-09 (306), output (104) e outputs (77). Como o limite de 200 arquivos foi excedido, a skill exigiu confirmação de recorte. O usuário confirmou o uso do corpus consolidado; o grafo anterior foi preservado em `graphify-out/historico/20261010_175259/`.

Recorte aprovado: reutilizar `graphify-corpus-atual-20261005`, mantendo o nome da pasta por continuidade. A primeira publicação de 10/10 encontrou 67 arquivos: 40 de código/estrutura e 27 documentos, cerca de 71,6 mil palavras. Exportações privadas são representadas somente por estruturas e proveniência, não por suas linhas transacionais. Na primeira rodada, a extração reaproveitou 21 documentos em cache e atualizou seis documentos novos/alterados, além da extração estrutural dos códigos. A rodada meteorológica posterior acrescenta código de auditoria, testes e seu relatório, conforme a seção 8; o manifesto e o relatório do grafo registram a contagem ativa.

Artefatos ativos: `graphify-out/graph.html`, `graph.json` e `GRAPH_REPORT.md`. A conferência desta rodada será registrada em `graphify-out/verificacao_atualizacao_20261010.json`; esse arquivo, e não o nome antigo do corpus, indica a versão publicada. O histórico contém também intermediários, diferenças, proveniência e benchmark. Tokens reais não são expostos pela ferramenta de agentes; o custo deve permanecer explicitamente não disponível, sem apresentar zeros como medição.

## 8. Auditoria INMET após confirmação final dos municípios

O usuário revogou a inversão intermediária e confirmou filial 5 em São José do Rio Preto/SP e filial 6 em Sombrio/SC. Foram criados `scripts/auditar_inmet_filiais.py` e seus testes locais. A execução varreu 2.435 arquivos e 654 códigos de estação e auditou 88 pares estação/ano (2024–2026), incluindo as oito estações mais próximas de cada referência municipal e as quatro candidatas originais.

Relatório e evidências: `output/auditoria_inmet_filiais/20261010/RELATORIO.md` e `auditoria.json`. Cinco malhas municipais simplificadas públicas do IBGE foram baixadas; URLs, coordenadas da referência aproximada e hashes estão registrados. O centroide planar aproximado da maior área municipal NÃO é endereço de loja nem coordenada da sede. Distância haversine é preliminar; endereço, altitude e representatividade climática precisam ser conferidos.

A regra exploratória conjunta exige três anos presentes, pelo menos 90% de temperatura e precipitação em cada intervalo nominal, distância de até 100 km e ausência de conflitos/duplicações detectados. A617 Alegre passou para as referências de Jerônimo Monteiro e Muqui; A867 Araranguá passou para Sombrio. Para Colatina, Marilândia A632 falhou em cobertura antiga; Santa Teresa A613 e Linhares A614 são alternativas a revisar, especialmente por altitude. Nenhuma candidata de São José do Rio Preto passou na regra conjunta; ausência de chuva não pode ser convertida em zero. O relatório separa também elegibilidade somente para temperatura, sem impor cobertura de chuva como condição dessa variável.

Não foram aprovadas associações definitivas nem executada carga meteorológica no SQLite ou novo treinamento. Os cinco endereços comerciais foram recebidos e registrados localmente em `metadata/filiais_geografia_confirmada.json`. A consulta Nominatim/OSM foi bloqueada antes de executar por falta de autorização específica para enviar esses endereços ao serviço externo; não houve envio nem resultado geocodificado. O script de consulta exige confirmação explícita, cache e limite de uma consulta por segundo conforme a política https://operations.osmfoundation.org/policies/nominatim/. Próximas ações: autorizar a consulta externa ou fornecer coordenadas/pins; revisar representatividade e lacunas mensais; seleção datada por variável e ETL com versão, UTC/calendário local, cobertura e corte temporal sem uso de observações futuras.
