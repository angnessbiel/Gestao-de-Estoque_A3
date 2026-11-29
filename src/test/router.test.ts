import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { PageSkeleton } from "@/components/common";
import { getRouter } from "@/router";

describe("getRouter", () => {
  it("configura o router com QueryClient e opções padrão", () => {
    const router = getRouter();

    expect(router.options.context.queryClient).toBeInstanceOf(QueryClient);
    expect(router.options.scrollRestoration).toBe(true);
    expect(router.options.defaultPreload).toBe("intent");
    expect(router.options.defaultPreloadStaleTime).toBe(0);
    expect(router.options.defaultPendingComponent).toBe(PageSkeleton);
    expect(router.options.defaultPendingMs).toBe(250);
  });

  it("cria uma instância nova por chamada", () => {
    expect(getRouter()).not.toBe(getRouter());
  });
});
