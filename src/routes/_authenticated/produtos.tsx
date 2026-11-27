import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, StatusBadge } from "@/components/PageHeader";
import {
  ConfirmDelete,
  EmptyRow,
  Segmented,
  SortTh,
  selectCls,
  type Sort,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  brl,
  friendlyError,
  funcionariosQuery,
  productSchema,
  productsQuery,
  stockStatus,
  stockValue,
  type Product,
} from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/produtos")({
  head: () => ({
    meta: [
      { title: "Produtos — Estoca" },
      { name: "description", content: "Cadastro de produtos." },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(productsQuery),
      context.queryClient.ensureQueryData(funcionariosQuery),
    ]),
  component: Produtos,
});

const unidades = ["un", "cx", "pc", "par", "kg", "g", "l", "ml", "m"];

type Filtro = "todos" | "repor" | "zerado" | "inativos";
type SortKey = "sku" | "nome" | "categoria" | "preco" | "quantidade" | "valor";

const sortValue: Record<SortKey, (p: Product) => string | number> = {
  sku: (p) => p.sku.toLowerCase(),
  nome: (p) => p.nome.toLowerCase(),
  categoria: (p) => (p.categoria ?? "").toLowerCase(),
  preco: (p) => Number(p.preco),
  quantidade: (p) => p.quantidade,
  valor: (p) => stockValue(p),
};

