# Continuação: movimentos, estoque e novo experimento

Atualizado em 17/09/2026. Leia o histórico em `STATUS_TCC.md`.

## 1. O que já foi executado

- Auditoria automática de 389.347 itens, referentes a 4.107 produtos das coleções Fitness 2023+ e Verão 22-23+.
- Classificação separada de efeito físico, venda, devolução e consignação. Acerto consignado reconhece venda sem segunda baixa física. Cancelamento do item ou cabeçalho zera os efeitos.
- Conciliação documental de transferências por vínculo de movimento, empresa, produto, filiais e posição na grade. Quantidade semelhante ou nome do produto não bastam para criar um vínculo.
- Identificação das entradas de produção e conferência de ordem/parte, produto, quantidade e grade. As demais etapas da ordem não são somadas como nova produção.
- Reconferência dos 114 movimentos do Top Natalia com a lógica do novo código. Saldo registrado continua 54 peças, com três peças em consignação separadas. Isso não é contagem física atual.
- Preparação do dataset com features de estoque e execução das verificações antes de treinar.

Os dados de origem não foram alterados. A planilha anterior também foi preservada. A hipótese sobre a G não gerou entrada, cancelamento ou ajuste artificial.

Resultados finais executados nesta rodada:

- Auditoria: `output/estoque/20260915_141448_518732/RELATORIO.md`.
- Banco derivado: `output/estoque/20260915_141448_518732/auditoria_estoque.db`.
- Conferência do caso: `output/estoque/20260915_141448_518732/conferencia_natalia.json`.
- Dataset e requisitos do treinamento: `output/empresa_estoque/20260915_141725_142577/`.

As pastas anteriores de teste/execução foram preservadas. Use as referências acima para esta entrega.

## 2. Situação da transferência

A entrada de Sombrio em 03/09/2026, documento 165, item 538106, contém 1 P, 2 M e 1 G. Ela já estava no extrato e foi incluída no cálculo anterior. Não lançar novamente.

O campo Integração dessa entrada é 63032, associado à saída contábil de 21/08. O usuário relata envio em 03/09: registrar e conferir a diferença entre data contábil e envio físico.

A comparação encontrou 106 dos 114 itens do extrato no SQLite. Entre os oito ausentes está o item 532452, datado de 25/08, anterior à maior data do banco (26/08). Essa diferença demonstra que a maior data registrada não comprova a completude do recorte. Não foi presumida a causa da ausência.

A filial 5 registrou em 15/09 uma transferência de entrada de 1 G da matriz, ficando com P=1 e G=1. O recebimento é compatível com a baixa G do documento 1267, item 536250, em 02/09, mas falta o documento da matriz para comprovar formalmente o vínculo. Não há evidência de que seja a mesma G enviada para Sombrio.

## 3. Executar a auditoria novamente

No PowerShell, usando o Python do projeto:

```powershell
cd "C:\Users\marke\Desktop\VS-Dados\dados23-07"
.\.venv\Scripts\python.exe .\scripts\avancar_estoque_demanda.py
```

Se o executável da `.venv` não puder ser iniciado, a auditoria usa somente a biblioteca padrão e também pode ser executada com outro Python compatível. Neste ambiente, foi usado:

```powershell
& "C:\Users\marke\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" .\scripts\avancar_estoque_demanda.py
```

Para informar uma base atualizada com o mesmo esquema:

```powershell
.\.venv\Scripts\python.exe .\scripts\avancar_estoque_demanda.py --db "C:\caminho\base_atualizada.db"
```

A execução cria uma pasta exclusiva em `output/estoque/`, contendo:

- `auditoria_estoque.db`: banco derivado, sem copiar os dados pessoais do ERP.
- `auditoria.json`: contagens, classificação, transferências, produção e pendências.
- `RELATORIO.md`: resumo da execução.
- `resultados_estoque_para_enviar.zip`: relatórios, sem banco completo.

Não execute scripts de exclusão/importação antigos como parte desta sequência. Para atualizar a origem, preserve o arquivo atual e use o fluxo de importação já documentado, com exports completos e corte conhecido.

## 4. Consultar os resultados no DB Browser

