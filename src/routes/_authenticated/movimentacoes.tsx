import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowDownToLine, ArrowUpFromLine, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyRow, Segmented, selectCls } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  friendlyError,
  funcionariosQuery,
  movementSchema,
  movementsQuery,
  productsQuery,
} from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/movimentacoes")({
  head: () => ({
    meta: [
      { title: "Movimentações — Estoca" },
      { name: "description", content: "Entradas e saídas de estoque." },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(productsQuery),
      context.queryClient.ensureQueryData(funcionariosQuery),
      context.queryClient.ensureQueryData(movementsQuery()),
    ]),
  component: Movimentacoes,
});

type Tipo = "entrada" | "saida";

function Movimentacoes() {
  const { data: products } = useSuspenseQuery(productsQuery);
  const { data: funcionarios } = useSuspenseQuery(funcionariosQuery);
  const { data: moves } = useSuspenseQuery(movementsQuery());
  const qc = useQueryClient();
  const [tipo, setTipo] = useState<Tipo>("entrada");
  const [idProduto, setIdProduto] = useState("");
  const [qtd, setQtd] = useState("");
  const [filtro, setFiltro] = useState<"todas" | Tipo>("todas");
  const [search, setSearch] = useState("");
  const ativos = products.filter((p) => p.status);
  const selecionado = ativos.find((p) => String(p.id_produto) === idProduto);
  const qtdNum = Number(qtd) || 0;
  const excede = tipo === "saida" && !!selecionado && qtdNum > selecionado.quantidade;
  const saldoDepois = selecionado
    ? selecionado.quantidade + (tipo === "entrada" ? qtdNum : -qtdNum)
    : null;

  const lista = useMemo(() => {
    const s = search.trim().toLowerCase();
    return moves.filter(
      (m) =>
        (filtro === "todas" || m.tipo === filtro) &&
        (!s ||
          (m.produto?.nome ?? "").toLowerCase().includes(s) ||
          (m.funcionario?.nome ?? "").toLowerCase().includes(s) ||
          (m.fornecedor ?? "").toLowerCase().includes(s) ||
          (m.destinatario ?? "").toLowerCase().includes(s) ||
          (m.observacao ?? "").toLowerCase().includes(s)),
    );
  }, [moves, filtro, search]);

  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const parsed = movementSchema.safeParse({ ...Object.fromEntries(new FormData(form)), tipo });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
      const { error } = await supabase.from("movimentacao").insert(parsed.data);
      if (error) throw error;
      // mantém produto e funcionário para lançamentos em sequência; limpa os campos livres
      setQtd("");
      for (const name of ["fornecedor", "destinatario", "observacao"]) {
        const el = form.elements.namedItem(name);
        if (el instanceof HTMLInputElement) el.value = "";
      }
    },
    onSuccess: () => {
      toast.success(tipo === "entrada" ? "Entrada registrada" : "Saída registrada");
      qc.invalidateQueries();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <div>
      <PageHeader title="Movimentações" subtitle="Entradas e saídas de estoque, com responsável" />
      {funcionarios.length === 0 && (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          Para registrar movimentações é preciso ter ao menos um funcionário.{" "}
          <Link
            to="/funcionarios"
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            Cadastrar funcionário
          </Link>
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!excede) save.mutate(e.currentTarget);
        }}
        className="mb-6 rounded-md border border-border bg-card"
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2.5">
          <h2 className="text-sm font-semibold">Novo lançamento</h2>
          <div
            role="radiogroup"
            aria-label="Tipo de movimentação"
            className="ml-auto inline-flex rounded-md border border-border p-0.5"
          >
            {(["entrada", "saida"] as const).map((t) => {
              const Icon = t === "entrada" ? ArrowDownToLine : ArrowUpFromLine;
              const on = tipo === t;
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  key={t}
                  onClick={() => setTipo(t)}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${on ? (t === "entrada" ? "bg-success text-white" : "bg-destructive text-white") : "text-muted-foreground hover:text-foreground"}`}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {t === "entrada" ? "Entrada" : "Saída"}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid gap-4 p-4 md:grid-cols-[2fr_1.5fr_1fr_1.5fr_2fr_auto] md:items-start">
          <div className="space-y-1.5">
            <Label htmlFor="id_produto">Produto</Label>
            <select
              id="id_produto"
              name="id_produto"
              className={selectCls}
              required
              value={idProduto}
              onChange={(e) => setIdProduto(e.target.value)}
            >
              <option value="" disabled>
                Selecione...
              </option>
              {ativos.map((p) => (
                <option key={p.id_produto} value={p.id_produto}>
                  {p.nome} — {p.sku}
                </option>
              ))}
            </select>
            {selecionado && (
              <p className="tabular text-xs text-muted-foreground">
                Saldo atual:{" "}
                <span className="font-medium text-foreground">
                  {selecionado.quantidade} {selecionado.unidade}
                </span>
                {qtdNum > 0 && saldoDepois !== null && !excede && (
                  <>
                    {" "}
                    → depois:{" "}
                    <span className="font-medium text-foreground">
                      {saldoDepois} {selecionado.unidade}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="id_funcionario">Responsável</Label>
            <select
              id="id_funcionario"
              name="id_funcionario"
              className={selectCls}
              required
              defaultValue=""
            >
              <option value="" disabled>
                Selecione...
              </option>
              {funcionarios.map((f) => (
                <option key={f.id_funcionario} value={f.id_funcionario}>
                  {f.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quantidade">Quantidade</Label>
            <Input
              id="quantidade"
              name="quantidade"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              required
              value={qtd}
              onChange={(e) => setQtd(e.target.value)}
              max={tipo === "saida" && selecionado ? selecionado.quantidade : undefined}
              aria-invalid={excede || undefined}
              aria-describedby={excede ? "qtd-erro" : undefined}
            />
            {excede && (
              <p id="qtd-erro" className="text-xs text-destructive">
                Maior que o saldo ({selecionado?.quantidade}).
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="origem">
              {tipo === "entrada" ? "Fornecedor" : "Destinatário"}{" "}
              <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              key={tipo}
              id="origem"
              name={tipo === "entrada" ? "fornecedor" : "destinatario"}
              maxLength={150}
              placeholder={tipo === "entrada" ? "Quem entregou" : "Quem recebeu"}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="observacao">
              Observação <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id="observacao"
              name="observacao"
              maxLength={300}
              placeholder="NF, cliente, motivo..."
            />
          </div>
          <Button
            className="md:mt-[1.375rem]"
            disabled={save.isPending || excede || funcionarios.length === 0}
          >
            {save.isPending
              ? "Registrando..."
              : tipo === "entrada"
                ? "Registrar entrada"
                : "Registrar saída"}
          </Button>
        </div>
      </form>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Buscar movimentações"
            placeholder="Buscar produto, responsável ou observação"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Segmented
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: "todas", label: "Todas", count: moves.length },
            {
              value: "entrada",
              label: "Entradas",
              count: moves.filter((m) => m.tipo === "entrada").length,
            },
            {
              value: "saida",
              label: "Saídas",
              count: moves.filter((m) => m.tipo === "saida").length,
            },
          ]}
        />
      </div>
      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/60">
            <tr>
              <th className="th-cell">Data</th>
              <th className="th-cell">Produto</th>
              <th className="th-cell">Tipo</th>
              <th className="th-cell text-right">Qtd.</th>
              <th className="th-cell">Responsável</th>
              <th className="th-cell">Fornecedor/Destinatário</th>
              <th className="th-cell">Observação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {moves.length === 0 && (
              <EmptyRow
                colSpan={7}
                title="Nenhuma movimentação ainda"
                hint="Os lançamentos feitos acima aparecem aqui, do mais recente para o mais antigo."
              />
            )}
            {moves.length > 0 && lista.length === 0 && (
              <EmptyRow colSpan={7} title="Nada encontrado com esses filtros" />
            )}
            {lista.map((m) => (
              <tr key={m.id_movimentacao} className="transition-colors hover:bg-muted/50">
                <td className="tabular whitespace-nowrap px-3 py-2 text-muted-foreground">
                  {new Date(m.datamov).toLocaleString("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </td>
                <td className="px-3 py-2">{m.produto?.nome}</td>
                <td className="px-3 py-2">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${m.tipo === "entrada" ? "text-success" : "text-destructive"}`}
                  >
                    {m.tipo === "entrada" ? (
                      <ArrowDownToLine className="size-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowUpFromLine className="size-3.5" aria-hidden="true" />
                    )}
                    {m.tipo === "entrada" ? "Entrada" : "Saída"}
                  </span>
                </td>
                <td
                  className={`tabular px-3 py-2 text-right font-medium ${m.tipo === "entrada" ? "text-success" : "text-destructive"}`}
                >
                  {m.tipo === "entrada" ? "+" : "−"}
                  {m.quantidade.toLocaleString("pt-BR")}
                </td>
                <td className="px-3 py-2">{m.funcionario?.nome}</td>
                <td className="max-w-[12rem] truncate px-3 py-2 text-muted-foreground">
                  {m.fornecedor || m.destinatario || "—"}
                </td>
                <td
                  className="max-w-[18rem] truncate px-3 py-2 text-muted-foreground"
                  title={m.observacao ?? undefined}
                >
                  {m.observacao}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
