import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyRow } from "@/components/common";
import { movementsQuery } from "@/lib/inventory";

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
  const { data, isLoading, error } = useQuery(movementsQuery());

  return (
    <div>
      <PageHeader title="Movimentações" subtitle="Histórico de entradas e saídas" />

      {error && (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          Não foi possível carregar o histórico. O acesso ao banco exige login, que entra na próxima
          entrega.
        </p>
      )}

      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/60">
            <tr>
              <th className="th-cell">Data</th>
              <th className="th-cell">Produto</th>
              <th className="th-cell">Tipo</th>
              <th className="th-cell text-right">Qtd.</th>
              <th className="th-cell">Responsável</th>
              <th className="th-cell">Observação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-muted-foreground">
                  Carregando…
                </td>
              </tr>
            )}
            {!isLoading && data?.length === 0 && (
              <EmptyRow
                colSpan={6}
                title="Nenhuma movimentação registrada"
                hint="O lançamento de entradas e saídas entra na última entrega."
              />
            )}
            {data?.map((m) => (
              <tr key={m.id_movimentacao}>
                <td className="tabular px-3 py-2 text-muted-foreground">
                  {new Date(m.datamov).toLocaleString("pt-BR")}
                </td>
                <td className="px-3 py-2">{m.produto?.nome ?? "—"}</td>
                <td className="px-3 py-2">{m.tipo === "entrada" ? "Entrada" : "Saída"}</td>
                <td
                  className={`tabular px-3 py-2 text-right font-medium ${
                    m.tipo === "entrada" ? "text-success" : "text-destructive"
                  }`}
                >
                  {m.tipo === "entrada" ? "+" : "−"}
                  {m.quantidade}
                </td>
                <td className="px-3 py-2 text-muted-foreground">{m.funcionario?.nome ?? "—"}</td>
                <td className="px-3 py-2 text-muted-foreground">{m.observacao || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
