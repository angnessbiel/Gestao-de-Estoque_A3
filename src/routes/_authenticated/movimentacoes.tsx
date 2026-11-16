import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { EmBreve } from "@/components/EmBreve";

export const Route = createFileRoute("/_authenticated/movimentacoes")({
  head: () => ({
    meta: [
      { title: "Movimentações — Estoca" },
      { name: "description", content: "Entradas e saídas de estoque." },
    ],
  }),
  component: Movimentacoes,
});

function Movimentacoes() {
  return (
    <div>
      <PageHeader title="Movimentações" subtitle="Entradas e saídas de estoque" />
      <EmBreve titulo="Lançamentos em preparação">
        O registro de entradas e saídas, com responsável e validação de saldo, chega na última
        entrega.
      </EmBreve>
    </div>
  );
}
