import { fireEvent, render, screen } from "@testing-library/react";
import { createElement, type ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/relatorios";

const mocks = vi.hoisted(() => ({
  products: [] as Record<string, unknown>[],
  moves: { data: [] as Record<string, unknown>[], isLoading: false } as {
    data: Record<string, unknown>[] | undefined;
    isLoading: boolean;
  },
  downloadCsv: vi.fn(),
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return {
    ...actual,
    useSuspenseQuery: (query: { queryKey: unknown[] }) => ({
      data: query.queryKey[0] === "produtos" ? mocks.products : [],
    }),
    useQuery: () => mocks.moves,
  };
});

vi.mock("@/lib/inventory", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/inventory")>();
  return { ...actual, downloadCsv: mocks.downloadCsv };
});

vi.mock("@/components/ui/tabs", async () => {
  const React = await import("react");
  const TabsContext = React.createContext<{ value: string; setValue: (value: string) => void }>({
    value: "atual",
    setValue: () => {},
  });

  return {
    Tabs: ({ defaultValue, children }: { defaultValue: string; children: React.ReactNode }) => {
      const [value, setValue] = React.useState(defaultValue);
      return createElement(TabsContext.Provider, { value: { value, setValue } }, children);
    },
    TabsList: ({ children }: { children: React.ReactNode }) =>
      createElement("div", { role: "tablist" }, children),
    TabsTrigger: ({ value, children }: { value: string; children: React.ReactNode }) => {
      const ctx = React.useContext(TabsContext);
      return createElement(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": ctx.value === value,
          onClick: () => ctx.setValue(value),
        },
        children,
      );
    },
    TabsContent: ({ value, children }: { value: string; children: React.ReactNode }) => {
      const ctx = React.useContext(TabsContext);
      return ctx.value === value ? createElement("div", { role: "tabpanel" }, children) : null;
    },
  };
});

function renderRelatorios() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Componente de relatórios não encontrado");
  return render(createElement(Component as ComponentType));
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
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  mocks.products = [];
  mocks.moves = { data: [], isLoading: false };
  mocks.downloadCsv.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("relatórios", () => {
  it("define head e carrega produtos no loader", async () => {
    const head = Route.options.head?.({} as never);
    expect(head?.meta).toEqual(expect.arrayContaining([{ title: "Relatórios — Estoca" }]));

    const ensureQueryData = vi.fn().mockResolvedValue([]);
    await Route.options.loader?.({ context: { queryClient: { ensureQueryData } } } as never);
    expect(ensureQueryData).toHaveBeenCalledTimes(1);
  });

  it("mostra valor total, estoque atual e a contagem de reposição", () => {
    mocks.products = [
      product({}),
      product({ id_produto: 2, sku: "B", nome: "Arroz", quantidade: 8, quant_min: 2, preco: 5 }),
      product({
        id_produto: 3,
        sku: "C",
        nome: "Inativo",
        quantidade: 1,
        quant_min: 5,
        preco: 100,
        status: false,
      }),
    ];

    renderRelatorios();

    expect(screen.getByText(/160,00/)).toBeInTheDocument();
    expect(screen.getByText("Estoque baixo (1)")).toBeInTheDocument();
    expect(screen.getAllByText("Café")).toHaveLength(1);
    expect(screen.getByText("Normal")).toBeInTheDocument();
    expect(screen.getByText(/R\$ 40,00|40,00/)).toBeInTheDocument();
  });

  it("exporta o estoque atual em CSV com cabeçalho e linhas", () => {
    mocks.products = [product({})];
    renderRelatorios();

    fireEvent.click(screen.getAllByRole("button", { name: /Exportar CSV/ })[0]);

    expect(mocks.downloadCsv).toHaveBeenCalledWith(
      "estoque-atual-2026-06-15.csv",
      expect.arrayContaining([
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
        ["A", "Café", "Bebidas", "un", 2, 5, "10.00", "20.00", "baixo", "sim"],
      ]),
    );
  });

  it("filtra o estoque baixo e exporta somente os itens em reposição", () => {
    mocks.products = [
      product({}),
      product({ id_produto: 2, sku: "B", nome: "Arroz", quantidade: 8, quant_min: 2, preco: 5 }),
    ];
    renderRelatorios();

    fireEvent.click(screen.getByRole("tab", { name: "Estoque baixo (1)" }));

    expect(screen.queryByText("Arroz")).not.toBeInTheDocument();
    expect(screen.getByText("Café")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /Exportar CSV/ })[0]);
    expect(mocks.downloadCsv).toHaveBeenCalledWith(
      "estoque-baixo-2026-06-15.csv",
      expect.arrayContaining([
        ["A", "Café", "Bebidas", "un", 2, 5, "10.00", "20.00", "baixo", "sim"],
      ]),
    );
  });

  it("mostra estado vazio na tabela de estoque", () => {
    renderRelatorios();
    expect(screen.getByText("Nada a exibir.")).toBeInTheDocument();
  });

  it("mostra carregamento e ausência de movimentações no período", () => {
    mocks.moves = { data: undefined, isLoading: true };
    const { unmount } = renderRelatorios();
    fireEvent.click(screen.getByRole("tab", { name: "Por período" }));
    expect(screen.getByText("Carregando...")).toBeInTheDocument();
    unmount();

    mocks.moves = { data: [], isLoading: false };
    renderRelatorios();
    fireEvent.click(screen.getByRole("tab", { name: "Por período" }));
    expect(screen.getByText("Sem movimentações no período.")).toBeInTheDocument();
  });

  it("soma entradas e saídas e exporta movimentações do período", () => {
    mocks.moves = {
      data: [
        {
          id_movimentacao: 1,
          datamov: "2026-06-10T10:00:00.000Z",
          tipo: "entrada",
          quantidade: 7,
          produto: { sku: "A", nome: "Café" },
          funcionario: { nome: "Ana" },
          observacao: "nota 1",
        },
        {
          id_movimentacao: 2,
          datamov: "2026-06-11T10:00:00.000Z",
          tipo: "saida",
          quantidade: 3,
          produto: null,
          funcionario: null,
          observacao: null,
        },
      ],
      isLoading: false,
    };
    renderRelatorios();
    fireEvent.click(screen.getByRole("tab", { name: "Por período" }));

    expect(screen.getByText("+7")).toBeInTheDocument();
    expect(screen.getByText("−3")).toBeInTheDocument();
    expect(screen.getByText("Entrada")).toBeInTheDocument();
    expect(screen.getByText("Saída")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("De"), { target: { value: "2026-06-01" } });
    fireEvent.change(screen.getByLabelText("Até"), { target: { value: "2026-06-30" } });

    fireEvent.click(screen.getAllByRole("button", { name: /Exportar CSV/ })[0]);
    const [filename, rows] = mocks.downloadCsv.mock.calls[0] as [string, unknown[][]];
    expect(filename).toBe("movimentacoes-2026-06-01-a-2026-06-30.csv");
    expect(rows[1]).toEqual([expect.any(String), "A", "Café", "entrada", 7, "Ana", "nota 1"]);
    expect(rows[2]).toEqual([expect.any(String), "", "", "saida", 3, "", ""]);
  });
});
