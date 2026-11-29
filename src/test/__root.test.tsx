import { QueryClient } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { createElement, type ComponentType, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/__root";

const mocks = vi.hoisted(() => ({
  authStateCallback: undefined as ((event: string) => void) | undefined,
  unsubscribe: vi.fn(),
  invalidate: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    useRouter: () => ({ invalidate: mocks.invalidate }),
    Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
    Outlet: () => <div data-testid="outlet" />,
    HeadContent: () => <meta data-testid="head-content" />,
    Scripts: () => <div data-testid="scripts" />,
  };
});

vi.mock("@/components/ui/sonner", () => ({
  Toaster: () => <div data-testid="toaster" />,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (callback: (event: string) => void) => {
        mocks.authStateCallback = callback;
        return { data: { subscription: { unsubscribe: mocks.unsubscribe } } };
      },
    },
  },
}));

function renderRouteOption(option: unknown, props: Record<string, unknown> = {}) {
  if (typeof option !== "function") throw new Error("Opção de rota não encontrada");
  return render(createElement(option as ComponentType<Record<string, unknown>>, props));
}

describe("rota raiz", () => {
  it("define os metadados e links da aplicação", () => {
    const head = Route.options.head?.({} as never);

    expect(head?.meta).toEqual(
      expect.arrayContaining([
        { charSet: "utf-8" },
        { title: "Estoca — Gestão de estoque" },
        { name: "robots", content: "noindex" },
      ]),
    );
    expect(head?.links).toEqual(
      expect.arrayContaining([expect.objectContaining({ rel: "icon", href: "/favicon.ico" })]),
    );
  });

  it("mostra a página 404 com link para o painel", () => {
    renderRouteOption(Route.options.notFoundComponent);

    expect(screen.getByText("Página não encontrada")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao painel" })).toHaveAttribute(
      "href",
      "/painel",
    );
  });

  it("mostra erro, registra no log e permite tentar novamente", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const reset = vi.fn();
    mocks.invalidate.mockClear();

    renderRouteOption(Route.options.errorComponent, { error: new Error("falha"), reset });

    expect(log).toHaveBeenCalled();
    screen.getByRole("button", { name: "Tentar novamente" }).click();
    expect(mocks.invalidate).toHaveBeenCalled();
    expect(reset).toHaveBeenCalled();
    log.mockRestore();
  });

  it("monta o shell HTML com head, children e scripts", () => {
    renderRouteOption(Route.options.shellComponent, { children: <main>Conteúdo</main> });

    expect(document.head.querySelector('[data-testid="head-content"]')).not.toBeNull();
    expect(screen.getByText("Conteúdo")).toBeInTheDocument();
    expect(screen.getByTestId("scripts")).toBeInTheDocument();
  });

  it("invalida dados e consultas nos eventos de autenticação", () => {
    const queryClient = new QueryClient();
    const invalidateQueries = vi
      .spyOn(queryClient, "invalidateQueries")
      .mockImplementation(() => Promise.resolve());
    const useRouteContext = vi
      .spyOn(Route, "useRouteContext")
      .mockReturnValue({ queryClient } as never);
    mocks.invalidate.mockClear();
    mocks.unsubscribe.mockClear();

    const { unmount } = renderRouteOption(Route.options.component);

    expect(screen.getByTestId("toaster")).toBeInTheDocument();

    act(() => mocks.authStateCallback?.("SIGNED_IN"));
    act(() => mocks.authStateCallback?.("SIGNED_OUT"));
    act(() => mocks.authStateCallback?.("TOKEN_REFRESHED"));

    expect(mocks.invalidate).toHaveBeenCalledTimes(2);
    expect(invalidateQueries).toHaveBeenCalledTimes(1);

    unmount();
    expect(mocks.unsubscribe).toHaveBeenCalled();
    useRouteContext.mockRestore();
    invalidateQueries.mockRestore();
  });
});
