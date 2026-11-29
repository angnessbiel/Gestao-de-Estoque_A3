import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/_authenticated/route";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  signOut: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
    Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
    Outlet: () => <div data-testid="outlet" />,
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: mocks.getUser, signOut: mocks.signOut },
  },
}));

function renderShell(queryClient: QueryClient) {
  const useRouteContext = vi
    .spyOn(Route, "useRouteContext")
    .mockReturnValue({ user: { email: "ana@teste.com" } } as never);

  const Component = Route.options.component;
  if (!Component) throw new Error("Componente do shell não encontrado");

  const view = render(
    <QueryClientProvider client={queryClient}>
      <Component />
    </QueryClientProvider>,
  );

  return { ...view, useRouteContext };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("rota autenticada", () => {
  it("redireciona para /auth quando não há usuário", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    let thrown: unknown;
    try {
      await Route.options.beforeLoad?.({} as never);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toMatchObject({ options: { to: "/auth" } });
  });

  it("devolve o usuário-autor quando autenticado", async () => {
    const user = { id: "1", email: "ana@teste.com" };
    mocks.getUser.mockResolvedValue({ data: { user } });

    await expect(Route.options.beforeLoad?.({} as never)).resolves.toEqual({ user });
  });

  it("mostra a navegação e o e-mail do usuário", () => {
    const { useRouteContext } = renderShell(new QueryClient());

    expect(screen.getByText("ana@teste.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Painel" })).toHaveAttribute("href", "/painel");
    expect(screen.getByRole("link", { name: "Movimentações" })).toHaveAttribute(
      "href",
      "/movimentacoes",
    );
    expect(screen.getByTestId("outlet")).toBeInTheDocument();
    useRouteContext.mockRestore();
  });

  it("limpa o cache, sai da conta e navega para /auth", async () => {
    const queryClient = new QueryClient();
    const cancelQueries = vi.spyOn(queryClient, "cancelQueries").mockResolvedValue(undefined);
    const clear = vi.spyOn(queryClient, "clear").mockImplementation(() => {});
    mocks.signOut.mockResolvedValue(undefined);
    const { useRouteContext } = renderShell(queryClient);

    const buttons = screen.getAllByRole("button", { name: /Sair/ });
    fireEvent.click(buttons[0]);

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({ to: "/auth", replace: true }),
    );
    expect(cancelQueries).toHaveBeenCalled();
    expect(clear).toHaveBeenCalled();
    expect(mocks.signOut).toHaveBeenCalled();

    useRouteContext.mockRestore();
  });
});
