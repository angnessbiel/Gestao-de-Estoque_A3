import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { EmBreve } from "@/components/EmBreve";

export const Route = createFileRoute("/_authenticated/funcionarios")({
  head: () => ({
    meta: [
      { title: "Funcionários — Estoca" },
      { name: "description", content: "Cadastro de funcionários." },
    ],
  }),
  component: Funcionarios,
});

function Funcionarios() {
  return (
    <div>
      <PageHeader title="Funcionários" subtitle="Equipe responsável pelas movimentações" />
      <EmBreve titulo="Equipe em preparação">
        O cadastro de funcionários entra junto com o login, para identificar quem movimenta o
        estoque.
      </EmBreve>
    </div>
  );
}
