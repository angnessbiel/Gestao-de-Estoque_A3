import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader, StatusBadge } from "@/components/PageHeader";
import { brl, movementsQuery, productsQuery, stockStatus, stockValue } from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({
    meta: [
      { title: "Painel — Estoca" },
      { name: "description", content: "Visão geral do estoque." },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(productsQuery),
      context.queryClient.ensureQueryData(movementsQuery()),
    ]),
  component: Painel,
});

function Painel() {
  const { data: products } = useSuspenseQuery(productsQuery);
  const { data: moves } = useSuspenseQuery(movementsQuery());
  const ativos = products.filter((p) => p.status);
  const total = products.reduce((s, p) => s + stockValue(p), 0);
  const units = products.reduce((s, p) => s + p.quantidade, 0);
  const low = ativos.filter((p) => stockStatus(p) !== "ok");
  const hoje = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const stats = [
    { label: "Produtos ativos", value: ativos.length.toLocaleString("pt-BR") },
    { label: "Itens em estoque", value: units.toLocaleString("pt-BR") },
    { label: "Valor em estoque (custo)", value: brl(total) },
    {
      label: "Precisam de reposição",
      value: low.length.toLocaleString("pt-BR"),
      alert: low.length > 0,
    },
  ];

  return (
    <div>
      <PageHeader title="Painel" subtitle={hoje.charAt(0).toUpperCase() + hoje.slice(1)} />
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-card px-4 py-3">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd
              className={`tabular mt-1 text-xl font-semibold ${s.alert ? "text-destructive" : ""}`}
            >
              {s.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-md border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <h2 className="text-sm font-semibold">Reposição</h2>
            <Link to="/relatorios" className="text-xs text-primary hover:underline">
              Relatório completo
            </Link>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="th-cell">Produto</th>
                <th className="th-cell text-right">Saldo / mín.</th>
                <th className="th-cell">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {low.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">
                    Todos os produtos estão acima do mínimo.
                  </td>
                </tr>
              )}
              {low.slice(0, 8).map((p) => (
                <tr key={p.id_produto}>
                  <td className="px-3 py-2">{p.nome}</td>
                  <td className="tabular px-3 py-2 text-right">
                    {p.quantidade} / {p.quant_min} {p.unidade}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={stockStatus(p)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rounded-md border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <h2 className="text-sm font-semibold">Últimas movimentações</h2>
            <Link to="/movimentacoes" className="text-xs text-primary hover:underline">
              Ver todas
            </Link>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="th-cell">Data</th>
                <th className="th-cell">Produto</th>
                <th className="th-cell">Responsável</th>
                <th className="th-cell text-right">Qtd.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {moves.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                    Nenhuma movimentação registrada.
                  </td>
                </tr>
              )}
              {moves.slice(0, 8).map((m) => (
                <tr key={m.id_movimentacao}>
                  <td className="tabular whitespace-nowrap px-3 py-2 text-muted-foreground">
                    {new Date(m.datamov).toLocaleDateString("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                    })}
                  </td>
                  <td className="px-3 py-2">{m.produto?.nome}</td>
                  <td className="px-3 py-2 text-muted-foreground">{m.funcionario?.nome}</td>
                  <td
                    className={`tabular px-3 py-2 text-right font-medium ${m.tipo === "entrada" ? "text-success" : "text-destructive"}`}
                  >
                    {m.tipo === "entrada" ? "+" : "−"}
                    {m.quantidade}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
