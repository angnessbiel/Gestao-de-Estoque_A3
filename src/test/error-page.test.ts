import { describe, expect, it } from "vitest";
import { renderErrorPage } from "@/lib/error-page";

describe("renderErrorPage", () => {
  const html = renderErrorPage();

  it("gera uma página HTML em português", () => {
    expect(html).toContain("<!doctype html>");
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain("<title>Não foi possível carregar — Estoca</title>");
  });

  it("oferece recarregar e voltar ao painel", () => {
    expect(html).toContain('onclick="location.reload()"');
    expect(html).toContain('href="/painel"');
  });
});
