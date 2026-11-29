import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement, type ComponentType, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/funcionarios";

const mocks = vi.hoisted(() => ({
  data: [] as Record<string, unknown>[],
  error: null as unknown,
  from: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  eq: vi.fn(),
  success: vi.fn(),
  failure: vi.fn(),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return { ...actual, useSuspenseQuery: () => ({ data: mocks.data }) };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));

vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.failure } }));

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({
    open,
    onOpenChange,
    children,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
  }) =>
    open ? (
      <div data-testid="dialog">
        <button type="button" aria-label="Fechar diálogo" onClick={() => onOpenChange(false)} />
        {children}
      </div>
    ) : null,
  DialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/common", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/common")>();
  return {
    ...actual,
    ConfirmDelete: ({
      open,
      title,
      pending,
      onConfirm,
      onCancel,
    }: {
      open: boolean;
      title: string;
      pending: boolean;
      onConfirm: () => void;
      onCancel: () => void;
    }) =>
      open ? (
        <div role="dialog" aria-label={title}>
          <button type="button" onClick={onConfirm}>
            Excluir
          </button>
          <button type="button" disabled={pending} onClick={onCancel}>
            Cancelar
          </button>
        </div>
      ) : null,
  };
});

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidate = vi
    .spyOn(queryClient, "invalidateQueries")
    .mockImplementation(() => Promise.resolve());
  const Component = Route.options.component;
  if (!Component) throw new Error("Componente de funcionários não encontrado");

  const view = render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(Component as ComponentType),
    ),
  );
  return { ...view, invalidate };
}

function fillForm(values: Record<string, string>) {
  Object.entries(values).forEach(([name, value]) => {
    const input = document.querySelector(`input[name="${name}"]`);
    if (!(input instanceof HTMLInputElement)) throw new Error(`Campo ${name} não encontrado`);
    fireEvent.change(input, { target: { value } });
  });
  const form = document.querySelector("form");
  if (!(form instanceof HTMLFormElement)) throw new Error("Formulário não encontrado");
  return form;
}

const ana = {
  id_funcionario: 1,
  nome: "Ana",
  cpf: "12345678901",
  telefone: null,
  funcao: "Estoquista",
};
const bruno = {
  id_funcionario: 2,
  nome: "Bruno",
  cpf: "98765432100",
  telefone: "11999999999",
  funcao: "Gerente",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.data = [ana, bruno];
  mocks.error = null;

  const builder = {
    insert: mocks.insert,
    update: mocks.update,
    delete: mocks.del,
    eq: mocks.eq,
    then: (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ error: mocks.error }).then(resolve),
  };
  mocks.insert.mockReturnValue(builder);
  mocks.update.mockReturnValue(builder);
  mocks.del.mockReturnValue(builder);
  mocks.eq.mockReturnValue(builder);
  mocks.from.mockReturnValue(builder);
});

describe("funcionários", () => {
  it("define head e carrega funcionários no loader", async () => {
    const head = Route.options.head?.({} as never);
    expect(head?.meta).toEqual(expect.arrayContaining([{ title: "Funcionários — Estoca" }]));

    const ensureQueryData = vi.fn().mockResolvedValue([]);
    await Route.options.loader?.({ context: { queryClient: { ensureQueryData } } } as never);
    expect(ensureQueryData).toHaveBeenCalledTimes(1);
  });

  it("lista funcionários com CPF mascarado e telefone opcional", () => {
    renderPage();

    expect(screen.getByText(/2 funcionários cadastrados/)).toBeInTheDocument();
    expect(screen.getByText("123.456.789-01")).toBeInTheDocument();
    expect(screen.getByText("987.654.321-00")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(1);
    expect(screen.getByText("11999999999")).toBeInTheDocument();
    expect(screen.getByLabelText("Editar Ana")).toBeInTheDocument();
  });

  it("filtra por nome, função e dígitos do CPF, e limpa a busca", () => {
    renderPage();
    const search = screen.getByLabelText("Buscar funcionários");

    fireEvent.change(search, { target: { value: "bruno" } });
    expect(screen.getByText("Bruno")).toBeInTheDocument();
    expect(screen.queryByText("Ana")).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "estoquista" } });
    expect(screen.getByText("Ana")).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "987654" } });
    expect(screen.getByText("Bruno")).toBeInTheDocument();
    expect(screen.queryByText("Ana")).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "ninguém" } });
    expect(screen.getByText('Nada encontrado para "ninguém"')).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });

  it("mostra estado vazio e contagem no singular", () => {
    mocks.data = [ana];
    const { unmount } = renderPage();
    expect(screen.getByText(/1 funcionário cadastrado/)).toBeInTheDocument();
    unmount();

    mocks.data = [];
    renderPage();
    expect(screen.getByText("Nenhum funcionário cadastrado")).toBeInTheDocument();
  });

  it("cadastra um funcionário com os dados limpos", async () => {
    const { invalidate } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Novo funcionário/ }));

    expect(screen.getByTestId("dialog")).toBeInTheDocument();
    const form = fillForm({
      nome: "  Carla  ",
      cpf: "111.222.333-44",
      telefone: "",
      funcao: " Auxiliar ",
    });
    fireEvent.submit(form);

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Funcionário cadastrado"));
    expect(mocks.insert).toHaveBeenCalledWith({
      nome: "Carla",
      cpf: "11122233344",
      telefone: null,
      funcao: "Auxiliar",
    });
    expect(invalidate).toHaveBeenCalled();
    expect(screen.queryByTestId("dialog")).not.toBeInTheDocument();
  });

  it("rejeita cadastro inválido sem chamar o banco", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Novo funcionário/ }));
    fireEvent.submit(fillForm({ nome: "", cpf: "123", funcao: "Teste" }));

    await waitFor(() => expect(mocks.failure).toHaveBeenCalledWith("Informe o nome"));
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("edita um funcionário existente", async () => {
    renderPage();
    fireEvent.click(screen.getByLabelText("Editar Ana"));

    expect(screen.getByText("Editar funcionário")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Ana")).toBeInTheDocument();
    fireEvent.submit(
      fillForm({
        nome: "Ana Maria",
        cpf: "123.456.789-01",
        telefone: "11988887777",
        funcao: "Líder",
      }),
    );

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Funcionário atualizado"));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ nome: "Ana Maria", funcao: "Líder" }),
    );
    expect(mocks.eq).toHaveBeenCalledWith("id_funcionario", 1);
  });

  it("exclui com confirmação e invalida o cache", async () => {
    const { invalidate } = renderPage();
    fireEvent.click(screen.getByLabelText("Excluir Bruno"));

    const dialog = screen.getByRole("dialog", { name: 'Excluir "Bruno"?' });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Funcionário excluído"));
    expect(mocks.del).toHaveBeenCalled();
    expect(mocks.eq).toHaveBeenCalledWith("id_funcionario", 2);
    expect(invalidate).toHaveBeenCalled();
  });

  it("cancela a exclusão e traduz erros do banco", async () => {
    renderPage();
    fireEvent.click(screen.getByLabelText("Excluir Ana"));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    mocks.error = new Error("violates foreign key constraint fk_mov_func");
    fireEvent.click(screen.getByLabelText("Excluir Ana"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));

    await waitFor(() =>
      expect(mocks.failure).toHaveBeenCalledWith(
        "Este funcionário tem movimentações registradas e não pode ser excluído.",
      ),
    );
  });
});
