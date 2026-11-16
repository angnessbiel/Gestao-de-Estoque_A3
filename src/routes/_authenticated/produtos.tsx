import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { EmBreve } from "@/components/EmBreve";

export const Route = createFileRoute("/_authenticated/produtos")({
  head: () => ({
    meta: [
      { title: "Produtos — Estoca" },
      { name: "description", content: "Cadastro de produtos." },
    ],
  }),
  component: Produtos,
});

function Produtos() {
  return (
    <div>
      <PageHeader title="Produtos" subtitle="Cadastro e saldo dos produtos" />
      <EmBreve titulo="Catálogo em preparação">
        A lista de produtos, os filtros e o formulário de cadastro chegam na última entrega.
      </EmBreve>
    </div>
  );
}
