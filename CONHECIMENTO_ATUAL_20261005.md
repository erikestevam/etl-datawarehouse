# Conhecimento atual do projeto — 05/10/2026

Complementado por `ATUALIZACAO_PROJETO_20261010.md`: a apresentação atual da disciplina é a versão BI operacional, e as fontes públicas já foram recebidas e inspecionadas, mas ainda não integradas. Este documento permanece como registro do estado de 05/10 e do histórico preditivo do TCC.

## Precedência e privacidade

Registro consolidado de decisões do usuário e verificações locais. Não é
uma nova aprovação operacional nem altera dados do ERP. O usuário autorizou
a atualização do grafo e a retirada do corpus de exportações mais antigas
quando há versão mais recente da mesma tabela. Os arquivos originais ficam
preservados. Datas dos nomes das pastas são datas declaradas das exportações,
não datas de fechamento automaticamente comprovadas.

Prioridade SQL por tabela: Dados24-09, dados15-09, Dados27-08. Uma tabela
ausente na exportação mais recente pode continuar representada pela anterior,
identificada como complementar e antiga. Arquivo vazio não comprova exclusão
de registros nem autoriza preencher histórico com zero. CSV sem data comprovada
é inventário complementar, não atualização presumida da exportação SQL.

Resultados financeiros e dados pessoais não entram nos resumos. A existência
de campos financeiros nas estruturas do ERP pode ser documentada sem seus
valores. Nenhuma instalação, treino ou script destrutivo é autorizado só por
aparecer no corpus. Documentos antigos representam histórico, não estado atual.

## BI e apresentação

Problema: produzir demais causa estoque parado; produzir de menos causa
ruptura e vendas potencialmente perdidas. Objetivo: apoiar previsão de demanda
e planejamento em peças, sem receita financeira.

Etapa 1: tema, problema, inventário/fontes, qualidade, KPIs, dimensões,
modelo multidimensional e arquitetura. Fonte primária dos requisitos:
`graphify-etapa1-corpus/Trabalho 01-Arquitetura de BI.md`.
Apresentação redesenhada: `outputs/opitativa_bd_moderno/opitativa_bd_moderno.pptx`.
Treze slides baseados em imagens, visual uniforme e notas. Texto não editável
individualmente. PK simples `id_...`, sem `_sk` e sem `+`; fato principal
`id_demandasemanal`. Ligação DimFilial → DimGeografia no modelo proposto.
O modelo BI proposto não significa que todas as fontes/fatos já estejam
implementados ou historicamente validados.

## Dados e modelos atuais

Banco atual do experimento: `database/tcc_demanda_24_09.db`. Importação de
43 SQL com conteúdo e tabelas brutas disponíveis; montagem da antiga camada
analítica não terminou porque SALDOCODIGOBARRAS não está em Dados24-09.
Isso não impediu o novo modelo, que consulta as tabelas brutas diretamente.

Pacote concluído: `output/demanda_colecoes/20261005_base24_09`, status verificado.
Horizontes 1–4 semanas, origem última semana completa 20/09/2026; níveis
coleção, linha e modelo/produto. Doze modelos de produção e 4.372 previsões.
Escopo Fitness 2023+ e Verão 22-23+, lojas 2–6. Filial 1 é fábrica/matriz.
Alvo: vendas brutas observadas em unidades, devoluções separadas. Sem features
financeiras. Baselines comparados; XGBoost não vence em todos os horizontes.
No nível modelo/produto, zero venceu por MAE de validação, o que não é uma
recomendação de produzir zero.

Coleções sem classificação não foram adivinhadas. Níveis treinados separados,
sem reconciliação hierárquica. Teste retrospectivo parcialmente examinado em
experimentos antigos, não teste final intocado. Não estima procura reprimida
por ruptura; não prevê lançamento novo automaticamente; não aprovado para
automatizar produção. Detalhes: RESULTADO_MODELO_COLECOES.md,
PASSO_A_PASSO_COLECOES.md e verificacao.json do pacote.

