import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Logo, LogoFull } from "@/components/Logo";

describe("Logo", () => {
  it("mostra a marca com a classe informada", () => {
    const { container } = render(<Logo className="text-lg" />);

    expect(container).toHaveTextContent("Estoca");
    expect(container.firstChild).toHaveClass("text-lg");
    expect(container.querySelector("img")).toHaveAttribute("src", "/logo-icon.png");
  });

  it("usa a classe padrão quando não informada", () => {
    const { container } = render(<Logo />);
    expect(container.firstChild).toHaveClass("flex");
  });
});

describe("LogoFull", () => {
  it("renderiza a imagem completa", () => {
    render(<LogoFull className="mb-6" />);
    expect(screen.getByAltText("Estoca")).toHaveClass("mb-6");
  });
});
