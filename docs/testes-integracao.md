# Testes de integração do banco

Os testes unitários e de componente continuam em `src/test/*.test.*` e não exigem banco. O teste de integração em `src/test/integration/database.test.ts` executa o SQL real em um PostgreSQL.

## Pré-requisitos

- PostgreSQL 14 ou superior.
- Usuário do banco com permissão para criar papéis e schemas no banco de teste.
- Um **banco dedicado a testes**. O teste cria um schema temporário `estoca_test_<aleatório>` e o remove ao final; ele não toca no schema `public`.

## Como executar

No PowerShell, na raiz do projeto:

```powershell
$env:ESTOCA_TEST_DATABASE_URL='postgres://postgres:postgres@localhost:55432/estoca_test'
npm run test:integration
```

Se a variável não estiver definida, o script `test:integration` falha com uma mensagem explicativa. O `npm test` normal continua passando: nesse caso, a suíte de integração aparece como ignorada.

## O que o teste faz

1. Cria um schema temporário com nome aleatório.
2. Aplica `supabase/schema.sql` e `supabase/seed.sql` com as referências `public.` reescritas para o schema temporário.
3. Cria o papel `authenticated`, se ele não existir, para que as policies do Supabase possam ser aplicadas.
4. Verifica:
   - saldos resultantes do seed e idempotência do seed;
   - saldo zerado na criação do produto;
   - saldo alterado somente por movimentação;
   - bloqueio de saída maior que o disponível;
   - atualização de `updated_at`;
   - `ON DELETE CASCADE` em `movimentacao`;
   - `ON DELETE SET NULL` em `relatorio` e em `produto.created_by`;
   - restrições `UNIQUE` e `CHECK`;
   - policies de RLS para `authenticated`.
5. Remove o schema temporário ao final.

## Observação

O teste usa o papel `authenticated` do mesmo modo que o Supabase. Em um PostgreSQL comum, o papel é criado pelo próprio teste. As grants necessárias são concedidas somente no schema temporário.
