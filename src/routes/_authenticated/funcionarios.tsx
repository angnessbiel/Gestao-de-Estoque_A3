import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { ConfirmDelete, EmptyRow } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  formatCpf,
  friendlyError,
  funcionarioSchema,
  funcionariosQuery,
  type Funcionario,
} from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/funcionarios")({
  head: () => ({
    meta: [
      { title: "Funcionários — Estoca" },
      { name: "description", content: "Cadastro de funcionários." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(funcionariosQuery),
  component: Funcionarios,
});

function Funcionarios() {
  const { data } = useSuspenseQuery(funcionariosQuery);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Funcionario | null | "new">(null);
  const [deleting, setDeleting] = useState<Funcionario | null>(null);

  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    const digits = s.replace(/\D/g, "");
    return data.filter(
      (f) =>
        f.nome.toLowerCase().includes(s) ||
        f.funcao.toLowerCase().includes(s) ||
        (digits !== "" && f.cpf.includes(digits)),
    );
  }, [data, search]);

  const del = useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from("funcionario").delete().eq("id_funcionario", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Funcionário excluído");
      setDeleting(null);
      qc.invalidateQueries();
    },
    onError: (e) => {
      toast.error(friendlyError(e));
      setDeleting(null);
    },
  });

  const novo = (
    <Button onClick={() => setEditing("new")}>
      <Plus /> Novo funcionário
    </Button>
  );

  return (
    <div>
      <PageHeader
        title="Funcionários"
        subtitle={`${data.length} ${data.length === 1 ? "funcionário cadastrado" : "funcionários cadastrados"}`}
        action={novo}
      />
      <div className="relative mb-3 w-full max-w-xs">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          aria-label="Buscar funcionários"
          placeholder="Buscar por nome, CPF ou função"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
      </div>
      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/60">
            <tr>
              <th className="th-cell">Nome</th>
              <th className="th-cell">CPF</th>
              <th className="th-cell">Telefone</th>
              <th className="th-cell">Função</th>
              <th className="th-cell">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.length === 0 && (
              <EmptyRow
                colSpan={5}
                title="Nenhum funcionário cadastrado"
                hint="Toda movimentação de estoque precisa de um responsável. Comece cadastrando a equipe."
                action={novo}
              />
            )}
            {data.length > 0 && filtered.length === 0 && (
              <EmptyRow
                colSpan={5}
                title={`Nada encontrado para "${search}"`}
                action={
                  <Button variant="outline" onClick={() => setSearch("")}>
                    Limpar busca
                  </Button>
                }
              />
            )}
            {filtered.map((f) => (
              <tr key={f.id_funcionario} className="transition-colors hover:bg-muted/50">
                <td className="px-3 py-2 font-medium">{f.nome}</td>
                <td className="tabular px-3 py-2 text-muted-foreground">{formatCpf(f.cpf)}</td>
                <td className="tabular px-3 py-2">
                  {f.telefone || <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-3 py-2">{f.funcao}</td>
                <td className="whitespace-nowrap px-2 py-1 text-right">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Editar ${f.nome}`}
                    title="Editar"
                    onClick={() => setEditing(f)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Excluir ${f.nome}`}
                    title="Excluir"
                    className="hover:text-destructive"
                    onClick={() => setDeleting(f)}
                  >
                    <Trash2 />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FuncionarioDialog funcionario={editing} onClose={() => setEditing(null)} />
      <ConfirmDelete
        open={deleting !== null}
        title={`Excluir "${deleting?.nome ?? ""}"?`}
        description="Funcionários com movimentações registradas não podem ser excluídos, para manter o histórico."
        pending={del.isPending}
        onConfirm={() => deleting && del.mutate(deleting.id_funcionario)}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

function FuncionarioDialog({
  funcionario,
  onClose,
}: {
  funcionario: Funcionario | null | "new";
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const f = funcionario && funcionario !== "new" ? funcionario : null;
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const parsed = funcionarioSchema.safeParse(Object.fromEntries(fd));
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
      const { error } = f
        ? await supabase
            .from("funcionario")
            .update(parsed.data)
            .eq("id_funcionario", f.id_funcionario)
        : await supabase.from("funcionario").insert(parsed.data);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(f ? "Funcionário atualizado" : "Funcionário cadastrado");
      qc.invalidateQueries();
      onClose();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  return (
    <Dialog open={funcionario !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{f ? "Editar funcionário" : "Novo funcionário"}</DialogTitle>
        </DialogHeader>
        <form
          key={f?.id_funcionario ?? "new"}
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(new FormData(e.currentTarget));
          }}
          className="grid grid-cols-2 gap-4"
        >
          <div className="col-span-2">
            <Field label="Nome" name="nome" defaultValue={f?.nome} maxLength={100} required />
          </div>
          <Field
            label="CPF"
            name="cpf"
            defaultValue={f ? formatCpf(f.cpf) : ""}
            placeholder="000.000.000-00"
            inputMode="numeric"
            maxLength={14}
            required
          />
          <Field
            label="Telefone"
            name="telefone"
            defaultValue={f?.telefone ?? ""}
            placeholder="(00) 00000-0000"
            maxLength={15}
          />
          <div className="col-span-2">
            <Field label="Função" name="funcao" defaultValue={f?.funcao} maxLength={50} required />
          </div>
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
