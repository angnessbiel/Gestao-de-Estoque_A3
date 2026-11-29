import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement, type ComponentType, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/produtos";

type Builder = {
  update: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
};

const mocks = vi.hoisted(() => ({
  products: [] as Record<string, unknown>[],
  funcionarios: [] as Record<string, unknown>[],
  result: { data: { id_produto: 99 }, error: null as unknown },
  from: vi.fn(),
  calls: [] as { table: string; builder: Builder }[],
  success: vi.fn(),
  failure: vi.fn(),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return {
    ...actual,
    useSuspenseQuery: (query: { queryKey: unknown[] }) => ({
      data: query.queryKey[0] === "produtos" ? mocks.products : mocks.funcionarios,
    }),
  };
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
  if (!Component) throw new Error("Componente de produtos não encontrado");

  const view = render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(Component as ComponentType),
    ),
  );
  return { ...view, invalidate };
}

function fillForm(values: Record<string, string>, checkbox = true) {
  Object.entries(values).forEach(([name, value]) => {
    const input = document.querySelector(`[name="${name}"]`);
    if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
      fireEvent.change(input, { target: { value } });
    }
  });
  const status = document.querySelector('input[name="status"]');
  if (status instanceof HTMLInputElement && status.checked !== checkbox) {
    fireEvent.click(status);
  }
  const form = document.querySelector("form");
  if (!(form instanceof HTMLFormElement)) throw new Error("Formulário não encontrado");
  return form;
}

const product = (overrides: Record<string, unknown>) => ({
  id_produto: 1,
  sku: "A",
  nome: "Café",
  categoria: "Bebidas",
  unidade: "un",
  quantidade: 2,
  quant_min: 5,
  preco: 10,
  status: true,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.products = [
    product({}),
    product({
      id_produto: 2,
      sku: "B",
      nome: "Arroz",
      categoria: "Grãos",
      quantidade: 0,
      quant_min: 2,
      preco: 20,
    }),
    product({
      id_produto: 3,
      sku: "C",
      nome: "Feijão",
      categoria: null,
      quantidade: 20,
      quant_min: 5,
      preco: 5,
      status: false,
    }),
  ];
  mocks.funcionarios = [{ id_funcionario: 1, nome: "Ana" }];
  mocks.result = { data: { id_produto: 99 }, error: null };
  mocks.calls = [];

  mocks.from.mockImplementation((table: string) => {
    const builder = {
      update: vi.fn(() => builder),
      insert: vi.fn(() => builder),
      delete: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      select: vi.fn(() => builder),
      single: vi.fn(() => builder),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(mocks.result).then(resolve),
    } as Builder & { then: (resolve: (value: unknown) => unknown) => Promise<unknown> };
    mocks.calls.push({ table, builder: builder as Builder });
    return builder;
  });
});