function Produtos() {
  const { data } = useSuspenseQuery(productsQuery);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [sort, setSort] = useState<Sort<SortKey>>({ key: "nome", dir: "asc" });
  const [editing, setEditing] = useState<Product | null | "new">(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const counts = useMemo(
    () => ({
      todos: data.length,
      repor: data.filter((p) => p.status && stockStatus(p) === "baixo").length,
      zerado: data.filter((p) => p.status && stockStatus(p) === "zerado").length,
      inativos: data.filter((p) => !p.status).length,
    }),
    [data],
  );

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    const get = sortValue[sort.key];
    return data
      .filter((p) => {
        if (filtro === "repor") return p.status && stockStatus(p) === "baixo";
        if (filtro === "zerado") return p.status && stockStatus(p) === "zerado";
        if (filtro === "inativos") return !p.status;
        return true;
      })
      .filter(
        (p) =>
          !s ||
          p.nome.toLowerCase().includes(s) ||
          p.sku.toLowerCase().includes(s) ||
          (p.categoria ?? "").toLowerCase().includes(s),
      )
      .sort((a, b) => {
        const va = get(a),
          vb = get(b);
        const r =
          typeof va === "number" && typeof vb === "number"
            ? va - vb
            : String(va).localeCompare(String(vb), "pt-BR");
        return sort.dir === "asc" ? r : -r;
      });
  }, [data, search, filtro, sort]);

  const del = useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from("produto").delete().eq("id_produto", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Produto excluído");
      setDeleting(null);
      qc.invalidateQueries();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const novo = (
    <Button onClick={() => setEditing("new")}>
      <Plus /> Novo produto
    </Button>
  );

  return (
    <div>
      <PageHeader
        title="Produtos"
        subtitle={`${data.length} ${data.length === 1 ? "produto cadastrado" : "produtos cadastrados"}`}
        action={novo}
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Buscar produtos"
            placeholder="Buscar por nome, SKU ou categoria"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Segmented
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: "todos", label: "Todos", count: counts.todos },
            { value: "repor", label: "Abaixo do mínimo", count: counts.repor },
            { value: "zerado", label: "Sem estoque", count: counts.zerado },
            { value: "inativos", label: "Inativos", count: counts.inativos },
          ]}
        />
      </div>
      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/60">
            <tr>
              <SortTh label="SKU" k="sku" sort={sort} onSort={setSort} />
              <SortTh label="Nome" k="nome" sort={sort} onSort={setSort} />
              <SortTh label="Categoria" k="categoria" sort={sort} onSort={setSort} />
              <SortTh label="Custo" k="preco" sort={sort} onSort={setSort} align="right" />
              <SortTh label="Saldo" k="quantidade" sort={sort} onSort={setSort} align="right" />
              <th className="th-cell text-right">Mín.</th>
              <SortTh
                label="Valor em estoque"
                k="valor"
                sort={sort}
                onSort={setSort}
                align="right"
              />
              <th className="th-cell">Situação</th>
              <th className="th-cell">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.length === 0 && (
              <EmptyRow
                colSpan={9}
                title="Nenhum produto cadastrado"
                hint="Cadastre o primeiro produto e informe a quantidade inicial."
                action={novo}
              />
            )}
            {data.length > 0 && filtered.length === 0 && (
              <EmptyRow
                colSpan={9}
                title="Nenhum produto neste filtro"
                hint={search ? `Nada encontrado para "${search}".` : undefined}
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setFiltro("todos");
                    }}
                  >
                    Limpar filtros
                  </Button>
                }
              />
            )}
            {filtered.map((p) => (
              <tr
                key={p.id_produto}
                className={`transition-colors hover:bg-muted/50 ${p.status ? "" : "text-muted-foreground"}`}
              >
                <td className="tabular px-3 py-2 text-muted-foreground">{p.sku}</td>
                <td className="px-3 py-2 font-medium">{p.nome}</td>
                <td className="px-3 py-2">
                  {p.categoria || <span className="text-muted-foreground">—</span>}
                </td>
                <td className="tabular px-3 py-2 text-right">{brl(Number(p.preco))}</td>
                <td className="tabular px-3 py-2 text-right font-medium">
                  {p.quantidade.toLocaleString("pt-BR")}{" "}
                  <span className="font-normal text-muted-foreground">{p.unidade}</span>
                </td>
                <td className="tabular px-3 py-2 text-right text-muted-foreground">
                  {p.quant_min.toLocaleString("pt-BR")}
                </td>
                <td className="tabular px-3 py-2 text-right">{brl(stockValue(p))}</td>
                <td className="px-3 py-2">
                  {p.status ? (
                    <StatusBadge status={stockStatus(p)} />
                  ) : (
                    <span className="text-xs font-medium">Inativo</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-2 py-1 text-right">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Editar ${p.nome}`}
                    title="Editar"
                    onClick={() => setEditing(p)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Excluir ${p.nome}`}
                    title="Excluir"
                    className="hover:text-destructive"
                    onClick={() => setDeleting(p)}
                  >
                    <Trash2 />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length > 0 && filtered.length !== data.length && (
        <p className="mt-2 text-xs text-muted-foreground">
          Mostrando {filtered.length} de {data.length} produtos.
        </p>
      )}
      <ProductDialog product={editing} onClose={() => setEditing(null)} />
      <ConfirmDelete
        open={deleting !== null}
        title={`Excluir "${deleting?.nome ?? ""}"?`}
        description="O produto e todo o histórico de movimentações dele serão apagados. Essa ação não pode ser desfeita. Se só não for mais usado, prefira desmarcar “Produto ativo”."
        pending={del.isPending}
        onConfirm={() => deleting && del.mutate(deleting.id_produto)}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

function ProductDialog({
  product,
  onClose,
}: {
  product: Product | null | "new";
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { data: funcionarios } = useSuspenseQuery(funcionariosQuery);
  const p = product && product !== "new" ? product : null;
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const parsed = productSchema.safeParse({
        ...Object.fromEntries(fd),
        status: fd.get("status") === "on",
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
      const qtd = Number(fd.get("quantidade_add") || 0);
      if (!Number.isInteger(qtd) || qtd < 0) throw new Error("Quantidade inválida");
      const idFuncionario = Number(fd.get("id_funcionario")) || null;
      if (qtd > 0 && !idFuncionario)
        throw new Error("Selecione o funcionário responsável pela entrada");

      let idProduto: number;
      if (p) {
        const { error } = await supabase
          .from("produto")
          .update(parsed.data)
          .eq("id_produto", p.id_produto);
        if (error) throw error;
        idProduto = p.id_produto;
      } else {
        const { data, error } = await supabase
          .from("produto")
          .insert({ ...parsed.data, created_by: idFuncionario })
          .select("id_produto")
          .single();
        if (error) throw error;
        idProduto = data.id_produto;
      }

      // A quantidade só muda por movimentação: registra a entrada no histórico
      if (qtd > 0 && idFuncionario) {
        const { error } = await supabase.from("movimentacao").insert({
          id_produto: idProduto,
          id_funcionario: idFuncionario,
          tipo: "entrada",
          quantidade: qtd,
          observacao: p ? "Entrada pelo cadastro de produtos" : "Estoque inicial",
        });
        if (error) throw new Error(`Produto salvo, mas a entrada falhou: ${friendlyError(error)}`);
      }
    },
    onSuccess: () => {
      toast.success(p ? "Produto atualizado" : "Produto cadastrado");
      qc.invalidateQueries();
      onClose();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <Dialog open={product !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{p ? "Editar produto" : "Novo produto"}</DialogTitle>
        </DialogHeader>
        <form
          key={p?.id_produto ?? "new"}
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(new FormData(e.currentTarget));
          }}
          className="grid grid-cols-2 gap-4"
        >
          <Field label="SKU" name="sku" defaultValue={p?.sku} required />
          <div className="space-y-1.5">
            <Label htmlFor="unidade">Unidade de medida</Label>
            <select
              id="unidade"
              name="unidade"
              className={selectCls}
              defaultValue={p?.unidade ?? "un"}
              required
            >
              {p && !unidades.includes(p.unidade) && <option value={p.unidade}>{p.unidade}</option>}
              {unidades.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <Field label="Nome" name="nome" defaultValue={p?.nome} required />
          </div>
          <div className="col-span-2">
            <Field label="Categoria" name="categoria" defaultValue={p?.categoria ?? ""} />
          </div>
          <Field
            label="Preço de custo (R$)"
            name="preco"
            type="number"
            step="0.01"
            min="0"
            defaultValue={p?.preco ?? 0}
            required
          />
          <Field
            label="Estoque mínimo"
            name="quant_min"
            type="number"
            min="0"
            defaultValue={p?.quant_min ?? 0}
            required
          />
          <Field
            label={
              p
                ? `Adicionar ao estoque (atual: ${p.quantidade} ${p.unidade})`
                : "Quantidade inicial"
            }
            name="quantidade_add"
            type="number"
            min="0"
            step="1"
            defaultValue={0}
          />
          <div className="space-y-1.5">
            <Label htmlFor="id_funcionario">Funcionário responsável</Label>
            <select id="id_funcionario" name="id_funcionario" className={selectCls} defaultValue="">
              <option value="">Não informado</option>
              {funcionarios.map((f) => (
                <option key={f.id_funcionario} value={f.id_funcionario}>
                  {f.nome}
                </option>
              ))}
            </select>
          </div>
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="status"
              defaultChecked={p?.status ?? true}
              className="size-4"
            />
            Produto ativo
          </label>
          <p className="col-span-2 text-xs text-muted-foreground">
            A quantidade informada entra como uma movimentação de entrada (fica no histórico).
            Saídas são feitas em Movimentações.
          </p>
          <div className="col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button disabled={save.isPending}>{save.isPending ? "Salvando..." : "Salvar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, ...props }: { label: string } & React.ComponentProps<"input">) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={props.name}>{label}</Label>
      <Input id={props.name} {...props} />
    </div>
  );
}
