import { describe, expect, it } from "vitest";
import { Route } from "@/routes/index";

describe("rota raiz", () => {
  it("redireciona para o painel", () => {
    let thrown: unknown;

    try {
      Route.options.beforeLoad?.({} as never);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeDefined();
    expect(thrown).toMatchObject({ options: { to: "/painel" } });
  });
});