Abra `auditoria_estoque.db` da execução e use Executar SQL:

```sql
-- Regras aplicadas e quantidades. Classificação automática não é validação física.
SELECT filial,classe,COUNT(*) itens,SUM(quantidade) quantidade
FROM movimento_item GROUP BY filial,classe;

-- Divergências e vínculos ausentes. Não significam automaticamente perda.
SELECT * FROM transferencia WHERE status <> 'CONCILIADA';

-- Produção vinculada e entradas cuja origem ainda exige revisão.
SELECT * FROM producao_candidata WHERE status <> 'VINCULO_CONCILIADO';

-- Variações registradas, não estoque absoluto quando não há saldo inicial.
SELECT * FROM vw_variacao_acumulada
WHERE empresa=1 AND produto=17204 ORDER BY filial,posicao,data;

-- Saldos sem data de referência: não usados para reconstruir o histórico.
SELECT * FROM saldo_exportado_sem_data WHERE produto=17204;
```

`estoque_dia` e `vw_estoque_modelo_dia` permanecem vazias enquanto não houver saldo inicial e cobertura validados. Não preencher com zeros apenas para disponibilizar registros ao modelo.

## 5. Dados necessários para reconstruir o estoque

O arquivo `database/validacao_estoque.json` contém ocorrências documentadas e uma lista `ancoras` inicialmente vazia.

Uma âncora é um saldo de **fechamento de dia** comprovado por empresa, produto, filial, local e tamanho. Ela precisa trazer evidência e o intervalo para o qual todos os movimentos estão disponíveis. A reconstrução é apenas para frente, nunca retrocede a partir de um saldo futuro.

Exemplo de estrutura, ilustrativo e não utilizado na execução:

```json
{
  "empresa": 1,
  "produto": 17204,
  "filial": 5,
  "local": 1,
  "posicao": 2,
  "data": "2026-07-31",
  "saldo": 1,
  "cobertura_ate": "2026-08-26",
  "conhecido_em": "2026-09-15",
  "evidencia": "INFORMAR RELATORIO OU DOCUMENTO DE CONFIRMACAO",
  "movimentos_completos": false,
  "todos_locais_incluidos": false,
  "validado": false
}
```

Não altere os indicadores para `true` sem comprovação. `posicao` deve ser obtida na tabela `variante`: não presumir que P sempre ocupa a mesma posição em todas as grades. Cada local possui sua própria âncora; `todos_locais_incluidos` declara que a coleta cobre todos os locais do SKU/filial. Não duplicar intervalos sobrepostos.

`conhecido_em` registra quando a informação e o histórico que sustentam o saldo estavam disponíveis. Uma confirmação de setembro não pode virar uma feature conhecida em julho sem evidência de registro contemporâneo. Em caso de dúvida sobre lançamentos retroativos, use a data conservadora da verificação/extração, não uma data anterior presumida. As verificações do modelo respeitam esse campo, mas não conseguem descobrir sozinhas lançamentos feitos tardiamente no ERP.

Para estimar estoque completo do modelo, o código exige cobertura de todos os tamanhos/códigos mapeados nas cinco lojas. É uma regra conservadora, não uma inferência do sortimento real. Se a empresa tiver distribuição restrita por loja, será necessário validar o cadastro histórico de sortimento para substituir esse denominador.

O estoque reconstruído é contábil. Reservas, bloqueios, peças em terceiros e disponibilidade física exigem validação própria. Saldo no final do dia não comprova disponibilidade durante todas as horas daquele dia.

## 6. Preparar e treinar o novo experimento

Primeiro, gere a base agregada pelo fluxo `PASSO_A_PASSO_EMPRESA.md`, informando uma origem atualizada. É possível usar `EXECUTAR_EMPRESA.ps1 -SomenteBase -Banco "C:\caminho\base_atualizada.db"` sem treinar o modelo antigo.

Depois, forneça ao novo script o banco agregado e a auditoria de estoque correspondentes:

```powershell
.\.venv\Scripts\python.exe .\scripts\treinar_empresa_estoque.py `
  --empresa-db "C:\caminho\execucao_empresa\experimento_empresa.db" `
  --estoque-db "C:\caminho\execucao_estoque\auditoria_estoque.db"
```

