# Arquitetura

O Estoca é uma aplicação **fullstack em um único projeto**: o TanStack Start renderiza as rotas no
servidor e no cliente, e o acesso a dados acontece direto do navegador no Supabase (Postgres + Auth),
protegido por RLS.

## Camadas

```text
┌──────────────────────────────────────────────────────────┐
│ Rotas (src/routes)                                       │
│  __root.tsx        shell do HTML, tema e Toaster         │
│  _authenticated/   layout privado + páginas do sistema   │
└───────────────────────────┬──────────────────────────────┘
                            │ React Query
┌───────────────────────────▼──────────────────────────────┐
│ Regras e acesso a dados (src/lib/inventory.ts)           │
│  queries, schemas Zod, cálculos de saldo e formatação    │
└───────────────────────────┬──────────────────────────────┘
                            │ supabase-js
┌───────────────────────────▼──────────────────────────────┐
│ Supabase (supabase/schema.sql)                           │
│  tabelas, triggers de estoque, índices e políticas RLS   │
└──────────────────────────────────────────────────────────┘
```

## Decisões

- **TanStack Router com rotas por arquivo.** O layout privado fica em `_authenticated/`, um grupo de
  rotas sem segmento de URL. O `routeTree.gen.ts` é gerado pelo plugin e não deve ser editado à mão.
- **React Query para estado de servidor.** As consultas ficam em `queryOptions` reutilizáveis, o que
  permite pré-carregar dados no `loader` da rota e invalidar o cache depois de uma escrita.
- **Zod na borda.** Todo formulário valida os dados antes de enviar ao banco; o banco valida de novo
  com constraints (`CHECK`, `UNIQUE`, `FOREIGN KEY`).
- **Saldo calculado no banco.** A quantidade do produto só muda por trigger de movimentação, o que
  evita divergência entre o histórico e o saldo atual.
- **Sem API própria.** O cliente fala direto com o Supabase; a autorização é feita por RLS. Isso
  reduz código, mas exige que as políticas estejam corretas.
- **Tailwind + shadcn/ui.** Componentes copiados para o repositório, sem dependência de uma lib de
  componentes fechada.

## Fluxo de uma movimentação

1. O formulário valida produto, responsável, tipo e quantidade com Zod.
2. O `insert` em `movimentacao` dispara `fn_movimentacao_aplica`.
3. O trigger bloqueia saída maior que o saldo e atualiza `produto.quantidade`.
4. O React Query invalida o cache e as telas recarregam saldo, painel e relatórios.

## Estrutura de pastas

```text
src/
  components/     UI do projeto (Logo, PageHeader, EmptyRow, ConfirmDelete…)
  components/ui/  primitivas do shadcn/ui
  hooks/          hooks compartilhados
  lib/            regras de negócio, consultas e utilitários
  routes/         rotas
  test/           configuração e testes
supabase/         schema e seed do banco
docs/             documentação
```