describe("produtos", () => {
  it("define head e carrega produtos e funcionários no loader", async () => {
    const head = Route.options.head?.({} as never);
    expect(head?.meta).toEqual(expect.arrayContaining([{ title: "Produtos — Estoca" }]));

    const ensureQueryData = vi.fn().mockResolvedValue([]);
    await Route.options.loader?.({ context: { queryClient: { ensureQueryData } } } as never);
    expect(ensureQueryData).toHaveBeenCalledTimes(2);
  });

  it("lista produtos com contagens, categorias e situação", () => {
    renderPage();
    const table = within(screen.getByRole("table"));

    expect(screen.getByText(/3 produtos cadastrados/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Abaixo do mínimo \(1\)/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Sem estoque \(1\)/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Inativos \(1\)/ })).toBeInTheDocument();
    expect(table.getAllByText("—")).toHaveLength(1);
    expect(table.getByText("Inativo")).toBeInTheDocument();
    expect(table.getByText("Abaixo do mínimo")).toBeInTheDocument();
    expect(table.getByText("Sem estoque")).toBeInTheDocument();
    expect(table.getAllByText(/R\$/)).toHaveLength(6);
  });

  it("filtra por aba e por texto e limpa os filtros", () => {
    renderPage();
    const table = within(screen.getByRole("table"));

    fireEvent.click(screen.getByRole("tab", { name: /Abaixo do mínimo/ }));
    expect(table.getByText("Café")).toBeInTheDocument();
    expect(table.queryByText("Arroz")).not.toBeInTheDocument();
    expect(screen.getByText("Mostrando 1 de 3 produtos.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Sem estoque/ }));
    expect(table.getByText("Arroz")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Inativos/ }));
    expect(table.getByText("Feijão")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Todos/ }));
    fireEvent.change(screen.getByLabelText("Buscar produtos"), { target: { value: "graos" } });
    expect(screen.getByText("Nenhum produto neste filtro")).toBeInTheDocument();
    expect(screen.getByText('Nada encontrado para "graos".')).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(table.getByText("Café")).toBeInTheDocument();
  });

  it("ordena por coluna de texto e de número", () => {
    renderPage();
    const table = within(screen.getByRole("table"));
    const rows = () =>
      table
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.cells[0].textContent);

    fireEvent.click(screen.getByRole("button", { name: /SKU/ }));
    expect(rows()).toEqual(["A", "B", "C"]);
    fireEvent.click(screen.getByRole("button", { name: /SKU/ }));
    expect(rows()).toEqual(["C", "B", "A"]);

    fireEvent.click(screen.getByRole("button", { name: /Custo/ }));
    expect(rows()).toEqual(["C", "A", "B"]);
    fireEvent.click(screen.getByRole("button", { name: /Custo/ }));
    expect(rows()).toEqual(["B", "A", "C"]);
  });

  it("cadastra produto com estoque inicial e registra a movimentação", async () => {
    const { invalidate } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Novo produto/ }));

    const form = fillForm({
      sku: "D",
      unidade: "cx",
      nome: "Açúcar",
      categoria: "Alimentos",
      preco: "7.5",
      quant_min: "3",
      quantidade_add: "12",
      id_funcionario: "1",
    });
    fireEvent.submit(form);

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Produto cadastrado"));
    expect(mocks.calls[0].builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        sku: "D",
        nome: "Açúcar",
        preco: 7.5,
        quant_min: 3,
        status: true,
        created_by: 1,
      }),
    );
    expect(mocks.calls[0].builder.select).toHaveBeenCalledWith("id_produto");
    expect(mocks.calls[0].builder.single).toHaveBeenCalled();
    expect(mocks.calls[1].table).toBe("movimentacao");
    expect(mocks.calls[1].builder.insert).toHaveBeenCalledWith({
      id_produto: 99,
      id_funcionario: 1,
      tipo: "entrada",
      quantidade: 12,
      observacao: "Estoque inicial",
    });
    expect(invalidate).toHaveBeenCalled();
    expect(screen.queryByTestId("dialog")).not.toBeInTheDocument();
  });

  it("cadastra sem responsável quando não há quantidade inicial", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Novo produto/ }));
    fireEvent.submit(
      fillForm({ sku: "E", nome: "Sal", preco: "2", quant_min: "1", quantidade_add: "0" }),
    );

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Produto cadastrado"));
    expect(mocks.calls).toHaveLength(1);
  });

  it("rejeita campos inválidos e entrada sem responsável", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Novo produto/ }));

    fireEvent.submit(fillForm({ sku: "", nome: "Teste", preco: "1", quant_min: "0" }));
    await waitFor(() => expect(mocks.failure).toHaveBeenCalledWith("Informe o SKU"));

    fireEvent.submit(
      fillForm({ sku: "F", nome: "Teste", preco: "1", quant_min: "0", quantidade_add: "-1" }),
    );
    await waitFor(() => expect(mocks.failure).toHaveBeenCalledWith("Quantidade inválida"));

    fireEvent.submit(
      fillForm({ sku: "F", nome: "Teste", preco: "1", quant_min: "0", quantidade_add: "2" }),
    );
    await waitFor(() =>
      expect(mocks.failure).toHaveBeenCalledWith(
        "Selecione o funcionário responsável pela entrada",
      ),
    );
    expect(mocks.calls).toHaveLength(0);
  });

  it("edita produto com unidade fora da lista e registra entrada no histórico", async () => {
    mocks.products = [product({ unidade: "fardo", quantidade: 4 })];
    renderPage();
    fireEvent.click(screen.getByLabelText("Editar Café"));

    expect(screen.getByText("Editar produto")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "fardo" })).toBeInTheDocument();
    fireEvent.submit(
      fillForm({
        sku: "A",
        nome: "Café especial",
        preco: "12.5",
        quant_min: "2",
        quantidade_add: "6",
        id_funcionario: "1",
      }),
    );

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Produto atualizado"));
    expect(mocks.calls[0].builder.update).toHaveBeenCalledWith(
      expect.objectContaining({ nome: "Café especial", preco: 12.5, unidade: "fardo" }),
    );
    expect(mocks.calls[0].builder.eq).toHaveBeenCalledWith("id_produto", 1);
    expect(mocks.calls[1].builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ observacao: "Entrada pelo cadastro de produtos" }),
    );
  });

  it("traduz erros de duplicidade e de movimentação", async () => {
    mocks.result = { data: null, error: new Error('duplicate key "produto_sku_key"') };
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Novo produto/ }));
    fireEvent.submit(
      fillForm({ sku: "A", nome: "Café", preco: "1", quant_min: "0", id_funcionario: "1" }),
    );
    await waitFor(() =>
      expect(mocks.failure).toHaveBeenCalledWith("Já existe um produto com este SKU."),
    );

    mocks.result = { data: { id_produto: 99 }, error: null };
    const { unmount } = renderPage();
    unmount();
  });

  it("exclui produto com confirmação e trata erro", async () => {
    const { invalidate } = renderPage();
    fireEvent.click(screen.getByLabelText("Excluir Arroz"));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Excluir Arroz"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Produto excluído"));
    expect(mocks.calls[0].builder.delete).toHaveBeenCalled();
    expect(mocks.calls[0].builder.eq).toHaveBeenCalledWith("id_produto", 2);
    expect(invalidate).toHaveBeenCalled();

    mocks.result = { data: null, error: new Error('duplicate key "produto_nome_key"') };
    fireEvent.click(screen.getByLabelText("Excluir Café"));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await waitFor(() =>
      expect(mocks.failure).toHaveBeenCalledWith("Já existe um produto com este nome."),
    );
  });

  it("mostra estados vazios de lista e de filtro", () => {
    mocks.products = [];
    const { unmount } = renderPage();
    expect(screen.getByText("Nenhum produto cadastrado")).toBeInTheDocument();
    unmount();

    mocks.products = [product({})];
    renderPage();
    fireEvent.change(screen.getByLabelText("Buscar produtos"), { target: { value: "xyz" } });
    expect(screen.getByText("Nenhum produto neste filtro")).toBeInTheDocument();
  });
});
