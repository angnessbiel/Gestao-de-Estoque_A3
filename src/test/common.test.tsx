import { fireEvent, render, screen } from "@testing-library/react";
import type { MouseEvent, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDelete, EmptyRow, PageSkeleton, Segmented, SortTh } from "@/components/common";

vi.mock("@/components/ui/button", () => ({ buttonVariants: () => "" }));

vi.mock("@/components/ui/alert-dialog", () => ({
  AlertDialog: ({
    open,
    onOpenChange,
    children,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
  }) => (
    <div data-testid="alert" data-open={open}>
      <button type="button" onClick={() => onOpenChange(false)}>
        fechar
      </button>
      {children}
    </div>
  ),
  AlertDialogContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AlertDialogCancel: ({ children, disabled }: { children: ReactNode; disabled?: boolean }) => (
    <button type="button" disabled={disabled}>
      {children}
    </button>
  ),
  AlertDialogAction: ({
    children,
    disabled,
    onClick,
  }: {
    children: ReactNode;
    disabled?: boolean;
    onClick: (event: MouseEvent) => void;
  }) => (
    <button type="button" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

describe("EmptyRow", () => {
  it("mostra título, dica e ação com o colSpan correto", () => {
    render(
      <table>
        <tbody>
          <EmptyRow
            colSpan={5}
            title="Nada por aqui"
            hint="Cadastre o primeiro item"
            action={<button type="button">Novo</button>}
          />
        </tbody>
      </table>,
    );

    expect(screen.getByRole("cell").getAttribute("colspan")).toBe("5");
    expect(screen.getByText("Nada por aqui")).toBeInTheDocument();
    expect(screen.getByText("Cadastre o primeiro item")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novo" })).toBeInTheDocument();
  });

  it("omite dica e ação quando não informadas", () => {
    render(
      <table>
        <tbody>
          <EmptyRow colSpan={2} title="Vazio" />
        </tbody>
      </table>,
    );

    expect(screen.getByRole("cell").children).toHaveLength(1);
  });
});

describe("ConfirmDelete", () => {
  const props = {
    open: true,
    title: "Excluir produto?",
    description: "Esta ação não pode ser desfeita.",
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  };

  it("confirma e cancela", () => {
    props.onConfirm.mockClear();
    props.onCancel.mockClear();
    render(<ConfirmDelete {...props} />);

    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(props.onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "fechar" }));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });

  it("fecha ao mudar o estado do diálogo e desabilita quando pendente", () => {
    props.onCancel.mockClear();
    render(<ConfirmDelete {...props} pending confirmLabel="Remover" />);

    expect(screen.getByRole("button", { name: "Excluindo..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "fechar" }));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });
});

describe("SortTh", () => {
  it("alterna a direção da ordenação e expõe aria-sort", () => {
    const onSort = vi.fn();
    const { rerender } = render(
      <table>
        <thead>
          <tr>
            <SortTh label="Nome" k="nome" sort={{ key: "outro", dir: "asc" }} onSort={onSort} />
          </tr>
        </thead>
      </table>,
    );

    expect(screen.getByRole("columnheader")).toHaveAttribute("aria-sort", "none");
    fireEvent.click(screen.getByRole("button", { name: /Nome/ }));
    expect(onSort).toHaveBeenCalledWith({ key: "nome", dir: "asc" });

    rerender(
      <table>
        <thead>
          <tr>
            <SortTh label="Nome" k="nome" sort={{ key: "nome", dir: "asc" }} onSort={onSort} />
          </tr>
        </thead>
      </table>,
    );

    expect(screen.getByRole("columnheader")).toHaveAttribute("aria-sort", "ascending");
    fireEvent.click(screen.getByRole("button", { name: /Nome/ }));
    expect(onSort).toHaveBeenLastCalledWith({ key: "nome", dir: "desc" });
  });

  it("alinha à direita quando solicitado", () => {
    render(
      <table>
        <thead>
          <tr>
            <SortTh
              label="Total"
              k="total"
              sort={{ key: "total", dir: "desc" }}
              onSort={vi.fn()}
              align="right"
            />
          </tr>
        </thead>
      </table>,
    );

    expect(screen.getByRole("columnheader")).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByRole("columnheader").className).toContain("text-right");
  });
});

describe("Segmented", () => {
  it("marca a opção ativa, mostra contagem e notifica a troca", () => {
    const onChange = vi.fn();
    render(
      <Segmented
        value="todos"
        onChange={onChange}
        options={[
          { value: "todos", label: "Todos", count: 3 },
          { value: "baixo", label: "Baixo" },
        ]}
      />,
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("(3)")).toBeInTheDocument();

    fireEvent.click(tabs[1]);
    expect(onChange).toHaveBeenCalledWith("baixo");
  });
});

describe("PageSkeleton", () => {
  it("sinaliza carregamento", () => {
    render(<PageSkeleton />);
    expect(screen.getByLabelText("Carregando")).toHaveAttribute("aria-busy", "true");
  });
});
