import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock, fetchSpy } = vi.hoisted(() => ({
  createClientMock: vi.fn(() => ({ from: vi.fn() })),
  fetchSpy: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({ createClient: createClientMock }));

type ClientModule = typeof import("@/integrations/supabase/client");
type ClientOptions = {
  global: { fetch: typeof fetch };
  auth: { persistSession: boolean; autoRefreshToken: boolean };
};

async function loadClient(): Promise<ClientModule> {
  vi.resetModules();
  return import("@/integrations/supabase/client");
}

async function getConfiguredFetch(): Promise<typeof fetch> {
  const { supabase } = await loadClient();
  void supabase.from;
  const options = createClientMock.mock.calls[0]?.[2] as ClientOptions | undefined;
  if (!options) throw new Error("createClient não foi chamado");
  return options.global.fetch;
}

beforeEach(() => {
  createClientMock.mockReset();
  fetchSpy.mockReset().mockResolvedValue(new Response("ok"));
  vi.stubGlobal("fetch", fetchSpy);
  vi.stubEnv("VITE_SUPABASE_URL", "https://public.test///");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_abc");
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cliente Supabase", () => {
  it("remove barras finais e configura persistência da sessão", async () => {
    const { supabase } = await loadClient();

    void supabase.from;

    expect(createClientMock).toHaveBeenCalledWith(
      "https://public.test///",
      "sb_publishable_abc",
      expect.objectContaining({
        auth: { persistSession: true, autoRefreshToken: true },
      }),
    );
  });

  it("remove o Authorization de chaves opacas e mantém os demais cabeçalhos", async () => {
    const configuredFetch = await getConfiguredFetch();
    const request = new Request("https://public.test/rest/v1/produto", {
      headers: {
        Authorization: "Bearer sb_publishable_abc",
        "X-Test": "1",
      },
    });

    await configuredFetch(request);

    const [, init] = fetchSpy.mock.calls[0] as [Request, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toBeNull();
    expect(headers.get("apikey")).toBe("sb_publishable_abc");
    expect(headers.get("X-Test")).toBe("1");
  });

  it("preserva o Authorization quando a chave é um JWT", async () => {
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "jwt.token.value");
    const configuredFetch = await getConfiguredFetch();
    const request = new Request("https://public.test/rest/v1/produto", {
      headers: { Authorization: "Bearer jwt.token.value" },
    });

    await configuredFetch(request);

    const [, init] = fetchSpy.mock.calls[0] as [Request, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get("Authorization")).toBe("Bearer jwt.token.value");
    expect(headers.get("apikey")).toBe("jwt.token.value");
  });

  it("mescla init.headers e reescreve a URL para o endereço interno", async () => {
    vi.stubEnv("SUPABASE_URL", "http://internal.test/");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_abc");
    vi.stubGlobal("window", undefined);
    const configuredFetch = await getConfiguredFetch();

    await configuredFetch("https://public.test/rest/v1/produto", {
      headers: { "X-Extra": "2" },
    });

    const [input, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(input).toBe("http://internal.test/rest/v1/produto");
    const headers = new Headers(init.headers);
    expect(headers.get("apikey")).toBe("sb_publishable_abc");
    expect(headers.get("X-Extra")).toBe("2");
  });

  it("não reescreve a URL quando a chave do servidor é diferente", async () => {
    vi.stubEnv("SUPABASE_URL", "http://internal.test");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "outra-chave");
    vi.stubGlobal("window", undefined);
    const configuredFetch = await getConfiguredFetch();

    await configuredFetch("https://public.test/rest/v1/produto");

    const [input] = fetchSpy.mock.calls[0] as [string];
    expect(input).toBe("https://public.test/rest/v1/produto");
  });

  it("não reescreve quando a URL interna é igual à pública", async () => {
    vi.stubEnv("SUPABASE_URL", "https://public.test/");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_abc");
    vi.stubGlobal("window", undefined);
    const configuredFetch = await getConfiguredFetch();

    await configuredFetch("https://public.test/rest/v1/produto");

    const [input] = fetchSpy.mock.calls[0] as [string];
    expect(input).toBe("https://public.test/rest/v1/produto");
  });

  it("falha com mensagem clara quando falta configuração", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    const { supabase } = await loadClient();

    expect(() => void supabase.from).toThrow("Variáveis de ambiente do Supabase ausentes");
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY"),
    );
  });
});
