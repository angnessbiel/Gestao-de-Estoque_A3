# Banco de dados

Postgres no Supabase. O schema completo está em [`supabase/schema.sql`](../supabase/schema.sql) e
deve ser executado no **SQL Editor** do projeto.

## Modelo

```mermaid
erDiagram
    FUNCIONARIO ||--o{ PRODUTO : "cria"
    FUNCIONARIO ||--o{ MOVIMENTACAO : "responsavel"
    PRODUTO ||--o{ MOVIMENTACAO : "recebe"

    FUNCIONARIO {
        bigint id_funcionario PK
        varchar nome
        char cpf UK
        varchar telefone UK
        varchar funcao
    }

    PRODUTO {
        bigint id_produto PK
        varchar sku UK
        varchar nome UK
        varchar categoria
        varchar unidade
        numeric preco
        integer quantidade
        integer quant_min
        boolean status
        bigint created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    MOVIMENTACAO {
        bigint id_movimentacao PK
        bigint id_produto FK
        bigint id_funcionario FK
        tipo_movimentacao tipo
        integer quantidade
        varchar observacao
        timestamptz datamov
    }
```

## Regras garantidas pelo banco

| Regra | Como é garantida |
| --- | --- |
| Produto novo começa com saldo zero | `trg_produto_insert` sobrescreve `quantidade` no `INSERT` |
| Saldo só muda por movimentação | `trg_produto_update` restaura o valor antigo se o `UPDATE` não vier do trigger de movimentação |
| Entrada soma e saída subtrai | `trg_movimentacao_aplica` atualiza o produto na mesma transação |
| Saída maior que o saldo é bloqueada | `RAISE EXCEPTION 'Estoque insuficiente'` com `ERRCODE = 'P0001'` |
| `updated_at` sempre atualizado | `trg_produto_update` define `now()` |
| Sem valores negativos | `CHECK` em `preco`, `quantidade`, `quant_min` e `quantidade` da movimentação |
| Sem SKU, nome, CPF ou telefone duplicado | `UNIQUE` nas colunas correspondentes |
| Histórico não pode ser apagado | `ON DELETE CASCADE` apenas de produto para movimentação; funcionário com histórico não é excluído |

## Segurança (RLS)

O Supabase expõe o schema `public` pela API, então o RLS fica **ligado** nas três tabelas:

- `funcionario` e `produto`: leitura e escrita para `authenticated`.
- `movimentacao`: apenas `SELECT` e `INSERT` para `authenticated`. Alterar ou excluir desfaria o
  saldo, então essas operações não são permitidas pela API.

A conexão direta como `postgres`/`service_role` ignora o RLS; é o que o SQL Editor e as migrations
usam.

## Aplicando o schema

1. Crie um projeto no [Supabase](https://supabase.com).
2. Abra **SQL Editor → New query**, cole o conteúdo de `supabase/schema.sql` e execute.
3. Copie `.env.example` para `.env` e preencha:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `VITE_SUPABASE_PROJECT_ID`
4. Opcional: rode `supabase/seed.sql` para carregar dados de demonstração.

## Drizzle

O `drizzle.config.ts` e a pasta `drizzle/migrations` são usados para gerar e versionar migrations a
partir do schema. Em produção, a fonte da verdade continua sendo o `schema.sql` aplicado no Supabase.
