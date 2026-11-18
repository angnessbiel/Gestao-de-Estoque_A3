import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader, StatusBadge } from "@/components/PageHeader";
import { EmptyRow } from "@/components/common";
import { brl, productsQuery, stockStatus, stockValue } from "@/lib/inventory";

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
  const { data, isLoading, error } = useQuery(productsQuery);
  const total = (data ?? []).reduce((s, p) => s + stockValue(p), 0);

  return (
    <div>
      <PageHeader title="Relatórios" subtitle="Inventário atual" />

      {error && (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          Não foi possível carregar o inventário. O acesso ao banco exige login, que entra na
          próxima entrega.
        </p>
      )}

      <p className="mb-3 text-sm">
        Valor total: <span className="tabular font-semibold">{brl(total)}</span>
      </p>

      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/60">
            <tr>
              <th className="th-cell">SKU</th>
              <th className="th-cell">Produto</th>
              <th className="th-cell text-right">Qtd.</th>
              <th className="th-cell text-right">Mín.</th>
              <th className="th-cell text-right">Valor</th>
              <th className="th-cell">Status</th>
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
                title="Nada para relatar ainda"
                hint="Os relatórios completos e a exportação em CSV entram na última entrega."
              />
            )}
            {data?.map((p) => (
              <tr key={p.id_produto}>
                <td className="tabular px-3 py-2 text-muted-foreground">{p.sku}</td>
                <td className="px-3 py-2">{p.nome}</td>
                <td className="tabular px-3 py-2 text-right">{p.quantidade}</td>
                <td className="tabular px-3 py-2 text-right">{p.quant_min}</td>
                <td className="tabular px-3 py-2 text-right">{brl(stockValue(p))}</td>
                <td className="px-3 py-2">
                  <StatusBadge status={stockStatus(p)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
