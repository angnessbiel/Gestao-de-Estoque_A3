import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { EmBreve } from "@/components/EmBreve";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — Estoca" },
      { name: "description", content: "Relatórios de inventário." },
    ],
  }),
  component: Relatorios,
});

function Relatorios() {
  return (
    <div>
      <PageHeader title="Relatórios" subtitle="Inventário, alertas e movimentações" />
      <EmBreve titulo="Relatórios em preparação">
        O inventário, os alertas de reposição e a exportação em CSV chegam na última entrega.
      </EmBreve>
    </div>
  );
}
