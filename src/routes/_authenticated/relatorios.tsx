import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download } from "lucide-react";
import { PageHeader, StatusBadge } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  brl,
  downloadCsv,
  movementsQuery,
  productsQuery,
  stockStatus,
  stockValue,
  type Product,
} from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — Estoca" },
      { name: "description", content: "Relatórios de inventário." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery),
  component: Relatorios,
});

const th = "th-cell";
const today = () => new Date().toISOString().slice(0, 10);

function Relatorios() {
  const { data: products } = useSuspenseQuery(productsQuery);
  const low = products.filter((p) => p.status && stockStatus(p) !== "ok");
  const total = products.reduce((s, p) => s + stockValue(p), 0);
  const [from, setFrom] = useState(() =>
    new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10),
  );
  const [to, setTo] = useState(today);
  const moves = useQuery(movementsQuery(from, to));
  const entradas = (moves.data ?? [])
    .filter((m) => m.tipo === "entrada")
    .reduce((s, m) => s + m.quantidade, 0);
  const saidas = (moves.data ?? [])
    .filter((m) => m.tipo === "saida")
    .reduce((s, m) => s + m.quantidade, 0);

  const exportStock = (list: typeof products, name: string) =>
    downloadCsv(`${name}-${today()}.csv`, [
      [
        "SKU",
        "Produto",
        "Categoria",
        "Unidade",
        "Quantidade",
        "Mínimo",
        "Custo",
        "Valor total",
        "Status",
        "Ativo",
      ],
      ...list.map((p) => [
        p.sku,
        p.nome,
        p.categoria ?? "",
        p.unidade,
        p.quantidade,
        p.quant_min,
        Number(p.preco).toFixed(2),
        stockValue(p).toFixed(2),
        stockStatus(p),
        p.status ? "sim" : "não",
      ]),
    ]);

  return (
    <div>
      <PageHeader title="Relatórios" subtitle="Inventário, alertas e movimentações" />
      <Tabs defaultValue="atual">
        <TabsList>
          <TabsTrigger value="atual">Estoque atual</TabsTrigger>
          <TabsTrigger value="baixo">Estoque baixo ({low.length})</TabsTrigger>
          <TabsTrigger value="periodo">Por período</TabsTrigger>
        </TabsList>

        <TabsContent value="atual" className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm">
              Valor total: <span className="tabular font-semibold">{brl(total)}</span>
            </p>
            <Button variant="outline" onClick={() => exportStock(products, "estoque-atual")}>
              <Download /> Exportar CSV
            </Button>
          </div>
          <StockTable list={products} />
        </TabsContent>

        <TabsContent value="baixo" className="mt-6">
          <div className="mb-4 flex justify-end">
            <Button variant="outline" onClick={() => exportStock(low, "estoque-baixo")}>
              <Download /> Exportar CSV
            </Button>
          </div>
          <StockTable list={low} />
        </TabsContent>

        <TabsContent value="periodo" className="mt-6">
          <div className="mb-4 flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="from">De</Label>
              <Input
                id="from"
                type="date"
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="to">Até</Label>
              <Input
                id="to"
                type="date"
                value={to}
                min={from}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <p className="text-sm">
              Entradas: <span className="tabular font-semibold text-success">+{entradas}</span> ·
              Saídas: <span className="tabular font-semibold text-destructive">−{saidas}</span>
            </p>
            <Button
              variant="outline"
              className="ml-auto"
              disabled={!moves.data}
              onClick={() =>
                downloadCsv(`movimentacoes-${from}-a-${to}.csv`, [
                  ["Data", "SKU", "Produto", "Tipo", "Quantidade", "Funcionário", "Observação"],
                  ...(moves.data ?? []).map((m) => [
                    new Date(m.datamov).toLocaleString("pt-BR"),
                    m.produto?.sku ?? "",
                    m.produto?.nome ?? "",
                    m.tipo,
                    m.quantidade,
                    m.funcionario?.nome ?? "",
                    m.observacao ?? "",
                  ]),
                ])
              }
            >
              <Download /> Exportar CSV
            </Button>
          </div>
          <div className="overflow-x-auto rounded-md border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/60">
                <tr>
                  <th className={th}>Data</th>
                  <th className={th}>Produto</th>
                  <th className={th}>Tipo</th>
                  <th className={`${th} text-right`}>Qtd.</th>
                  <th className={th}>Funcionário</th>
                  <th className={th}>Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {moves.isLoading && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      Carregando...
                    </td>
                  </tr>
                )}
                {moves.data?.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground">
                      Sem movimentações no período.
                    </td>
                  </tr>
                )}
                {moves.data?.map((m) => (
                  <tr key={m.id_movimentacao}>
                    <td className="tabular px-3 py-2 text-muted-foreground">
                      {new Date(m.datamov).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-3 py-2">{m.produto?.nome}</td>
                    <td className="px-3 py-2">{m.tipo === "entrada" ? "Entrada" : "Saída"}</td>
                    <td className="tabular px-3 py-2 text-right">{m.quantidade}</td>
                    <td className="px-3 py-2">{m.funcionario?.nome}</td>
                    <td className="px-3 py-2 text-muted-foreground">{m.observacao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StockTable({ list }: { list: Product[] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/60">
          <tr>
            <th className={th}>SKU</th>
            <th className={th}>Produto</th>
            <th className={`${th} text-right`}>Qtd.</th>
            <th className={`${th} text-right`}>Mín.</th>
            <th className={`${th} text-right`}>Valor</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {list.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-muted-foreground">
                Nada a exibir.
              </td>
            </tr>
          )}
          {list.map((p) => (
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
  );
}
