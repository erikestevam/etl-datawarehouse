# Executar o experimento e trazer os resultados

Este roteiro substitui os comandos antigos de treinamento da filial 2.
Use Windows com Python 3.12 (64 bits), internet para instalar pacotes e alguns
GB livres para a cópia do banco e os modelos. Feche o banco no DB Browser e
aguarde qualquer outro script terminar antes de iniciar. Execute uma vez por vez.

## 1. Abrir o PowerShell na pasta do projeto

```powershell
cd "C:\Users\marke\Desktop\VS-Dados\dados23-07"
py --version
```

Se `py` não existir, instale o Python 3.12 ou use o caminho completo de um Python
instalado no parâmetro `-Python` do próximo comando.

## 2. Conferir ambiente e instalar dependências

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_XGBOOST.ps1 -SomenteVerificar
```

O comando cria `.venv` dentro do projeto e instala as versões de
`requirements-xgboost.txt`. A opção `-SomenteVerificar` não treina nem altera
o SQLite, mas pode criar o ambiente virtual e instalar pacotes.
Não é necessário ativar o ambiente virtual.

Se o Python estiver em outro caminho:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_XGBOOST.ps1 -Python "C:\caminho\python.exe" -SomenteVerificar
```

## 3. Executar tudo

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\EXECUTAR_XGBOOST.ps1
```

O programa executa, em ordem:

1. Cria uma pasta exclusiva em `output\execucoes\DATA_HORA`.
2. Copia `database\tcc_demanda_01_09.db` para `experimento.db` nessa pasta.
3. Prepara as séries semanais, aplicando as coleções e lojas abaixo.
4. Confere a integridade, a presença das cinco lojas, os totais e a ausência de
   coleções proibidas e da fábrica. Se falhar, interrompe antes de treinar.
5. Treina os dois XGBoost e calcula baselines, validação e teste.
6. Salva os modelos e as previsões na cópia do banco.
7. Cria `resultados_para_enviar.zip`, inclusive quando uma etapa falhar.

O banco de origem e os resultados antigos ficam preservados. Não execute os
scripts de exclusão de SQL nem refaça a importação do ERP para este experimento.
Algumas etapas podem levar vários minutos sem imprimir novas linhas. Não abra
ou edite `experimento.db` durante a execução. Aguarde `Treinamento concluido`
e a indicação do arquivo ZIP, ou a mensagem explícita de erro.

## 4. O que me enviar

Envie apenas o arquivo cujo caminho será mostrado ao final:

```text
output\execucoes\DATA_HORA\resultados_para_enviar.zip
```

Ele contém métricas, importância das variáveis, auditoria das coleções e lojas,
totais de previsões por loja, versões dos pacotes e logs. Não contém o banco,
os modelos grandes ou os registros brutos do ERP. Os relatórios incluem valores
agregados comerciais e caminhos locais: revise antes de compartilhar fora deste trabalho.

Se a instalação falhar antes de gerar ZIP, copie a mensagem completa do PowerShell.
Se o processo for interrompido manualmente, guarde a pasta da execução e os logs.

## 5. Escopo e interpretação

- Lojas: 2, 3, 4, 5 e 6. Filial 1 excluída por ser fábrica.
- Fitness: 2023, 2024, 2024/2, Inverno 2025, Inverno 2026, Verão 25/26,
  Básico Fitness 25 e Básico Fitness 2026.
- Verão: 22-23, 23-24, 24/25, 25/26 e 26/27.
- Todas as demais coleções ficam fora dos fatos usados neste experimento.
- O filtro usa o nome/ano da coleção, não a data de cadastro do produto.
- Cada série é identificada por SKU e loja; lags e médias não misturam filiais.
- Vendas e devoluções entram no cálculo; cancelamentos, transferências,
  consignações e ajustes não contam como vendas ao consumidor.
- O alvo atual é `max(vendas - devolucoes, 0)`. Isso não equivale a estimar
  demanda não atendida por falta de estoque, nem às vendas brutas.
- Treino até dezembro/2025, validação janeiro–abril/2026 e teste maio–agosto/2026,
  conforme as semanas completas disponíveis. Não embaralhar as datas.
- A previsão h+1 se refere à semana posterior à última semana completa do banco.
  Com a exportação atual, é 24–30/08/2026, não a próxima semana do calendário atual.

O modelo selecionado é o melhor **entre os XGBoost** pela validação. Ele pode
perder para um baseline. Compare os resultados antes de concluir que houve melhora.
Estoque histórico segue ausente. Cadastro ativo e cadastro produto-filial não
comprovam disponibilidade física; a série ainda pode conter zeros artificiais.
Os limites históricos baseados no cadastro atual/último movimento e as categorias
atuais precisam ser revisados antes de considerar o backtest uma avaliação final.
O teste usa previsões semana a semana com histórico observado; não representa
uma previsão de vários meses feita de uma só vez.

## 6. Consultar no DB Browser depois da execução

Abra `experimento.db` dentro da pasta da execução (não o banco antigo).

```sql
SELECT * FROM cfg_colecao_modelo ORDER BY colecao_nome;

SELECT fi.filial_codigo, m.periodo_previsto,
       SUM(m.demanda_prevista) AS previsao_total
FROM ml_previsao m
JOIN dim_filial fi USING (filial_sk)
WHERE m.origem_previsao LIKE '%_H1'
GROUP BY fi.filial_codigo, m.periodo_previsto;
```

## 7. Execução manual opcional

Depois da instalação, este comando executa exatamente o mesmo fluxo:

```powershell
.\.venv\Scripts\python.exe -X utf8 -u .\scripts\executar_experimento.py
```

Para testar o encadeamento com poucas árvores (não comparar como resultado final):

```powershell
.\.venv\Scripts\python.exe -X utf8 -u .\scripts\executar_experimento.py --n-estimators 20 --n-jobs 2
```

Isso também reconstrói a base e pode demorar. Para o resultado principal, mantenha
500 árvores e 4 threads, que são os padrões. Uma nova execução gera outra pasta;
envie o ZIP correspondente à execução que deseja analisar.