## Cadastro de variantes e estoque: correção importante

PRODUTO/MODELO/COR fornecem produto, design e cor. GRADE define nomes das
posições; indicadores PRO_G01–PRO_G14 identificam posições do produto.
Existe cadastro derivado de variantes: a auditoria
`output/estoque/20260918_090335_504166/auditoria_estoque.db` contém 15.663
registros em variante. Produto 17204 tem posições 2=P, 3=M, 4=G, 5=GG.
Isso foi conferido por consulta SQLite somente para leitura.

O estoque não está inteiramente ausente. `database/validacao_estoque.json`
contém 20 âncoras validadas do Top Natalia preto (produto 17204), cinco lojas,
com cobertura até 14/09/2026 e conhecido_em 17/09/2026. A auditoria citada
possui 384 linhas de estoque_dia, exclusivamente desse produto. São registros
produto/loja/local/tamanho/dia, não 384 dias corridos nem cobertura de toda
a coleção. O relatório antigo que dizia zero reconstruções foi superado.

PRODUTOLOCAL fornece saldos por empresa, produto, filial, local e posição,
mas o registro exportado não contém data de fechamento comprovada.
MOVIMENTO/MOVIMENTOITENS fornecem movimentos datados; a reconstrução exige
saldo de referência e completude, tratamento de transferências, cancelamentos,
consignações e produção. Saldo contábil não garante disponibilidade física.
Âncoras gerais geradas em `output/ancoras/20260918_090804_515577` (56.510)
continuam não validadas, diferentemente das 20 âncoras específicas do Natalia.

PRODUTOMATERIAPRIMA contém vínculos entre produto e matéria-prima, fonte
complementar de Dados27-08. Há possibilidade de mapear tecido, mas ainda não
há identificação validada para todos os designs. ARTIGO no banco de 24/09
contém somente PADRAO, portanto PRO_ATG sozinho não separa os tecidos.
Materiais sem grade são excluídos das vendas-alvo, não descartados da análise
de matéria-prima e do planejamento do corte.

## Coleção Fitness dezembro/2026–abril/2027

Decisão do usuário: um único corte para toda a temporada, sem outro corte da
coleção; nova Fitness prevista para abril/maio. Cobertura termina 30/04/2027.
Início 01/12/2026 é hipótese explícita a confirmar. São 151 dias, cinco lojas
juntas. Nome igual significa mesmo design, podendo mudar tecido/cor.

Análise atual: ANALISE_FITNESS_DEZ2026_ABR2027.md,
scripts/analisar_temporada_fitness.py e
output/fitness_temporada_dez2026_abr2027/analise.json.
Dez designs: THAIS, TAINA, MARILIA top/calça, BRUNA top/short,
SARAH top/short/calça e MARIANA macacão. Cenário central 2.810 peças;
sensibilidade 2.215–3.890, não intervalo probabilístico nem ordem de corte.
As 485 peças para quatro semanas foram substituídas no planejamento atual.

Método empírico por taxa recente e conversão de grupos de tipo/idade
observada. Não é a inferência do XGBoost de setembro. Teste set/2025 para
dez/2025–abr/2026: WAPE 99,4%, viés +48,1% no melhor de três métodos.
A precisão continua insuficiente para autorização automática do corte.
Não há reserva automática nem desconto de estoque desconhecido. Tecido,
tamanho, saldo compatível, produção programada e risco de falta/sobra precisam
de decisão/validação. Total por design não pode ser repetido por tecido.

## Próximos passos

Consolidar variantes design/tecido/cor/tamanho; validar datas e cobertura
dos saldos; reconstruir disponibilidade; atualizar até perto do corte;
testar previsão adequada à temporada; então definir reserva e ordem de corte.
Não pedir toda a informação novamente: reaproveitar as fontes já existentes.
