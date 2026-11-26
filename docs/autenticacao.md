# Autenticação

O acesso usa **Supabase Auth** com e-mail e senha. Não há tabela de usuários no schema: a identidade
fica em `auth.users`, gerenciada pelo Supabase, e o vínculo com o estoque é feito pelo cadastro de
`funcionario` (que representa quem movimenta, não quem acessa o sistema).

## Fluxo

```text
/                  → redireciona para /painel
/painel            → beforeLoad verifica a sessão
                     ├─ sem sessão → redireciona para /auth
                     └─ com sessão → renderiza o layout privado
/auth              → login ou cadastro
                     ├─ login  → signInWithPassword
                     └─ cadastro → signUp + confirmação por e-mail
```

- O grupo `_authenticated` é um layout sem segmento de URL. Ele usa `ssr: false` e roda
  `supabase.auth.getUser()` no `beforeLoad`; sem usuário, lança `redirect({ to: "/auth" })`.
- O `__root.tsx` escuta `onAuthStateChange` e invalida o router e o cache do React Query em login,
  logout e atualização de usuário.
- O logout cancela as consultas em andamento, limpa o cache e navega para `/auth`.

## Regras

| Item | Regra |
| --- | --- |
| Senha | mínimo de 8 caracteres, validado com Zod antes do envio |
| Confirmação | se o projeto exigir confirmação, o usuário só entra depois de clicar no link do e-mail |
| Sessão | persistida pelo `supabase-js`; expira e renova automaticamente |
| Rotas | todas as páginas do sistema ficam em `src/routes/_authenticated/` |
| Banco | o RLS só libera `authenticated`; visitante não lê nem grava |

## Configurando no Supabase

1. **Authentication → Providers → Email**: mantenha e-mail/senha habilitados.
2. **Authentication → URL Configuration**: adicione a URL do app em `Site URL` e
   `http://localhost:3000/**` em `Redirect URLs`.
3. Se quiser testar sem caixa de e-mail, desative **Confirm email** apenas no ambiente de
   desenvolvimento.

## Testando

1. Rode `npm run dev` com o `.env` preenchido.
2. Acesse `/auth` e crie uma conta.
3. Confirme o e-mail (ou desative a confirmação no Supabase).
4. Entre e verifique o painel com os dados do `seed.sql`.
5. Clique em **Sair** e confirme que `/painel` volta para `/auth`.
