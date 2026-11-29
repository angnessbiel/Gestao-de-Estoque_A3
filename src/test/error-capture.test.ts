import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type ErrorCaptureModule = typeof import("@/lib/error-capture");

const realConsoleError = console.error;
let mod: ErrorCaptureModule;
let consoleErrorSpy: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  consoleErrorSpy = vi.fn();
  console.error = consoleErrorSpy;
  mod = await import("@/lib/error-capture");
});

afterEach(() => {
  console.error = realConsoleError;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("describeError", () => {
  it("descreve mensagem, stack e cadeia de causas", () => {
    const root = new Error("raiz");
    const middle = new Error("intermediário", { cause: root });
    const top = new Error("topo", { cause: middle });

    const text = mod.describeError(top);

    expect(text).toContain("topo");
    expect(text).toContain("caused by: Error: intermediário");
    expect(text).toContain("caused by: Error: raiz");
  });

  it("acrescenta status numérico quando disponível", () => {
    const error = new Error("falha") as Error & { status?: number };
    error.status = 404;

    expect(mod.describeError(error)).toContain("(status 404)");
  });

  it("usa statusCode quando status está ausente", () => {
    const error = new Error("falha") as Error & { statusCode?: number };
    error.statusCode = 503;

    expect(mod.describeError(error)).toContain("(status 503)");
  });

  it("ignora status que não é numérico", () => {
    const error = new Error("falha") as Error & { status?: string };
    error.status = "ignorado";

    expect(mod.describeError(error)).not.toContain("(status");
  });

  it("serializa strings, objetos e referências circulares", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(mod.describeError("texto simples")).toBe("texto simples");
    expect(mod.describeError({ a: 1 })).toBe('{"a":1}');
    expect(mod.describeError(circular)).toBe("[object Object]");
  });

  it("limita a descrição a 8.000 caracteres", () => {
    expect(mod.describeError(new Error("x".repeat(9_000))).length).toBeLessThanOrEqual(8_000);
  });
});

describe("captura fora de banda", () => {
  it("captura Error enviado a console.error e consome uma única vez", () => {
    const boom = new Error("capturado");

    console.error(boom);

    expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining("capturado"));
    expect(mod.consumeLastCapturedError()).toBe(boom);
    expect(mod.consumeLastCapturedError()).toBeUndefined();
  });

  it("não registra argumentos que não são Error", () => {
    console.error("apenas texto");

    expect(consoleErrorSpy).toHaveBeenCalledWith("apenas texto");
    expect(mod.consumeLastCapturedError()).toBeUndefined();
  });

  it("captura eventos error e unhandledrejection", () => {
    const boom = new Error("global");
    window.dispatchEvent(new ErrorEvent("error", { error: boom }));
    expect(mod.consumeLastCapturedError()).toBe(boom);

    const rejection = new Event("unhandledrejection") as Event & { reason?: unknown };
    rejection.reason = "promessa rejeitada";
    window.dispatchEvent(rejection);
    expect(mod.consumeLastCapturedError()).toBe("promessa rejeitada");
  });

  it("descarta a captura após o TTL de 5 segundos", () => {
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("antigo") }));

    vi.advanceTimersByTime(5_001);

    expect(mod.consumeLastCapturedError()).toBeUndefined();
  });
});
