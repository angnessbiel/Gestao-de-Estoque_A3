import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageHeader, StatusBadge } from "@/components/PageHeader";

describe("PageHeader", () => {
  it("mostra título, subtítulo e ação", () => {
    render(
      <PageHeader title="Produtos" subtitle="Controle de estoque" action={<button>Novo</button>} />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Produtos" })).toBeInTheDocument();
    expect(screen.getByText("Controle de estoque")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novo" })).toBeInTheDocument();
  });

  it("omite subtítulo e ação opcionais", () => {
    render(<PageHeader title="Painel" />);

    expect(screen.getByRole("heading", { name: "Painel" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("StatusBadge", () => {
  it.each([
    ["zerado", "Sem estoque"],
    ["baixo", "Abaixo do mínimo"],
    ["ok", "Normal"],
  ] as const)("mostra o rótulo de %s", (status, label) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
