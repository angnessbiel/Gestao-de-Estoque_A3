import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

const requestWith = (authorization?: string) =>
  new Request("http://localhost/cron", {
    headers: authorization ? { authorization } : {},
  });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("authenticateCronRequest", () => {
  it("falha com 500 quando o segredo não está configurado", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "");

    const response = await authenticateCronRequest(requestWith("Bearer qualquer"));

    expect(response?.status).toBe(500);
    expect(await response?.text()).toBe("Server configuration error");
  });

  it.each([undefined, "", "Basic abc", "Bearer", "Bearer com espaço"])(
    "rejeita autorização ausente ou malformada: %s",
    async (authorization) => {
      vi.stubEnv("LOVABLE_CRON_SECRET", "segredo");

      const response = await authenticateCronRequest(requestWith(authorization));

      expect(response?.status).toBe(401);
    },
  );

  it("aceita o segredo atual", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "segredo-atual");
    vi.stubEnv("LOVABLE_CRON_SECRET_PREVIOUS", "segredo-antigo");

    const response = await authenticateCronRequest(requestWith("Bearer segredo-atual"));

    expect(response).toBeNull();
  });

  it("aceita o segredo anterior durante a rotação", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "segredo-atual");
    vi.stubEnv("LOVABLE_CRON_SECRET_PREVIOUS", "segredo-antigo");

    const response = await authenticateCronRequest(requestWith("Bearer segredo-antigo"));

    expect(response).toBeNull();
  });

  it("rejeita um token que não corresponde a nenhum segredo", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "segredo-atual");
    vi.stubEnv("LOVABLE_CRON_SECRET_PREVIOUS", "segredo-antigo");

    const response = await authenticateCronRequest(requestWith("Bearer errado"));

    expect(response?.status).toBe(401);
  });

  it("usa o segredo atual como anterior quando não há rotação", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "segredo-atual");
    vi.stubEnv("LOVABLE_CRON_SECRET_PREVIOUS", "");

    const response = await authenticateCronRequest(requestWith("Bearer segredo-atual"));

    expect(response).toBeNull();
  });
});
