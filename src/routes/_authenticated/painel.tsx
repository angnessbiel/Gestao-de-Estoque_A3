import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { brl, movementsQuery, productsQuery, stockStatus, stockValue } from "@/lib/inventory";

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
  const produtos = useQuery(productsQuery);
  const movimentos = useQuery(movementsQuery());
  const falha = produtos.error ?? movimentos.error;

  const data = produtos.data ?? [];
  const ativos = data.filter((p) => p.status);
  const total = data.reduce((s, p) => s + stockValue(p), 0);
  const unidades = data.reduce((s, p) => s + p.quantidade, 0);
  const reposicao = ativos.filter((p) => stockStatus(p) !== "ok");

  const stats = [
    { label: "Produtos ativos", value: ativos.length.toLocaleString("pt-BR") },
    { label: "Itens em estoque", value: unidades.toLocaleString("pt-BR") },
    { label: "Valor em estoque (custo)", value: brl(total) },
    {
      label: "Precisam de reposição",
      value: reposicao.length.toLocaleString("pt-BR"),
      alert: reposicao.length > 0,
    },
  ];

  return (
    <div>
      <PageHeader title="Painel" subtitle="Visão geral do estoque" />

      {falha && (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          Não foi possível carregar os dados agora. O acesso ao banco exige login, que entra na
          próxima entrega.
        </p>
      )}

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

      <p className="mt-4 text-sm text-muted-foreground">
        {produtos.isLoading
          ? "Consultando o banco de dados…"
          : "Os detalhes de reposição e as últimas movimentações chegam com o login."}
      </p>
    </div>
  );
}
