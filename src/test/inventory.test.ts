import { describe, expect, it } from "vitest";
import {
  stockStatus,
  stockValue,
  movementSchema,
  funcionarioSchema,
  friendlyError,
} from "@/lib/inventory";

describe("regras de estoque", () => {
  it("marca como baixo quando quantidade <= mínimo", () => {
    expect(stockStatus({ quantidade: 5, quant_min: 5 })).toBe("baixo");
    expect(stockStatus({ quantidade: 6, quant_min: 5 })).toBe("ok");
  });
  it("marca como zerado quando quantidade é 0", () => {
    expect(stockStatus({ quantidade: 0, quant_min: 0 })).toBe("zerado");
  });
  it("calcula valor em estoque", () => {
    expect(stockValue({ quantidade: 3, preco: 10.5 })).toBe(31.5);
  });
  it("rejeita movimentação com quantidade zero", () => {
    const r = movementSchema.safeParse({
      id_produto: "1",
      id_funcionario: "1",
      tipo: "saida",
      quantidade: 0,
    });
    expect(r.success).toBe(false);
  });
  it("exige funcionário na movimentação", () => {
    const r = movementSchema.safeParse({
      id_produto: "1",
      id_funcionario: "",
      tipo: "entrada",
      quantidade: 2,
    });
    expect(r.success).toBe(false);
  });
});

describe("funcionário", () => {
  it("normaliza CPF com máscara e telefone vazio", () => {
    const r = funcionarioSchema.parse({
      nome: "Ana",
      cpf: "123.456.789-01",
      telefone: "",
      funcao: "Estoquista",
    });
    expect(r.cpf).toBe("12345678901");
    expect(r.telefone).toBeNull();
  });
  it("rejeita CPF incompleto", () => {
    expect(funcionarioSchema.safeParse({ nome: "Ana", cpf: "123", funcao: "X" }).success).toBe(
      false,
    );
  });
  it("traduz erro de CPF duplicado", () => {
    expect(
      friendlyError(
        new Error('duplicate key value violates unique constraint "funcionario_cpf_key"'),
      ),
    ).toBe("Já existe um funcionário com este CPF.");
  });
});
