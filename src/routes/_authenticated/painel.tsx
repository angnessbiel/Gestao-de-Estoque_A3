import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { EmBreve } from "@/components/EmBreve";

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({
    meta: [
      { title: "Painel — Estoca" },
      { name: "description", content: "Visão geral do estoque." },
    ],
  }),
  component: Painel,
});

function Painel() {
  return (
    <div>
      <PageHeader title="Painel" subtitle="Visão geral do estoque" />
      <EmBreve titulo="Indicadores em preparação">
        Os números reais do estoque aparecem quando o banco de dados for conectado.
      </EmBreve>
    </div>
  );
}
