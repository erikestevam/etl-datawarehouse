# Experimento por produto para as cinco lojas

## 1. Executar agora, sem buscar novos dados

No PowerShell:

```powershell
cd "C:\Users\marke\Desktop\VS-Dados\dados23-07"
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1 -SomenteVerificar
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1 -Banco .\database\tcc_demanda_15_09.db
```

O ambiente `.venv` do experimento anterior e reutilizado. Se faltar biblioteca:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1 -InstalarPacotes -SomenteVerificar
```

Nao execute os scripts antigos de limpeza/importacao para este experimento. O banco
padrao e `database/tcc_demanda_01_09.db`. Um banco atualizado pode ser informado com
`-Banco "C:\caminho\banco.db"`, desde que tenha o esquema do fluxo anterior.
Nao escolha como origem uma saida deste novo experimento.

Cada execucao cria `output/empresa/DATA_HORA/experimento_empresa.db`, uma copia
independente. O banco original, os resultados antigos e os SQLs nao sao alterados.
Reserve espaco para outra copia completa do banco. Nao edite a copia enquanto executa.

Ao terminar, envie **somente `resultados_empresa_para_enviar.zip`**, cujo caminho sera
mostrado no terminal. O ZIP contem auditorias, metricas, resumos e erros por identificador
de produto; nao inclui banco completo, modelos, clientes nem movimentos individuais.
Contem totais comerciais: compartilhe apenas com quem pode acessa-los.
Se houver ERRO, envie o ZIP tambem. Se falhar antes de gerar ZIP, envie o texto do erro.

## 2. O que o programa faz

1. Copia o SQLite pelo mecanismo de backup.
2. Reconstroi os fatos com o script existente: lojas 2 a 6, Fitness >=2023,
   Verao >=22-23. Confere integridade, lojas, colecoes e somas.
3. Agrupa por empresa cadastral + **modelo + colecao**, somando cores, tamanhos e lojas.
   No ERP uma cor pode ter codigo de produto diferente; agrupar so por produto_sk
   nao juntaria essas cores. Sem modelo, usa empresa + produto + colecao.
   `emp_mapa` registra todos os relacionamentos. Nao agrupa por nome textual.
4. Cria calendario semanal desde primeiro evento ate o corte global, sem encerrar
   historico com base na ultima venda futura ou situacao atual do cadastro.
   Mantem zeros: nao ha prova de disponibilidade continua. Series sem nenhum evento
   nao sao criadas. A primeira semana de cada serie nao possui alvo h1 anterior.
5. Compara proporcao de **vendas brutas zero** antes/depois e concilia os totais.
6. Levanta tabelas de estoque/producao existentes (colunas e contagens), sem presumir
   que ordem planejada equivale a producao concluida ou que saldo atual e historico.
7. Treina XGBoost direto com historico ate 8 semanas e calendario. Estoque e producao
   complementares NAO entram nas features deste primeiro experimento.
8. Compara zero, ultima semana, media de 4 semanas e XGBoost. Escolhe pelo MAE de
   validacao **incluindo baselines**, nao escolhe obrigatoriamente XGBoost. Usa o
   desenvolvimento ate 23/08 para o ajuste final, mantendo 30/08–13/09/2026 como
   teste final intocado para metricas. O tamanho do XGBoost e congelado pela validacao.
9. Grava previsoes do teste final e h1, diagnosticos de escoamento e cenarios condicionais
   de planejamento. Empacota os relatorios mesmo se uma etapa falhar.

Alvo: **vendas brutas**, com devolucoes separadas. Nao e estimativa de demanda perdida.
Treino: alvos ate 28/12/2025; validacao ate 26/04/2026; desenvolvimento ate 23/08/2026;
teste final de 30/08 a 13/09/2026. Totais/linhas do teste ja constavam do relatorio de
extracao, mas os erros nao foram consultados para ajuste. Nao reajuste usando essas
metricas; novo ajuste exige outro periodo final reservado. Confirmar completude dos
exports continua necessario. Dados parciais do fim sao descartados.
H1 avanca uma semana com vendas reais anteriores (rolling). Nao e previsao simultanea
de quatro meses. Modelo nao e retreinado com teste para gerar previsao seguinte.
Categorias aprendidas apenas no treino; grupos novos podem ser desconhecidos.
O cadastro atual ainda pode refletir alteracoes retroativas.

Na execucao de 24/09, a previsao h1 termina em 20/09/2026 e ja esta desatualizada.
O programa bloqueia quantidade de producao operacional nesse caso.
Nao compare diretamente o erro antigo SKU-loja/liquido com o novo modelo-empresa/bruto.

## 3. Conferir no DB Browser

Abra a **copia da execucao** depois de concluida. Em Executar SQL:

```sql
-- Identificar cores/codigos reunidos e a chave a usar no planejamento.
SELECT grupo_id, produto_codigo, produto_nome, colecao_nome
FROM emp_mapa ORDER BY grupo_id, produto_codigo;

SELECT * FROM emp_semanas ORDER BY periodo DESC, grupo_id LIMIT 100;
SELECT * FROM vw_emp_escoamento ORDER BY vendas DESC LIMIT 100;
SELECT * FROM emp_previsoes WHERE conjunto='predicao' AND metodo='xgboost';
SELECT * FROM emp_planejamento;
```

`vw_emp_dataset` contem features e alvo por conjunto; `vw_emp_previsao`, features h1.
`emp_previsoes` armazena TODOS os metodos. O selecionado esta em `metrics_empresa.json`.
Estoque ausente nao e convertido em zero. `vw_emp_escoamento` mede vendas por semana
de calendario, nao por dia em estoque nem por lote.

## 4. Preparar dados complementares, quando disponiveis

Execute uma unica vez (repetir nao apaga registros):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1 -InicializarComplementos
```

