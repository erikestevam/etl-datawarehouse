# Arquitetura de Business Intelligence — Indústria e Varejo de Confecção

Projeto completo de **Business Intelligence (BI)** em três etapas (Modelagem Dimensional, Pipeline ETL/Data Warehouse e Dashboard Web Interativo em Nuvem) desenvolvido para o ecossistema de indústria e varejo de moda praia e fitness (matriz fabril + 5 lojas de varejo em **ES**, **SP** e **SC**).

A solução integra dados transacionais extraídos do ERP (**Firebird**) com bases públicas externas de **geografia/municípios (IBGE)** e **meteorologia diária (INMET)** em um **Data Warehouse em Esquema Estrela (*Star Schema*)**, disponibilizando **13 visões analíticas limpas** no **Supabase (PostgreSQL)** consumidas ao vivo por um dashboard interativo em **Next.js** hospedado na **Vercel**.

---

## Etapas do Trabalho

### Etapa 1 — Requisitos, KPIs e Modelagem Dimensional
Documentada em [`ETAPA_1_BI_COMPLETA.md`](./ETAPA_1_BI_COMPLETA.md), define as perguntas de negócio da operação comercial, industrial e logística e especifica os grãos e dimensões do Data Warehouse.

### Etapa 2 — Pipeline ETL e Data Warehouse (*Star Schema*)
Documentada em [`docs/ENTREGA_2.md`](./docs/ENTREGA_2.md), [`docs/EXEMPLOS_TRANSFORMACAO.md`](./docs/EXEMPLOS_TRANSFORMACAO.md) e na apresentação [`apresentacoes/Entrega_2_ETL_Data_Warehouse.pptx`](./apresentacoes/Entrega_2_ETL_Data_Warehouse.pptx):
- **Esquema Estrela puro** em [`sql/schema_estrela.sql`](./sql/schema_estrela.sql) (unificando atributos de produto e coleção/grupo diretamente em `dim_produto`, evitando ramificações *snowflake*).
- **ETL em Python** via [`scripts/etl_fontes_externas.py`](./scripts/etl_fontes_externas.py) (IBGE/INMET) e [`scripts/etl_entrega2.py`](./scripts/etl_entrega2.py) (extração, normalização temporal, codificação de operações e auditoria de registros rejeitados em `fato_qualidade_etl`).
- **Mapeamento climático** das filiais às estações meteorológicas mais próximas em [`scripts/auditar_inmet_filiais.py`](./scripts/auditar_inmet_filiais.py).

### Etapa 3 — Camada Analítica na Nuvem e Dashboard BI
Implementada em [`sql/schema_supabase_bi.sql`](./sql/schema_supabase_bi.sql), [`csv_bi/`](./csv_bi/) e [`dashboard/`](./dashboard/):
- **Banco analítico no Supabase (PostgreSQL)** com **Row Level Security (RLS)** habilitado apenas para leitura (`SELECT` público).
- **Dashboard Web estilo Power BI** (barra lateral esquerda fixa, tela cheia sem rolagem global, filtros cruzados clicáveis e botão de expansão `80%` com minimização lateral em todos os gráficos).

---

## Painéis Disponíveis no Dashboard

| Aba | Foco Analítico |
| --- | --- |
| **Vendas** | Demanda líquida, devoluções, comparativo ano contra ano (`Jan–Dez`), consignado e ranking das 5 lojas de varejo (excluindo a Matriz). |
| **Mix & Grade** | Top 10 coleções, Top 10 grupos de produto, curva de grade ordenada (`PP → G4`) e taxa de devolução (%) por grupo. |
| **Previsão IA** | Série histórica (`Abr/24–Set/26`) vs. previsão recursiva (`Out–Dez/26`) com **XGBoost**, **Random Forest** e baseline **Média Móvel**, além do backtest `WMAPE` (`H1–H4`). |
| **Produção** | Entradas reais de peças acabadas (`PRODUCAO_ENTRADA`), comparativo sazonal por trimestre (`Q1–Q4`) e Top 10 coleções produzidas. |
| **Estoque & Clima** | Mapa geográfico IBGE + estações INMET, estoque disponível vs. reservado por coleção e impacto do clima (faixas de temperatura `°C` / chuva `mm`, dispersão com tendência linear `r` e série temporal). |
| **Cadastros** | Saúde cadastral dos SKUs (`completos` vs. `pendentes`), causas de atributos ausentes e rosca por situação no ERP (`Ativos` vs. `Inativos`). |
| **Qualidade ETL** | Auditoria das regras de saneamento (`fato_qualidade_etl`) aplicadas durante a carga do Data Warehouse. |
| **Tabelas** | Detalhamento tabular pesquisável e exportável de cadastros incompletos, movimentações e logs de qualidade ETL. |

---

## Estrutura do Repositório

