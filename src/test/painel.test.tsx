import { render, screen } from "@testing-library/react";
import { createElement, type ComponentType, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/painel";

const mocks = vi.hoisted(() => ({
  products: [] as Record<string, unknown>[],
  moves: [] as Record<string, unknown>[],
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return {
    ...actual,
    useSuspenseQuery: (query: { queryKey: unknown[] }) => ({
      data: query.queryKey[0] === "produtos" ? mocks.products : mocks.moves,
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

function renderPainel() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Componente do painel não encontrado");
  return render(createElement(Component as ComponentType));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  mocks.products = [];
  mocks.moves = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe("painel", () => {
  it("define head e carrega produtos e movimentações no loader", async () => {
    const head = Route.options.head?.({} as never);
    expect(head?.meta).toEqual(expect.arrayContaining([{ title: "Painel — Estoca" }]));

    const ensureQueryData = vi.fn().mockResolvedValue([]);
    await Route.options.loader?.({ context: { queryClient: { ensureQueryData } } } as never);

    expect(ensureQueryData).toHaveBeenCalledTimes(2);
  });

  it("mostra totais, avisos de reposição e movimentações", () => {
    mocks.products = [
      {
        id_produto: 1,
        nome: "Café",
        sku: "A",
        status: true,
        quantidade: 2,
        quant_min: 5,
        preco: 10,
        unidade: "un",
      },
      {
        id_produto: 2,
        nome: "Arroz",
        sku: "B",
        status: true,
        quantidade: 0,
        quant_min: 0,
        preco: 20,
        unidade: "un",
      },
      {
        id_produto: 3,
        nome: "Inativo",
        sku: "C",
        status: false,
        quantidade: 100,
        quant_min: 5,
        preco: 1,
        unidade: "un",
      },
    ];
    mocks.moves = [
      {
        id_movimentacao: 1,
        datamov: "2026-06-15T10:00:00.000Z",
        tipo: "entrada",
        quantidade: 5,
        produto: { nome: "Café" },
        funcionario: { nome: "Ana" },
      },
      {
        id_movimentacao: 2,
        datamov: "2026-06-14T10:00:00.000Z",
        tipo: "saida",
        quantidade: 3,
        produto: null,
        funcionario: null,
      },
    ];

    renderPainel();

    expect(screen.getAllByText("2", { selector: "dd" })).toHaveLength(2);
    expect(screen.getByText("102", { selector: "dd" })).toBeInTheDocument();
    expect(screen.getByText(/120,00/)).toBeInTheDocument();
    expect(screen.getAllByText(/Abaixo do mínimo|Sem estoque/)).toHaveLength(2);
    expect(screen.getAllByText("Café")).toHaveLength(2);
    expect(screen.getByText("+5")).toBeInTheDocument();
    expect(screen.getByText("−3")).toBeInTheDocument();
  });

  it("mostra estados vazios quando não há dados", () => {
    renderPainel();

    expect(screen.getByText("Todos os produtos estão acima do mínimo.")).toBeInTheDocument();
    expect(screen.getByText("Nenhuma movimentação registrada.")).toBeInTheDocument();
    expect(screen.getAllByText("0", { selector: "dd" })).toHaveLength(3);
  });
});
