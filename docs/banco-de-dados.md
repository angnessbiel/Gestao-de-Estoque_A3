# Documentação do Banco de Dados — Estoca

**Versão 1.1** · **29/11/2026** · **Referência de código:** tag `v1.0.0`, commit `2ea4aeb` · **Pedra Branca, SC**

> **Nota de autoria.** Este documento foi escrito a partir da leitura direta de `supabase/schema.sql`, `supabase/seed.sql`, dos tipos gerados em `src/integrations/supabase/types.ts` e das regras implementadas em `src/lib/inventory.ts` e nas rotas da aplicação. A documentação anterior do projeto não foi utilizada como base. O diagrama MER abaixo é a imagem fornecida pelo grupo e foi incorporada como figura.

## Sumário

- [1. Objetivo e escopo](#sec-1)
- [2. Visão geral do modelo](#sec-2)
- [3. Modelo entidade-relacionamento](#sec-3)
  - [3.1 Legenda](#sec-31)
  - [3.2 Leitura das relações](#sec-32)
- [4. Dicionário de dados](#sec-4)
  - [4.1 Tabela `funcionario`](#sec-41)
  - [4.2 Tabela `produto`](#sec-42)
  - [4.3 Tabela `movimentacao`](#sec-43)
  - [4.4 Tabela `relatorio`](#sec-44)
  - [4.5 Tipo enumerado](#sec-45)
  - [4.6 Normalização](#sec-46)
  - [4.7 Critérios das restrições UNIQUE](#sec-47)
- [5. Índices](#sec-5)
- [6. Regras de negócio no banco](#sec-6)
  - [6.1 Fluxo de uma movimentação](#sec-61)
- [7. Segurança de acesso](#sec-7)
- [8. Dados de demonstração](#sec-8)
- [9. Consultas de referência](#sec-9)
  - [9.1 Saldo e valor total do estoque](#sec-91)
  - [9.2 Produtos abaixo do mínimo](#sec-92)
  - [9.3 Movimentações em um período](#sec-93)
  - [9.4 Histórico completo de um produto](#sec-94)
  - [9.5 Entradas e saídas consolidadas](#sec-95)
- [10. Aplicação e manutenção](#sec-10)
- [11. Decisões de modelagem](#sec-11)
- [12. Rastreabilidade](#sec-12)
- [Anexo A — Script de criação do banco](#sec-anexo-a)

---


<a id="sec-1"></a>
## 1. Objetivo e escopo

Este documento descreve o modelo de dados do Estoca, um sistema de gestão de estoque mantido em PostgreSQL no Supabase. Ele registra a estrutura das tabelas, os tipos de coluna, as restrições de integridade, os relacionamentos, as regras de negócio aplicadas por gatilhos, as políticas de segurança e os dados de demonstração.

O escopo é o schema `public`, que contém quatro tabelas e um tipo enumerado. A autenticação é tratada pelo Supabase Auth, em `auth.users`; a senha do usuário nunca é armazenada nas tabelas descritas aqui. A aplicação acessa o banco diretamente por PostgREST, sem uma API intermediária.

---

<a id="sec-2"></a>
## 2. Visão geral do modelo

O modelo gira em torno de três fatos: **quem** mexe no estoque (`funcionario`), **o que** é controlado (`produto`) e **o que aconteceu** (`movimentacao`). A quarta tabela, `relatorio`, registra saídas de relatórios já gerados, mas não é obrigatória para o cálculo dos indicadores — a tela de relatórios da aplicação deriva os números diretamente de `produto` e `movimentacao`.

| Elemento | Quantidade | Finalidade |
| --- | --- | --- |
| Tabelas | 4 | `funcionario`, `produto`, `movimentacao`, `relatorio` |
| Tipos enumerados | 1 | `tipo_movimentacao` (`entrada`, `saida`) |
| Gatilhos | 3 | Inicialização de saldo, proteção do saldo, aplicação da movimentação |
| Índices | 5 | Chaves estrangeiras, datas e consultas; as 5 colunas `UNIQUE` geram índices implícitos |
| Políticas RLS | 5 | Acesso de usuários autenticados por tabela |

---

<a id="sec-3"></a>
## 3. Modelo entidade-relacionamento

![Modelo entidade-relacionamento do Estoca](mer-estoca.png)

**Figura 1.** Modelo entidade-relacionamento do Estoca. A figura mantém a notação original enviada pelo grupo.

<a id="sec-31"></a>
### 3.1 Legenda

| Símbolo | Significado |
| --- | --- |
| `PK` | Chave primária; identifica a linha de forma única |
| `FK` | Chave estrangeira; referencia a chave primária de outra tabela |
| `UK` | Valor único (`UNIQUE`); não pode se repetir na tabela |
| `1:N` | Um registro da entidade da esquerda se relaciona a muitos da direita |
| `0..1` | O relacionamento é opcional; o círculo indica que o valor pode não existir |

<a id="sec-32"></a>
### 3.2 Leitura das relações

- `funcionario` **1:N** `produto` — um funcionário pode ter criado vários produtos. A coluna `produto.created_by` é opcional: produtos criados sem vínculo continuam válidos.
- `funcionario` **1:N** `movimentacao` — toda movimentação exige um funcionário responsável. O vínculo é obrigatório dos dois lados da relação.
- `produto` **1:N** `movimentacao` — um produto acumula várias entradas e saídas. A movimentação exige um produto existente.
- `movimentacao` **1:N** `relatorio` — um relatório pode apontar para uma movimentação específica. O vínculo é opcional, então um relatório pode existir sem movimentação associada.

---

<a id="sec-4"></a>
## 4. Dicionário de dados

As colunas abaixo foram conferidas contra o SQL de criação e contra os tipos TypeScript gerados. `NULL` indica que a coluna admite valor nulo; quando há `DEFAULT`, o valor é aplicado pelo banco se a aplicação omitir a coluna.

<a id="sec-41"></a>
### 4.1 Tabela `funcionario`

Cadastro de pessoas que operam o sistema. O `login` espelha o e-mail do usuário no Supabase Auth; a senha fica apenas no Auth.

| Coluna | Tipo | Nulo | Default | Descrição |
| --- | --- | --- | --- | --- |
| `id_funcionario` | `BIGINT` | não | identity | Chave primária gerada automaticamente |
| `nome` | `VARCHAR(100)` | não | — | Nome completo do funcionário |
| `cpf` | `CHAR(11)` | não | — | CPF com 11 dígitos, `UNIQUE` |
| `telefone` | `VARCHAR(15)` | sim | — | Telefone opcional, `UNIQUE` |
| `funcao` | `VARCHAR(50)` | não | — | Cargo ou função exercida |
| `login` | `VARCHAR(100)` | sim | — | Identificador do usuário no Auth, `UNIQUE` |

<a id="sec-42"></a>
### 4.2 Tabela `produto`

Catálogo e saldo atual de cada item. O saldo é mantido pelos gatilhos e não deve ser escrito diretamente pela aplicação.

| Coluna | Tipo | Nulo | Default | Descrição |
| --- | --- | --- | --- | --- |
| `id_produto` | `BIGINT` | não | identity | Chave primária |
| `sku` | `VARCHAR(50)` | não | — | Código do produto, `UNIQUE` |
| `nome` | `VARCHAR(150)` | não | — | Nome do produto, `UNIQUE` |
| `categoria` | `VARCHAR(100)` | sim | — | Agrupamento do produto |
| `unidade` | `VARCHAR(10)` | não | `'un'` | Unidade de medida (`un`, `pc`, `par`, etc.) |
| `preco` | `NUMERIC(12,2)` | não | `0` | Preço de custo; `CHECK (preco >= 0)` |
| `quantidade` | `INTEGER` | não | `0` | Saldo disponível; `CHECK (quantidade >= 0)` |
| `quant_min` | `INTEGER` | não | `0` | Estoque mínimo para alerta; `CHECK (quant_min >= 0)` |
| `status` | `BOOLEAN` | não | `TRUE` | Indica se o produto está ativo |
| `created_by` | `BIGINT` | sim | — | FK para `funcionario.id_funcionario`; `ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ` | não | `now()` | Data de criação do registro |
| `updated_at` | `TIMESTAMPTZ` | não | `now()` | Atualizado automaticamente a cada `UPDATE` |

<a id="sec-43"></a>
### 4.3 Tabela `movimentacao`

Histórico de entradas e saídas. Pela API, as linhas não podem ser alteradas nem excluídas, e o saldo de `produto` é ajustado por gatilho. A exclusão física do produto, porém, remove seu histórico por `ON DELETE CASCADE`; para retirar um item de uso sem perder esse histórico, inative-o com `status = FALSE`.

| Coluna | Tipo | Nulo | Default | Descrição |
| --- | --- | --- | --- | --- |
| `id_movimentacao` | `BIGINT` | não | identity | Chave primária |
| `id_produto` | `BIGINT` | não | — | FK para `produto`; `ON DELETE CASCADE` |
| `id_funcionario` | `BIGINT` | não | — | FK para `funcionario`; responsável pela operação |
| `tipo` | `tipo_movimentacao` | não | — | `entrada` ou `saida` |
| `quantidade` | `INTEGER` | não | — | Quantidade movimentada; `CHECK (quantidade > 0)` |
| `fornecedor` | `VARCHAR(150)` | sim | — | Origem informada nas entradas |
| `destinatario` | `VARCHAR(150)` | sim | — | Destino informado nas saídas |
| `observacao` | `VARCHAR(300)` | sim | — | Texto livre explicativo |
| `datamov` | `TIMESTAMPTZ` | não | `now()` | Data e hora da movimentação |

<a id="sec-44"></a>
### 4.4 Tabela `relatorio`

Registro opcional de relatórios gerados. Guarda o tipo e uma descrição curta; o relacionamento com a movimentação permite rastrear a origem de um relatório específico.

| Coluna | Tipo | Nulo | Default | Descrição |
| --- | --- | --- | --- | --- |
| `id_relatorio` | `BIGINT` | não | identity | Chave primária |
| `tipo` | `VARCHAR(50)` | não | — | Tipo do relatório (`estoque atual`, `por período`, etc.) |
| `datarel` | `TIMESTAMPTZ` | não | `now()` | Data de geração |
| `detalhes` | `VARCHAR(500)` | sim | — | Descrição ou parâmetros usados |
| `id_movimentacao` | `BIGINT` | sim | — | FK para `movimentacao`; `ON DELETE SET NULL` |

<a id="sec-45"></a>
### 4.5 Tipo enumerado

```sql
CREATE TYPE public.tipo_movimentacao AS ENUM ('entrada', 'saida');
```

O enum evita valores fora do domínio e dispensa uma tabela de domínio adicional. O TypeScript gerado reflete o tipo como `tipo_movimentacao: "entrada" | "saida"`.

---

<a id="sec-46"></a>
### 4.6 Normalização

| Forma | Verificação no modelo |
| --- | --- |
| 1FN | Cada linha representa um fato e as colunas contêm valores atômicos: uma `movimentacao` por operação, `tipo` limitado ao enum e nenhuma lista de produtos ou responsáveis dentro de uma coluna. |
| 2FN | Todas as chaves primárias são simples (`id_funcionario`, `id_produto`, `id_movimentacao`, `id_relatorio`), portanto não existe dependência parcial de chave composta. |
| 3FN | Atributos não-chave dependem da chave da própria tabela: `movimentacao` guarda `id_produto` e `id_funcionario` como FKs, sem repetir `sku` ou `nome`; `produto` guarda `created_by`, sem copiar os dados do funcionário. |

A única saída deliberada da 3FN é `produto.quantidade`: o saldo poderia ser recalculado somando as movimentações, mas é mantido na tabela para consultas rápidas e atualizado pelos gatilhos. Trata-se de uma denormalização controlada, protegida pelas regras RN-01 a RN-03.

<a id="sec-47"></a>
### 4.7 Critérios das restrições `UNIQUE`

| Coluna | Critério adotado | Revisão recomendada |
| --- | --- | --- |
| `funcionario.cpf` | Documento é identificador natural da pessoa; duplicidade indicaria cadastro repetido. | Manter. |
| `funcionario.login` | Cada login deve apontar para um único usuário do Auth. | Manter. |
| `funcionario.telefone` | Regra auxiliar para evitar funcionários duplicados com o mesmo contato. | Rever se a empresa permitir telefone compartilhado; nesse caso retirar o `UNIQUE` e manter apenas `cpf`. |
| `produto.sku` | Chave natural do catálogo. | Manter. |
| `produto.nome` | Evita que o mesmo item seja cadastrado duas vezes por erro de digitação. | Rever se itens com nome igual, mas especificações diferentes, precisarem coexistir; nesse caso manter apenas `sku`. |

As duas restrições marcadas como "rever" permanecem no script atual: são decisões de negócio do protótipo, não erros de digitação do esquema.

---

<a id="sec-5"></a>
## 5. Índices

O PostgreSQL não cria índice automático para chaves estrangeiras, então os índices abaixo foram declarados explicitamente para acelerar junções e filtros frequentes.

| Índice | Tabela | Coluna | Motivo |
| --- | --- | --- | --- |
| `idx_produto_created_by` | `produto` | `created_by` | Junção com `funcionario` |
| `idx_mov_produto` | `movimentacao` | `id_produto` | Histórico por produto |
| `idx_mov_funcionario` | `movimentacao` | `id_funcionario` | Histórico por responsável |
| `idx_mov_data` | `movimentacao` | `datamov DESC` | Relatórios por período |
| `idx_relatorio_data` | `relatorio` | `datarel DESC` | Listagem recente de relatórios |

As colunas `sku`, `nome`, `cpf`, `telefone` e `login` já possuem índice implícito por causa das restrições `UNIQUE`.

---

<a id="sec-6"></a>
## 6. Regras de negócio no banco

As regras abaixo são executadas pelo próprio PostgreSQL. Isso impede que uma integração externa burle as regras da interface.

| Código | Regra | Mecanismo |
| --- | --- | --- |
| RN-01 | Todo produto começa com saldo zero | Gatilho `trg_produto_insert`, `BEFORE INSERT` |
| RN-02 | A quantidade em `produto` só muda por movimentação | Gatilho `trg_produto_update`; usa `pg_trigger_depth()` para distinguir o `UPDATE` interno |
| RN-03 | Saída nunca pode superar o saldo disponível | Gatilho `trg_movimentacao_aplica`, com `SELECT ... FOR UPDATE` |
| RN-04 | Preço, saldo e mínimo não podem ser negativos | Restrições `chk_preco`, `chk_quantidade`, `chk_quant_min` |
| RN-05 | Toda movimentação tem quantidade positiva | Restrição `chk_mov_qtd` |
| RN-06 | `updated_at` acompanha cada alteração | Gatilho `trg_produto_update` |
| RN-07 | SKU, nome, CPF, telefone e login não se repetem | Restrições `UNIQUE` (critérios em 4.7) |

<a id="sec-61"></a>
### 6.1 Fluxo de uma movimentação

Quando a aplicação insere uma linha em `movimentacao`, o banco executa, na mesma transação:

1. bloqueia a linha do produto com `FOR UPDATE` para evitar concorrência;
2. verifica se o produto existe;
3. se for saída, compara `quantidade` com o saldo atual e aborta com `Estoque insuficiente` quando necessário;
4. soma ou subtrai a quantidade no produto;
5. devolve a linha inserida ao cliente.

Como o `UPDATE` interno acontece dentro do gatilho, `pg_trigger_depth()` é usado para que a regra RN-02 não reverta a própria atualização feita pelo gatilho de movimentação.

---

<a id="sec-7"></a>
## 7. Segurança de acesso

O schema `public` é exposto pela API do Supabase. Por isso, as quatro tabelas têm **Row Level Security** habilitado. Sem política, a API não acessa nenhuma linha; conexões como `postgres` ou `service_role` ignoram o RLS.

| Tabela | Operações liberadas para `authenticated` | Política |
| --- | --- | --- |
| `funcionario` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | `auth_all_funcionario` |
| `produto` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | `auth_all_produto` |
| `movimentacao` | `SELECT`, `INSERT` | `auth_read_movimentacao`, `auth_insert_movimentacao` |
| `relatorio` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` | `auth_all_relatorio` |

**Limitação assumida:** as políticas usam `USING (true)` e `WITH CHECK (true)` para `authenticated`; qualquer usuário autenticado tem acesso amplo a `funcionario`, `produto` e `relatorio`, além de poder ler e inserir em `movimentacao`. Não há separação por papel ou por funcionário. Isso é aceitável no escopo acadêmico do protótipo, mas não em produção.

A tabela `movimentacao` não permite `UPDATE` nem `DELETE` pela API: alterar ou remover uma movimentação desfaria o saldo calculado pelos gatilhos e quebraria o histórico. O front-end traduz falhas de chave estrangeira em mensagens amigáveis, por exemplo quando se tenta excluir um funcionário que ainda tem movimentações.

Nenhuma credencial do Supabase é gravada no repositório. As chaves são lidas de variáveis de ambiente na sessão local.

---

<a id="sec-8"></a>
## 8. Dados de demonstração

O arquivo `supabase/seed.sql` é idempotente: se já existir qualquer movimentação, ele não insere nada. Em uma instância vazia, ele cria:

- 2 funcionários: Ana Ribeiro (Almoxarife) e Bruno Carvalho (Conferente);
- 4 produtos: `CAN-001`, `PAP-002`, `DET-003` e `LUV-004`;
- 8 movimentações: uma entrada e uma saída para cada produto.

Os saldos resultantes são:

| SKU | Entrada | Saída | Saldo final |
| --- | ---: | ---: | ---: |
| `CAN-001` | 100 | 85 | 15 |
| `PAP-002` | 20 | 16 | 4 |
| `DET-003` | 40 | 5 | 35 |
| `LUV-004` | 50 | 20 | 30 |

Esses números não são gravados no seed: eles aparecem porque os gatilhos aplicam as movimentações durante o `INSERT`.

---

<a id="sec-9"></a>
## 9. Consultas de referência

<a id="sec-91"></a>
### 9.1 Saldo e valor total do estoque

```sql
SELECT sku,
       nome,
       quantidade,
       quant_min,
       preco,
       ROUND(quantidade * preco, 2) AS valor_total
FROM public.produto
WHERE status
ORDER BY nome;
```

<a id="sec-92"></a>
### 9.2 Produtos abaixo do mínimo

```sql
SELECT sku, nome, quantidade, quant_min
FROM public.produto
WHERE status
  AND quantidade <= quant_min
ORDER BY quantidade, nome;
```

<a id="sec-93"></a>
### 9.3 Movimentações em um período

```sql
SELECT m.datamov,
       m.tipo,
       m.quantidade,
       p.sku,
       p.nome AS produto,
       f.nome AS responsavel
FROM public.movimentacao m
JOIN public.produto p     ON p.id_produto = m.id_produto
JOIN public.funcionario f ON f.id_funcionario = m.id_funcionario
WHERE m.datamov >= '2026-11-01T00:00:00Z'
  AND m.datamov <  '2026-12-01T00:00:00Z'
ORDER BY m.datamov DESC;
```

<a id="sec-94"></a>
### 9.4 Histórico completo de um produto

```sql
SELECT datamov,
       tipo,
       quantidade,
       CASE WHEN tipo = 'entrada' THEN quantidade ELSE -quantidade END AS delta,
       fornecedor,
       destinatario,
       observacao
FROM public.movimentacao
WHERE id_produto = 1
ORDER BY datamov DESC;
```

<a id="sec-95"></a>
### 9.5 Entradas e saídas consolidadas

```sql
SELECT tipo,
       SUM(quantidade) AS total,
       COUNT(*)        AS lancamentos
FROM public.movimentacao
GROUP BY tipo
ORDER BY tipo;
```

---

<a id="sec-10"></a>
## 10. Aplicação e manutenção

1. Crie o projeto no Supabase e abra o **SQL Editor**.
2. Execute `supabase/schema.sql` uma única vez.
3. Execute `supabase/seed.sql` apenas se quiser dados de demonstração.
4. Regere os tipos da aplicação com `npx supabase gen types typescript --linked > src/integrations/supabase/types.ts`.
5. Rode `npm test` e `npm run build` para confirmar que o front-end continua coerente com o banco.

Ao alterar o schema, atualize também `supabase/schema.sql`, os tipos gerados e esta documentação na mesma mudança. A ordem recomendada de criação é: enum, funcionário, produto, movimentação, relatório, funções, gatilhos e políticas — é a ordem usada pelo script atual.

Para ambientes compartilhados, nunca execute `seed.sql` em produção: ele foi pensado apenas para demonstração e já se protege contra duplicidade.

---

<a id="sec-11"></a>
## 11. Decisões de modelagem

| Decisão | Justificativa |
| --- | --- |
| Senha fora de `funcionario` | O Supabase Auth já gerencia credenciais; guardar a senha no schema `public` seria duplicação e risco de vazamento |
| `created_by` com `ON DELETE SET NULL` | A autoria é informativa; excluir o funcionário não deve apagar o produto |
| Movimentação sem `UPDATE`/`DELETE` | O saldo é derivado do histórico; alterar o histórico invalidaria o estoque |
| `ON DELETE CASCADE` em `movimentacao.id_produto` | A exclusão física remove o histórico; a operação recomendada é inativar com `status = FALSE`, preservando as movimentações |
| `NUMERIC(12,2)` para preço | Evita erro de arredondamento de ponto flutuante em valores monetários |
| `TIMESTAMPTZ` para datas | Registra o instante com fuso, importante para relatórios por período |
| `relatorio` desacoplada | A tela calcula indicadores em memória; a tabela serve como registro opcional, não como fonte obrigatória |
| Gatilhos no banco | Garante as regras mesmo quando o acesso vem de fora da aplicação |
| `UNIQUE` em `produto.nome` | Reduz duplicidade por erro de cadastro; revisar se variações com o mesmo nome precisarem coexistir (4.7) |
| `UNIQUE` em `funcionario.telefone` | Regra auxiliar contra cadastro repetido; revisar se telefone compartilhado for legítimo (4.7) |

---

<a id="sec-12"></a>
## 12. Rastreabilidade

| Artefato | Local | Função |
| --- | --- | --- |
| Definição do schema | `supabase/schema.sql` | Fonte oficial das tabelas, gatilhos e políticas |
| Script distribuído | `script-criacao.sql` | Cópia executável do schema com comentários ajustados |
| Dados de demonstração | `supabase/seed.sql` | Carga inicial opcional |
| Tipos do cliente | `src/integrations/supabase/types.ts` | Contrato TypeScript usado pelo front-end |
| Regras e validações | `src/lib/inventory.ts` | Schemas Zod, cálculos e mensagens de erro |
| Tela de relatórios | `src/routes/_authenticated/relatorios.tsx` | Consumo de `produto` e `movimentacao` |
| Figura do MER | `mer-estoca.png` | Representação visual fornecida pelo grupo |

Todos os arquivos listados fazem parte da tag `v1.0.0` do repositório `angnessbiel/Gestao-de-Estoque_A3`.

---

<a id="sec-anexo-a"></a>
## Anexo A — Script de criação do banco

O conteúdo abaixo deriva de `supabase/schema.sql` na tag `v1.0.0`. Ele cria o enum, as quatro tabelas, os índices, as três funções e os gatilhos, além de habilitar o RLS e criar as cinco políticas. Dois comentários históricos que citavam outro SGBD foram reescritos; nenhuma instrução SQL foi alterada. O mesmo texto está disponível como `script-criacao.sql` nesta pasta, pronto para ser colado no SQL Editor do Supabase.

```sql
-- ======================================================
-- ESTOQUE - PostgreSQL (Supabase)
-- Rode no Supabase: SQL Editor > New query > colar > Run
-- ======================================================

-- ======================================================
-- FUNCIONARIO
-- ======================================================
CREATE TABLE public.funcionario (
    id_funcionario BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    nome           VARCHAR(100) NOT NULL,
    cpf            CHAR(11)     NOT NULL UNIQUE,
    telefone       VARCHAR(15)  UNIQUE,
    funcao         VARCHAR(50)  NOT NULL,
    -- Espelho do usuario do Supabase Auth. A senha NAO e guardada aqui:
    -- o credencial fica exclusivamente no Auth (tabela auth.users).
    login          VARCHAR(100) UNIQUE
);

-- ======================================================
-- PRODUTO
-- ======================================================
CREATE TABLE public.produto (
    id_produto  BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    sku         VARCHAR(50)   NOT NULL UNIQUE,
    nome        VARCHAR(150)  NOT NULL UNIQUE,   -- o UNIQUE já cria índice em nome
    categoria   VARCHAR(100),
    unidade     VARCHAR(10)   NOT NULL DEFAULT 'un',
    preco       NUMERIC(12,2) NOT NULL DEFAULT 0,   -- preço de custo
    quantidade  INTEGER       NOT NULL DEFAULT 0,
    quant_min   INTEGER       NOT NULL DEFAULT 0,
    status      BOOLEAN       NOT NULL DEFAULT TRUE,
    created_by  BIGINT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT chk_preco      CHECK (preco >= 0),
    CONSTRAINT chk_quantidade CHECK (quantidade >= 0),
    CONSTRAINT chk_quant_min  CHECK (quant_min >= 0),
    CONSTRAINT fk_produto_func FOREIGN KEY (created_by)
        REFERENCES public.funcionario (id_funcionario) ON DELETE SET NULL
);

-- PostgreSQL não indexa FKs automaticamente
CREATE INDEX idx_produto_created_by ON public.produto (created_by);

-- ======================================================
-- MOVIMENTACAO
-- ======================================================
CREATE TYPE public.tipo_movimentacao AS ENUM ('entrada', 'saida');

CREATE TABLE public.movimentacao (
    id_movimentacao BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    id_produto      BIGINT NOT NULL,
    id_funcionario  BIGINT NOT NULL,
    tipo            public.tipo_movimentacao NOT NULL,
    quantidade      INTEGER NOT NULL,
    -- Fornecedor (entrada) e destinatario (saida) substituem o campo generico
    fornecedor      VARCHAR(150),
    destinatario    VARCHAR(150),
    observacao      VARCHAR(300),
    datamov         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_mov_qtd CHECK (quantidade > 0),
    CONSTRAINT fk_mov_produto FOREIGN KEY (id_produto)
        REFERENCES public.produto (id_produto) ON DELETE CASCADE,
    CONSTRAINT fk_mov_func FOREIGN KEY (id_funcionario)
        REFERENCES public.funcionario (id_funcionario)
);

CREATE INDEX idx_mov_produto     ON public.movimentacao (id_produto);
CREATE INDEX idx_mov_funcionario ON public.movimentacao (id_funcionario);
CREATE INDEX idx_mov_data        ON public.movimentacao (datamov DESC);

-- ======================================================
-- RELATORIO
-- ======================================================
CREATE TABLE public.relatorio (
    id_relatorio   BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    tipo           VARCHAR(50)  NOT NULL,
    datarel        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    detalhes       VARCHAR(500),
    id_movimentacao BIGINT NULL,
    CONSTRAINT fk_relatorio_mov FOREIGN KEY (id_movimentacao)
        REFERENCES public.movimentacao (id_movimentacao) ON DELETE SET NULL
);

CREATE INDEX idx_relatorio_data ON public.relatorio (datarel DESC);

-- ======================================================
-- TRIGGERS
-- ======================================================

-- Ao inserir produto, a quantidade sempre começa em 0
CREATE OR REPLACE FUNCTION public.fn_produto_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.quantidade := 0;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_produto_insert
BEFORE INSERT ON public.produto
FOR EACH ROW EXECUTE FUNCTION public.fn_produto_insert();

-- A quantidade só pode mudar via movimentação
-- (pg_trigger_depth() > 1 identifica o UPDATE disparado de dentro do gatilho)
-- Também mantém updated_at a cada alteração
CREATE OR REPLACE FUNCTION public.fn_produto_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.quantidade <> OLD.quantidade AND pg_trigger_depth() < 2 THEN
        NEW.quantidade := OLD.quantidade;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_produto_update
BEFORE UPDATE ON public.produto
FOR EACH ROW EXECUTE FUNCTION public.fn_produto_update();

-- Aplica a movimentação no estoque (bloqueia saída maior que o disponível)
CREATE OR REPLACE FUNCTION public.fn_movimentacao_aplica()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    atual INTEGER;
BEGIN
    SELECT quantidade INTO atual
      FROM public.produto
     WHERE id_produto = NEW.id_produto
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Produto não encontrado' USING ERRCODE = 'P0001';
    END IF;

    IF NEW.tipo = 'saida' AND atual < NEW.quantidade THEN
        RAISE EXCEPTION 'Estoque insuficiente' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.produto
       SET quantidade = quantidade
                      + CASE WHEN NEW.tipo = 'entrada' THEN NEW.quantidade
                             ELSE -NEW.quantidade END
     WHERE id_produto = NEW.id_produto;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_movimentacao_aplica
BEFORE INSERT ON public.movimentacao
FOR EACH ROW EXECUTE FUNCTION public.fn_movimentacao_aplica();

-- ======================================================
-- SEGURANÇA (Supabase expõe o schema public pela API)
-- ======================================================
-- Com RLS ligado e sem policies, a API (anon/authenticated) não acessa nada.
-- Conexão direta como postgres/service_role ignora o RLS.
ALTER TABLE public.funcionario  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produto      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relatorio    ENABLE ROW LEVEL SECURITY;

-- Usuários logados (front Estoca) podem ler e gravar tudo.
-- Movimentação só aceita leitura e inclusão: alterar/excluir desfaria o estoque.
CREATE POLICY "auth_all_funcionario" ON public.funcionario FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all_produto"     ON public.produto     FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_read_movimentacao"   ON public.movimentacao FOR SELECT TO authenticated USING (true);
CREATE POLICY "auth_insert_movimentacao" ON public.movimentacao FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth_all_relatorio" ON public.relatorio FOR ALL TO authenticated USING (true) WITH CHECK (true);
```
