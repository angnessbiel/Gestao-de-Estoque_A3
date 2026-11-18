import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader, StatusBadge } from "@/components/PageHeader";
import { EmptyRow } from "@/components/common";
import { brl, productsQuery, stockStatus, stockValue } from "@/lib/inventory";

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
  const { data, isLoading, error } = useQuery(productsQuery);

  return (
    <div>
      <PageHeader title="Produtos" subtitle={`${data?.length ?? 0} produtos cadastrados`} />

      {error && (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          Não foi possível carregar o catálogo. O acesso ao banco exige login, que entra na próxima
          entrega.
        </p>
      )}

      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/60">
            <tr>
              <th className="th-cell">SKU</th>
              <th className="th-cell">Nome</th>
              <th className="th-cell">Categoria</th>
              <th className="th-cell text-right">Saldo</th>
              <th className="th-cell text-right">Mín.</th>
              <th className="th-cell text-right">Valor em estoque</th>
              <th className="th-cell">Situação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted-foreground">
                  Carregando…
                </td>
              </tr>
            )}
            {!isLoading && data?.length === 0 && (
              <EmptyRow
                colSpan={7}
                title="Nenhum produto cadastrado"
                hint="O formulário de cadastro entra na última entrega."
              />
            )}
            {data?.map((p) => (
              <tr key={p.id_produto}>
                <td className="tabular px-3 py-2 text-muted-foreground">{p.sku}</td>
                <td className="px-3 py-2 font-medium">{p.nome}</td>
                <td className="px-3 py-2">{p.categoria || "—"}</td>
                <td className="tabular px-3 py-2 text-right">
                  {p.quantidade} {p.unidade}
                </td>
                <td className="tabular px-3 py-2 text-right text-muted-foreground">
                  {p.quant_min}
                </td>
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
