import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useIsMobile } from "@/hooks/use-mobile";

let listeners: Array<() => void>;

beforeEach(() => {
  listeners = [];
  Object.defineProperty(window, "innerWidth", { writable: true, value: 1024 });
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: (_: string, callback: () => void) => listeners.push(callback),
      removeEventListener: (_: string, callback: () => void) => {
        listeners = listeners.filter((item) => item !== callback);
      },
      dispatchEvent: () => true,
    }),
  });
});

afterEach(() => {
  listeners = [];
});

describe("useIsMobile", () => {
  it("retorna falso acima do breakpoint", () => {
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });

  it("retorna verdadeiro abaixo do breakpoint", () => {
    Object.defineProperty(window, "innerWidth", { writable: true, value: 767 });
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(true);
  });

  it("reage a mudanças de largura", () => {
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);

    act(() => {
      Object.defineProperty(window, "innerWidth", { writable: true, value: 500 });
      listeners.forEach((listener) => listener());
    });

    expect(result.current).toBe(true);
  });

  it("remove o listener ao desmontar", () => {
    const { unmount } = renderHook(() => useIsMobile());
    expect(listeners).toHaveLength(1);

    unmount();

    expect(listeners).toHaveLength(0);
  });
});