```text
.
├── apresentacoes/
│   └── Entrega_2_ETL_Data_Warehouse.pptx   # Apresentação da arquitetura ETL e Data Warehouse
├── csv_bi/                                 # 13 arquivos CSV limpos equivalentes às tabelas do BI
│   ├── README.md                           # Dicionário de tabelas, contagens e colunas SQL
│   └── bi_*.csv                            # Dados prontos para importação/análise
├── dashboard/                              # Aplicação Next.js (App Router + Tailwind + Recharts)
│   ├── app/                                # Layout raiz e página principal
│   ├── components/                         # Painéis do BI, filtros e modo foco (80%)
│   ├── lib/supabase.ts                     # Cliente Supabase paginado e tipagem TypeScript
│   └── package.json
├── docs/
│   ├── ENTREGA_2.md                        # Documentação técnica do processo ETL e cargas
│   └── EXEMPLOS_TRANSFORMACAO.md           # Exemplos antes/depois das transformações
├── scripts/
│   ├── auditar_inmet_filiais.py            # Associação geográfica filial ↔ estação INMET
│   ├── etl_entrega2.py                     # Pipeline principal do Data Warehouse (SQLite)
│   ├── etl_fontes_externas.py              # Coleta e tratamento de dados IBGE e INMET
│   ├── gerar_carga_supabase.py             # Extração do DW para as 8 tabelas BI iniciais
│   ├── gerar_carga_supabase_extra.py       # Geração de previsões (XGB/RF) e mix/grade (5 tabelas)
│   └── treinar_comparacao_rf_xgboost.py    # Backtest comparativo H1–H4 (XGBoost vs. RF)
├── sql/
│   ├── schema_estrela.sql                  # DDL completo do Star Schema (DW)
│   └── schema_supabase_bi.sql              # DDL + RLS das 8 tabelas analíticas iniciais no Supabase
├── ETAPA_1_BI_COMPLETA.md                  # Especificação da Etapa 1
├── requirements.txt                        # Dependências Python do ETL e modelos ML
└── README.md
```

---

## Como Reproduzir o Projeto

### Pré-requisitos
- **Node.js 20+** e **npm** (para o dashboard)
- Conta no **Supabase** (para hospedar as tabelas analíticas PostgreSQL)
- **Python 3.10+** (opcional, necessário apenas no Modo 2 se for reexecutar o ETL completo)

### Modo 1 — Reprodução Rápida (usando os CSVs limpos de `csv_bi/`)

Este modo permite subir todo o banco no Supabase e rodar o dashboard localmente sem precisar dos dumps brutos do ERP.

1. **Clonar o repositório:**
   ```bash
   git clone https://github.com/erikestevam/etl-datawarehouse.git
   cd etl-datawarehouse
   ```

2. **Criar e popular as tabelas no Supabase:**
   - Crie um projeto no Supabase e abra o **SQL Editor**.
   - Execute o script [`sql/schema_supabase_bi.sql`](./sql/schema_supabase_bi.sql) para criar as 8 tabelas analíticas iniciais (`bi_filiais`, `bi_cadastros_resumo`, `bi_cadastros_incompletos`, `bi_producao_mensal`, `bi_movimentos_mensal`, `bi_estoque_geografia`, `bi_demanda_clima`, `bi_qualidade_carga`) com RLS habilitado para leitura.
   - Crie também as 5 tabelas complementares (`bi_previsao_mensal`, `bi_previsao_metricas`, `bi_previsao_shap`, `bi_vendas_mix`, `bi_vendas_grade`) com leitura pública via RLS usando as colunas documentadas em [`csv_bi/README.md`](./csv_bi/README.md).
   - Importe os 13 arquivos de [`csv_bi/`](./csv_bi/) correspondentes para cada tabela pelo **Table Editor** (`Import CSV`) ou via `psql` (`\copy`).

3. **Configurar as credenciais do frontend:**
   Crie o arquivo `dashboard/.env.local` com as chaves públicas do seu projeto Supabase:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=SUA-CHAVE-PUBLICA-ANON-OU-PUBLISHABLE
   ```

4. **Instalar dependências e iniciar o dashboard:**
   ```bash
   cd dashboard
   npm install
   npm run dev
   ```
   Acesse `http://localhost:3000`. Para validar build de produção:
   ```bash
   npm run lint && npm run build
   ```

---

### Modo 2 — Reprodução Completa do ETL e Previsão ML (ambiente com dumps locais)

Para reconstruir o Data Warehouse local a partir das exportações SQL/CSV do ERP Firebird (não versionadas no Git por sigilo empresarial):

1. **Instalar dependências Python:**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

2. **Consolidar fontes externas (IBGE/INMET) e construir o DW em Esquema Estrela:**
   ```bash
   python3 scripts/etl_fontes_externas.py
   python3 scripts/etl_entrega2.py
   ```
   O pipeline gera o banco analítico local em `output/entrega2_dw_estrela.db`.

3. **Gerar os lotes SQL de carga para o Supabase:**
   ```bash
   python3 scripts/gerar_carga_supabase.py --out-dir tmp/supa_base
   python3 scripts/treinar_comparacao_rf_xgboost.py
   python3 scripts/gerar_carga_supabase_extra.py --out-dir tmp/supa_extra
   ```

---

### Deploy em Produção (Vercel)

1. Importe este repositório na **Vercel**.
2. Em **Root Directory**, selecione `dashboard` (framework detectado automaticamente: **Next.js**).
3. Cadastre as variáveis de ambiente `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e faça o deploy.

---

## Sigilo e Governança dos Dados

Por razões de sigilo empresarial, arquivos de dados brutos do ERP (`.db`, `.sqlite`, `.sql` de dump e planilhas `.csv` originais) estão bloqueados pelo [`.gitignore`](./.gitignore) e não sobem para o GitHub. Apenas as **13 tabelas analíticas agregadas e saneadas** em [`csv_bi/`](./csv_bi/) estão publicadas para garantir a reprodutibilidade do BI.
