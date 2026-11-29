import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { serverFetch } = vi.hoisted(() => ({ serverFetch: vi.fn() }));

vi.mock("@tanstack/react-start/server-entry", () => ({
  default: { fetch: serverFetch },
}));

import server from "@/server";

const request = new Request("http://localhost/painel");

beforeEach(() => {
  serverFetch.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("server.fetch", () => {
  it("devolve respostas bem-sucedidas sem alteração", async () => {
    const original = new Response("ok", { status: 200 });
    serverFetch.mockResolvedValue(original);

    const response = await server.fetch(request, {}, {});

    expect(response).toBe(original);
    expect(await response.text()).toBe("ok");
  });

  it("preserva erros 5xx que não são JSON", async () => {
    const original = new Response("erro", {
      status: 500,
      headers: { "content-type": "text/html" },
    });
    serverFetch.mockResolvedValue(original);

    const response = await server.fetch(request, {}, {});

    expect(response).toBe(original);
  });

  it("preserva JSON 5xx que não veio do h3", async () => {
    const original = new Response('{"message":"outro erro"}', {
      status: 500,
      headers: { "content-type": "application/json" },
    });
    serverFetch.mockResolvedValue(original);

    const response = await server.fetch(request, {}, {});

    expect(response).toBe(original);
  });

  it("substitui o 500 engolido pelo h3 por uma página HTML", async () => {
    serverFetch.mockResolvedValue(
      new Response('{"status":500,"unhandled":true,"message":"HTTPError"}', {
        status: 500,
        headers: { "content-type": "application/json" },
      }),
    );

    const response = await server.fetch(request, {}, {});

    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await response.text()).toContain("Não foi possível carregar a página");
    expect(console.error).toHaveBeenCalled();
  });

  it("devolve página HTML quando o handler lança", async () => {
    serverFetch.mockRejectedValue(new Error("quebra"));

    const response = await server.fetch(request, {}, {});

    expect(response.status).toBe(500);
    expect(await response.text()).toContain("Tentar novamente");
    expect(console.error).toHaveBeenCalled();
  });
});
