import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

const router = () => createRouter({ routeTree, context: { queryClient: new QueryClient() } });

// Apenas casa as rotas: os loaders dependem de rede e o jsdom não carrega os estilos.
describe("Rotas de acesso", () => {
  it("expõe a tela de login", () => {
    expect(router().matchRoutes("/auth").at(-1)?.routeId).toBe("/auth");
  });

  it("mantém o painel dentro do layout privado", () => {
    expect(router().matchRoutes("/painel").at(-1)?.routeId).toBe("/_authenticated/painel");
  });

  it("mantém as demais páginas dentro do layout privado", () => {
    for (const path of ["/produtos", "/movimentacoes", "/funcionarios", "/relatorios"]) {
      expect(router().matchRoutes(path).at(-1)?.routeId).toBe(`/_authenticated${path}`);
    }
  });
});
