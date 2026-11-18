import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/PageHeader";
import { EmptyRow } from "@/components/common";
import { formatCpf, funcionariosQuery } from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/funcionarios")({
  head: () => ({
    meta: [
      { title: "Funcionários — Estoca" },
      { name: "description", content: "Cadastro de funcionários." },
    ],
  }),
  component: Funcionarios,
});

function Funcionarios() {
  const { data, isLoading, error } = useQuery(funcionariosQuery);

  return (
    <div>
      <PageHeader title="Funcionários" subtitle="Equipe responsável pelas movimentações" />

      {error && (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
          Não foi possível carregar a equipe. O acesso ao banco exige login, que entra na próxima
          entrega.
        </p>
      )}

      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/60">
            <tr>
              <th className="th-cell">Nome</th>
              <th className="th-cell">CPF</th>
              <th className="th-cell">Telefone</th>
              <th className="th-cell">Função</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-muted-foreground">
                  Carregando…
                </td>
              </tr>
            )}
            {!isLoading && data?.length === 0 && (
              <EmptyRow
                colSpan={4}
                title="Nenhum funcionário cadastrado"
                hint="O cadastro de funcionários entra junto com o login, na próxima entrega."
              />
            )}
            {data?.map((f) => (
              <tr key={f.id_funcionario}>
                <td className="px-3 py-2 font-medium">{f.nome}</td>
                <td className="tabular px-3 py-2 text-muted-foreground">{formatCpf(f.cpf)}</td>
                <td className="tabular px-3 py-2">{f.telefone || "—"}</td>
                <td className="px-3 py-2">{f.funcao}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
