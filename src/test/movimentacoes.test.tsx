import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement, type ComponentType, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/movimentacoes";

const mocks = vi.hoisted(() => ({
  products: [] as Record<string, unknown>[],
  funcionarios: [] as Record<string, unknown>[],
  moves: [] as Record<string, unknown>[],
  error: null as unknown,
  from: vi.fn(),
  insert: vi.fn(),
  success: vi.fn(),
  failure: vi.fn(),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return {
    ...actual,
    useSuspenseQuery: (query: { queryKey: unknown[] }) => ({
      data:
        query.queryKey[0] === "produtos"
          ? mocks.products
          : query.queryKey[0] === "funcionarios"
            ? mocks.funcionarios
            : mocks.moves,
    }),
  };
});

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.failure } }));

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidate = vi
    .spyOn(queryClient, "invalidateQueries")
    .mockImplementation(() => Promise.resolve());
  const Component = Route.options.component;
  if (!Component) throw new Error("Componente de movimentações não encontrado");

  const view = render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(Component as ComponentType),
    ),
  );
  return { ...view, invalidate };
}

function submitForm() {
  const form = document.querySelector("form");
  if (!(form instanceof HTMLFormElement)) throw new Error("Formulário não encontrado");
  fireEvent.submit(form);
}

const produto = (overrides: Record<string, unknown>) => ({
  id_produto: 1,
  sku: "A",
  nome: "Café",
  unidade: "un",
  quantidade: 10,
  preco: 10,
  status: true,
  ...overrides,
});
const funcionario = { id_funcionario: 1, nome: "Ana" };
const movimento = (overrides: Record<string, unknown>) => ({
  id_movimentacao: 1,
  datamov: "2026-06-10T10:00:00.000Z",
  tipo: "entrada",
  quantidade: 5,
  produto: { nome: "Café" },
  funcionario: { nome: "Ana" },
  fornecedor: null,
  destinatario: null,
  observacao: null,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.products = [
    produto({}),
    produto({ id_produto: 2, sku: "B", nome: "Arroz", status: false }),
  ];
  mocks.funcionarios = [funcionario];
  mocks.moves = [];
  mocks.error = null;

  const builder = {
    insert: mocks.insert,
    then: (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ error: mocks.error }).then(resolve),
  };
  mocks.insert.mockReturnValue(builder);
  mocks.from.mockReturnValue(builder);
});