Sem `--treinar`, o script apenas prepara o dataset e informa a prontidão. Para preparar e treinar quando os requisitos estiverem cumpridos:

```powershell
.\.venv\Scripts\python.exe .\scripts\treinar_empresa_estoque.py `
  --empresa-db "C:\caminho\execucao_empresa\experimento_empresa.db" `
  --estoque-db "C:\caminho\execucao_estoque\auditoria_estoque.db" `
  --treinar
```

Saídas exclusivas em `output/empresa_estoque/`: `dataset_estoque.db`, `prontidao.json` e ZIP. Modelos e métricas só aparecem se houver treinamento concluído.

O Python de treinamento precisa de pandas, numpy, XGBoost e scikit-learn. Esses pacotes já existiam na `.venv` do usuário, mas o executável dessa instalação não pôde ser iniciado pelo agente nesta sessão. A preparação e os testes executados usaram o runtime disponível; a etapa de ajuste real do novo modelo não foi executada.

### Features e avaliação

- Estoque completo no final da semana de origem.
- Número de lojas com estoque nessa mesma data.
- Média do estoque nos sete dias anteriores, exigindo os sete dias disponíveis.
- Fração desses sete dias com estoque completo igual a zero. Isso não é uma medida de demanda perdida nem de ruptura intradiária.
- As features anteriores de vendas, preço, devolução e calendário são preservadas.
- Nenhuma semana zero é excluída. Estoque desconhecido permanece nulo.
- As categorias são aprendidas somente no treino.
- Dois XGBoost, com e sem estoque, são comparados nos mesmos registros com zero, última semana e média de quatro semanas. Seleção pelo MAE de validação; RMSE, WMAPE e viés são reportados.
- Produção candidata não entra automaticamente como feature: validar significado, completude e disponibilidade temporal antes de incorporar.

Divisão padrão desta nova rodada: treino antes de 03/05/2026, validação a partir dessa data e novo teste a partir de 30/08/2026. O período até 23/08 já foi examinado e não será apresentado como teste inédito. Trinta registros com estoque por conjunto são uma condição mínima de execução configurável, não uma garantia estatística de suficiência ou representatividade.

O novo script impede usar como teste final uma data até 23/08. Para novas bases, registre e reserve antecipadamente um intervalo final realmente não utilizado na escolha de regras e parâmetros. Não ajuste o modelo repetidamente olhando seu resultado nesse teste.

### Por que o treino parou nesta execução

O SQLite disponível termina em 26/08, com última semana completa em 23/08. Não há período novo de teste. Também não foram fornecidas âncoras históricas validadas. A solicitação `--treinar` foi processada, mas o ajuste foi bloqueado por esses requisitos. Não houve novo resultado preditivo nem recomendação de produção.

## 7. Reconferir o caso Top Natalia

```powershell
.\.venv\Scripts\python.exe .\scripts\auditar_caso_natalia.py `
  --estoque-db "C:\caminho\execucao_estoque\auditoria_estoque.db" `
  --saida "C:\caminho\execucao_estoque\conferencia_natalia.json"
```

Este verificador precisa de `openpyxl` apenas para leitura. Compara o extrato à classificação por item, confirma grade e saldo, registra diferenças de cobertura temporal e não altera arquivos existentes. Escolha outro nome de saída se já houver um resultado.

## 8. Testes e materiais a trazer

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s scripts -p "test_*.py" -v
```

Na verificação desta entrega, passaram 14 testes, incluindo cancelamento, consignação, matriz, transferência por grade, saldo desconhecido, saldo negativo e uso de informação futura.

Para continuar com dados reais, traga:

1. Export atualizado de movimentos/itens, estoque por local/grade, produção e cadastros, com corte comum informado.
2. Confirmação da ocorrência da G e saldos de referência das lojas, com data e documento.
3. Prazo de fabricação e transporte que a previsão deverá cobrir.

Os scripts mantêm h1. Um horizonte maior exige alteração do alvo e avaliação temporal correspondentes, não multiplicação simples do resultado semanal. O planejamento automático de produção permanece fora de aprovação operacional.