Abra `database/complementos_empresa.db` no DB Browser e preencha as tabelas diretamente
ou por integracao Python/SQL do ERP. Nao precisa converter vendas em CSV/Excel.
O fluxo nao inventa mapeamento dos campos brutos ERP. O inventario das tabelas candidatas
esta em `auditoria_empresa.json`; trazer esse arquivo permite definir a extracao correta.

### disponibilidade_dia

Uma linha por **empresa_codigo + produto_codigo (cor) + filial_codigo + data**.
`estoque_vendavel`: saldo somando tamanhos, no mesmo instante diario em todas as lojas.
Incluir explicitamente saldos zero, inclusive vinculos nao comercializados se confirmados.
Filiais apenas 2 a 6. Datas `AAAA-MM-DD`. `validado=1` somente apos conferir a origem.
O relatorio exige todas as cores cadastradas x 5 lojas para chamar o saldo de completo.
Cobertura incompleta fica NULL, nao vira ruptura. Saldo diario nao mede horas sem estoque;
saldo positivo agregado nao garante disponibilidade de todos os tamanhos.

### producao_concluida

Uma linha por lote + empresa + produto-cor. `quantidade`: pecas efetivamente concluidas
e aprovadas, nao planejadas; `data_conclusao`: data real. Se houver conclusoes parciais em
dias distintos, use identificadores de sublote unicos. Nao repetir a mesma producao por
transferencia. `validado=1` apos conferir cancelamentos, refugos e unidade de medida.
`vw_emp_producao` agrega essa informacao, mas nao a subtrai automaticamente das vendas.

Para medir quanto tempo um lote levou para vender tudo, ainda falta vincular vendas ao
lote ou assumir formalmente uma regra como FIFO e reconstruir entradas/saidas.
Esse calculo NAO e produzido com falsa precisao a partir de totais soltos. Tambem faltam
datas de disponibilizacao nas lojas para medir tempo desde entrada, e nao fabricacao.

### saldo_planejamento

Uma linha por `grupo_id` (copiado de emp_mapa) e `data_referencia`.

- `estoque_utilizavel`: pecas prontas nas lojas e fabrica, sem reservas/bloqueios, sem
  contar a mesma peca duas vezes; nao incluir materia-prima.
- `producao_programada`: pecas adicionais previstas para ficar disponiveis dentro do
  horizonte; nao incluir novamente pecas ja contadas em estoque.
- `estoque_seguranca`: quantidade definida pelo negocio, nao um percentual inventado.
- `horizonte_dias`: prazo de cobertura. Atualmente somente **7** e suportado pelo H1.
- `data_referencia`: domingo de origem da previsao, nao data atual copiada no passado.
- `validado=1`: confirma que os valores e horizonte foram conferidos.

Depois de preencher, salvar alteracoes e fechar DB Browser, execute novamente o comando
principal. O banco complementar e lido sem ser alterado. Linhas com validado=0 sao ignoradas.
Dados anteriores permanecem disponiveis; nao sao usados como features futuras no treino.

## 5. Planejamento: limites e condicoes

`emp_planejamento` so fornece quantidade de cenario se houver saldo validado da origem,
horizonte de 7 dias e previsao ainda pertinente a data de execucao. Caso contrario,
quantidade fica NULL e o status explica a pendencia.

Formula: max(0, arredondar para cima(previsao + seguranca - estoque - producao programada)).
E um **cenario**, nao ordem de producao, nem garantia de atendimento. Nao modela capacidade,
grade, lotes minimos, momento de chegada durante a semana ou devolucoes futuras reutilizaveis.
Se o prazo real de fabricar/abastecer ultrapassar 7 dias, precisamos de outro horizonte
e novo backtest; nao multiplicar automaticamente H1 pelo numero de semanas.
Mesmo com status de cenario, avalie metricas antes de tomar uma decisao operacional.

## 6. Opcoes de diagnostico

```powershell
# Preparar/auditar sem treinar (ZIP sem metricas e previsoes).
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1 -SomenteBase

# Testes pequenos, sem tocar no banco real.
.\.venv\Scripts\python.exe -m unittest discover -s scripts -p test_experimento_empresa.py -v

# Ensaio rapido; NAO tratar como experimento final.
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_EMPRESA.ps1 -Arvores 20
```

Datas personalizadas via Python, mantendo treino < validacao < fim:

```powershell
.\.venv\Scripts\python.exe -X utf8 -u scripts\experimento_empresa.py --treino-fim 2025-12-31 --validacao-fim 2026-04-30
```

## 7. O que trazer

Traga `resultados_empresa_para_enviar.zip` da execucao completa. Vamos avaliar:
reducao de zeros; conciliacao; desempenho contra baselines; vies; erros por produto;
cobertura dos complementos e pendencias antes de decidir o proximo experimento.

O rascunho da metodologia e resultados do TCC 2 esta em `METODOLOGIA_RESULTADOS_TCC2.md`.
Resultados atuais foram executados em `output/empresa/20260924_103324_142219/`; preserve
essa pasta e nao use o teste final 30/08–13/09 para novos ajustes.