describe("movimentações", () => {
  it("define head e carrega três consultas no loader", async () => {
    const head = Route.options.head?.({} as never);
    expect(head?.meta).toEqual(expect.arrayContaining([{ title: "Movimentações — Estoca" }]));

    const ensureQueryData = vi.fn().mockResolvedValue([]);
    await Route.options.loader?.({ context: { queryClient: { ensureQueryData } } } as never);
    expect(ensureQueryData).toHaveBeenCalledTimes(3);
  });

  it("avisa quando não há funcionários e desabilita o lançamento", () => {
    mocks.funcionarios = [];
    renderPage();

    expect(screen.getByText(/Para registrar movimentações/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cadastrar funcionário" })).toHaveAttribute(
      "href",
      "/funcionarios",
    );
    expect(screen.getByRole("button", { name: "Registrar entrada" })).toBeDisabled();
  });

  it("mostra saldo, saldo projetado e alterna entre entrada e saída", () => {
    renderPage();
    expect(screen.queryByText("Saldo atual:")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Produto"), { target: { value: "1" } });
    expect(screen.getByText(/Saldo atual/)).toBeInTheDocument();
    expect(screen.getByText("10 un")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Quantidade"), { target: { value: "3" } });
    expect(screen.getByText(/depois:/)).toBeInTheDocument();
    expect(screen.getByText("13 un")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Saída" }));
    expect(screen.getByRole("button", { name: "Registrar saída" })).toBeInTheDocument();
    expect(screen.getByLabelText("Destinatário (opcional)")).toBeInTheDocument();
    expect(screen.getByText("7 un")).toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade")).toHaveAttribute("max", "10");
  });

  it("bloqueia saída maior que o saldo", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Produto"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("radio", { name: "Saída" }));
    fireEvent.change(screen.getByLabelText("Quantidade"), { target: { value: "99" } });

    expect(screen.getByText("Maior que o saldo (10).")).toBeInTheDocument();
    expect(screen.getByLabelText("Quantidade")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Registrar saída" })).toBeDisabled();
    submitForm();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("registra entrada, limpa campos livres e invalida o cache", async () => {
    const { invalidate } = renderPage();
    fireEvent.change(screen.getByLabelText("Produto"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Responsável"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Quantidade"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Fornecedor (opcional)"), {
      target: { value: "Fornecedor X" },
    });
    fireEvent.change(screen.getByLabelText("Observação (opcional)"), {
      target: { value: "NF 12" },
    });

    submitForm();

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Entrada registrada"));
    expect(mocks.from).toHaveBeenCalledWith("movimentacao");
    expect(mocks.insert).toHaveBeenCalledWith({
      id_produto: 1,
      id_funcionario: 1,
      quantidade: 4,
      tipo: "entrada",
      fornecedor: "Fornecedor X",
      destinatario: null,
      observacao: "NF 12",
    });
    expect(invalidate).toHaveBeenCalled();
    expect(screen.getByLabelText("Quantidade")).toHaveValue(null);
    expect(screen.getByLabelText("Fornecedor (opcional)")).toHaveValue("");
    expect(screen.getByLabelText("Observação (opcional)")).toHaveValue("");
  });

  it("registra saída com destinatário", async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Produto"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Responsável"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("radio", { name: "Saída" }));
    fireEvent.change(screen.getByLabelText("Quantidade"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Destinatário (opcional)"), {
      target: { value: "Cliente Y" },
    });

    submitForm();

    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Saída registrada"));
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({ tipo: "saida", destinatario: "Cliente Y" }),
    );
  });

  it("mostra erro de validação e erro do banco", async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Produto"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Responsável"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Quantidade"), { target: { value: "0" } });
    submitForm();
    await waitFor(() =>
      expect(mocks.failure).toHaveBeenCalledWith("Quantidade deve ser maior que zero"),
    );
    expect(mocks.insert).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Quantidade"), { target: { value: "1" } });
    mocks.error = new Error("duplicate key valor");
    submitForm();
    await waitFor(() => expect(mocks.failure).toHaveBeenCalledWith("duplicate key valor"));
  });

  it("filtra por tipo e por texto, e mostra estados vazios", () => {
    mocks.moves = [
      movimento({}),
      movimento({
        id_movimentacao: 2,
        tipo: "saida",
        quantidade: 3,
        produto: { nome: "Arroz" },
        funcionario: { nome: "Bruno" },
        fornecedor: "Fornecedor Z",
        observacao: "NF 99",
      }),
    ];
    const { unmount } = renderPage();
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Café")).toBeInTheDocument();
    expect(screen.getByText("+5")).toBeInTheDocument();
    expect(screen.getByText("−3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Entradas/ }));
    expect(table.queryByText("Arroz")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Saídas/ }));
    expect(table.queryByText("Café")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Todas/ }));
    fireEvent.change(screen.getByLabelText("Buscar movimentações"), {
      target: { value: "Bruno" },
    });
    expect(table.getByText("Arroz")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Buscar movimentações"), {
      target: { value: "NF 99" },
    });
    expect(table.getByText("Arroz")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Buscar movimentações"), {
      target: { value: "inexistente" },
    });
    expect(screen.getByText("Nada encontrado com esses filtros")).toBeInTheDocument();
    unmount();

    mocks.moves = [];
    renderPage();
    expect(screen.getByText("Nenhuma movimentação ainda")).toBeInTheDocument();
  });
});
