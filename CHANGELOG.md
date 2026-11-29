# Changelog

Todas as mudanças relevantes deste projeto são documentadas neste arquivo.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa
[Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.0.0] — 2026-11-13

### Adicionado

- Catálogo de produtos com cadastro, edição, filtros, ordenação, status e exclusão.
- Lançamento de entradas e saídas com responsável, observação e saldo projetado.
- Bloqueio de saída maior que o estoque, tanto na interface quanto no banco.
- Relatórios de inventário, alertas de reposição e movimentações por período.
- Exportação de estoque e movimentações em CSV compatível com Excel.
- Guia de contribuição e documentação final da versão.

### Alterado

- Versão do projeto atualizada para 1.0.0.

### Limitações conhecidas

- Nenhuma limitação funcional conhecida.

## [0.3.0] — 2026-11-13

### Adicionado

- Login, cadastro e logout com Supabase Auth.
- Proteção das rotas privadas e redirecionamento para a tela de acesso.
- Painel com indicadores reais, produtos para repor e últimas movimentações.
- Cadastro de funcionários com busca, edição e exclusão protegida por histórico.
- Testes de rotas privadas e das validações de funcionário e movimentação.
- Documentação do fluxo de autenticação.

### Limitações conhecidas

- Produtos, movimentações e relatórios continuam apenas em modo de visualização.
- O cadastro de produto e o lançamento de entradas e saídas entram na entrega 4.

## [0.2.0] — 2026-11-13

### Adicionado

- Schema do Postgres com tabelas, índices, triggers de estoque e políticas de RLS.
- Cliente Supabase tipado, middlewares de sessão e tipos gerados do banco.
- Camada de dados com React Query, validação Zod, cálculo de status e exportação CSV.
- Telas lendo do banco com estados de carregamento, lista vazia e erro de acesso.
- Seed de demonstração com funcionários, produtos e movimentações.

### Limitações conhecidas

- Sem login, o RLS bloqueia as consultas: as telas mostram um aviso em vez dos dados.
- Os formulários de cadastro e de movimentação ainda não existem.

## [0.1.0] — 2026-11-13

### Adicionado

- Estrutura do projeto com TanStack Start, React 19, TypeScript, Tailwind CSS 4 e shadcn/ui.
- Tema, fontes, favicons e páginas de erro e de rota não encontrada.
- Kit de interface reutilizável (botões, campos, diálogos, tabelas, avisos e esqueleto de carga).
- Layout com menu lateral e as cinco rotas do sistema: painel, produtos, movimentações,
  funcionários e relatórios.
- Testes de roteamento com Vitest e pipeline de integração contínua.

### Limitações conhecidas

- As páginas exibem apenas conteúdo estático; não há conexão com banco de dados.
- Não há autenticação.
- O cadastro de produtos, as movimentações e os relatórios ainda não estão implementados.
