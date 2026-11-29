# Como contribuir

Obrigado pelo interesse. Este documento resume o fluxo usado no projeto.

## Preparando o ambiente

```bash
npm ci
cp .env.example .env   # preencha com os dados do Supabase
npm run dev
```

O banco é aplicado manualmente no **SQL Editor** do Supabase:

1. `supabase/schema.sql` — tabelas, triggers e políticas.
2. `supabase/seed.sql` — dados de demonstração (opcional).

Detalhes em [docs/banco-de-dados.md](docs/banco-de-dados.md).

## Antes de abrir um pull request

```bash
npm run lint
npm test
npm run build
```

O CI repete esses três comandos em todo push e pull request. PR com check vermelho não é revisado.

## Padrões

- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/pt-br/) em português, no
  imperativo e com até 72 caracteres no assunto.
  Exemplos: `feat: adiciona filtro por categoria`, `fix: corrige saldo após saída`,
  `docs: explica as triggers de estoque`.
- **Corpo do commit:** explique o que entrou, por que e qual limitação fica.
- **Branches:** `feat/nome-curto`, `fix/nome-curto`, `docs/nome-curto`.
- **Código:** TypeScript estrito, sem `any` novo; componentes pequenos; textos de interface em
  português.
- **Banco:** alterações de schema entram em `supabase/schema.sql` **e** em uma migration em
  `drizzle/migrations/`.
- **Regras de negócio:** saldo só muda por movimentação. Não atualize `produto.quantidade`
  diretamente.

## Revisão

1. Abra o PR descrevendo o problema e a solução.
2. Anexe uma captura de tela quando a mudança for visual.
3. Aguarde o CI e pelo menos uma revisão.

## Dúvidas

Abra uma issue com o rótulo `dúvida` ou converse com o grupo.
