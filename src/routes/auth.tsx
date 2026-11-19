import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { LogoFull } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Estoca" },
      { name: "description", content: "Acesso ao controle de estoque." },
    ],
  }),
  component: AuthPage,
});

const schema = z.object({
  email: z.string().trim().email("E-mail inválido").max(255),
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(72),
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = schema.safeParse({ email: fd.get("email"), password: fd.get("password") });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Dados inválidos");
      return;
    }
    setLoading(true);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      setLoading(false);
      if (error) {
        toast.error(
          error.code === "email_not_confirmed"
            ? "Confirme seu e-mail antes de entrar."
            : "E-mail ou senha incorretos.",
        );
        return;
      }
      navigate({ to: "/painel" });
    } else {
      const { data, error } = await supabase.auth.signUp({
        ...parsed.data,
        options: { emailRedirectTo: window.location.origin + "/painel" },
      });
      setLoading(false);
      if (error) {
        toast.error(
          error.code === "weak_password" || /weak/i.test(error.message)
            ? "Senha muito fraca ou comum. Escolha outra."
            : error.code === "user_already_exists"
              ? "Este e-mail já está cadastrado."
              : error.message,
        );
        return;
      }
      if (data.session) {
        toast.success("Conta criada.");
        navigate({ to: "/painel" });
        return;
      }
      toast.success("Conta criada. Confirme pelo link enviado ao seu e-mail.");
      setMode("in");
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[22rem]">
        <LogoFull className="mb-6" />
        <h1 className="text-lg font-semibold">
          {mode === "in" ? "Acesso ao sistema" : "Novo usuário"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "in"
            ? "Entre com o e-mail e a senha cadastrados."
            : "Informe um e-mail e crie uma senha de pelo menos 8 caracteres."}
        </p>
        <form
          onSubmit={submit}
          className="mt-6 space-y-4 rounded-md border border-border bg-card p-5"
        >
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={mode === "in" ? "current-password" : "new-password"}
              required
            />
          </div>
          <Button className="w-full" disabled={loading}>
            {loading ? "Aguarde..." : mode === "in" ? "Entrar" : "Cadastrar"}
          </Button>
        </form>
        <p className="mt-4 text-sm text-muted-foreground">
          {mode === "in" ? "Primeiro acesso? " : "Já tem cadastro? "}
          <button
            type="button"
            onClick={() => setMode(mode === "in" ? "up" : "in")}
            className="font-medium text-primary hover:underline"
          >
            {mode === "in" ? "Cadastre-se" : "Entrar"}
          </button>
        </p>
      </div>
    </div>
  );
}
