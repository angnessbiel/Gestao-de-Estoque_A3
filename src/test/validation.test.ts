import { describe, expect, it } from "vitest";

import { funcionarioSchema, movementSchema } from "@/lib/inventory";

describe("Validação de funcionário", () => {
  it("remove a máscara do CPF", () => {
    const parsed = funcionarioSchema.parse({
      nome: "Ana Ribeiro",
      cpf: "111.111.111-11",
      telefone: "(11) 99999-0001",
      funcao: "Almoxarife",
    });

    expect(parsed.cpf).toBe("11111111111");
  });

  it("rejeita CPF com menos de 11 dígitos", () => {
    const parsed = funcionarioSchema.safeParse({
      nome: "Ana Ribeiro",
      cpf: "111.111.111",
      telefone: "",
      funcao: "Almoxarife",
    });

    expect(parsed.success).toBe(false);
  });

  it("converte telefone vazio em nulo", () => {
    const parsed = funcionarioSchema.parse({
      nome: "Bruno Carvalho",
      cpf: "22222222222",
      telefone: "",
      funcao: "Conferente",
    });

    expect(parsed.telefone).toBeNull();
  });
});

describe("Validação de movimentação", () => {
  it("aceita entrada e saída", () => {
    for (const tipo of ["entrada", "saida"] as const) {
      const parsed = movementSchema.safeParse({
        id_produto: 1,
        id_funcionario: 1,
        tipo,
        quantidade: 5,
        observacao: "",
      });

      expect(parsed.success).toBe(true);
    }
  });

  it("rejeita quantidade zero ou negativa", () => {
    for (const quantidade of [0, -3]) {
      const parsed = movementSchema.safeParse({
        id_produto: 1,
        id_funcionario: 1,
        tipo: "entrada",
        quantidade,
      });

      expect(parsed.success).toBe(false);
    }
  });

  it("rejeita tipo desconhecido", () => {
    const parsed = movementSchema.safeParse({
      id_produto: 1,
      id_funcionario: 1,
      tipo: "ajuste",
      quantidade: 1,
    });

    expect(parsed.success).toBe(false);
  });
});
