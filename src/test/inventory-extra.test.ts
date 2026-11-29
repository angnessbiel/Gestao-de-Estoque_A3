import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  brl,
  downloadCsv,
  friendlyError,
  formatCpf,
  funcionariosQuery,
  movementsQuery,
  productSchema,
  productsQuery,
  toCsv,
} from "@/lib/inventory";

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock },
}));

type QueryResult = { data: unknown; error: unknown };
type Builder = {
  select: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  gte: ReturnType<typeof vi.fn>;
  lte: ReturnType<typeof vi.fn>;
  then: (resolve: (value: QueryResult) => unknown) => PromiseLike<unknown>;
};

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

function makeBuilder(result: QueryResult): Builder {
  const builder = {
    select: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    gte: vi.fn(),
    lte: vi.fn(),
    then: vi.fn((resolve: (value: QueryResult) => unknown) =>
      Promise.resolve(result).then(resolve),
    ),
  };

  builder.select.mockReturnValue(builder);
  builder.order.mockReturnValue(builder);
  builder.limit.mockReturnValue(builder);
  builder.gte.mockReturnValue(builder);
  builder.lte.mockReturnValue(builder);

  return builder as Builder;
}

beforeEach(() => {
  fromMock.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("productSchema", () => {
  it("aplica os valores padrão e converte números", () => {
    const product = productSchema.parse({
      sku: " AB-1 ",
      nome: " Café ",
      preco: "10.5",
      quant_min: "2",
    });

    expect(product).toMatchObject({
      sku: "AB-1",
      nome: "Café",
      categoria: "",
      unidade: "un",
      status: true,
      quant_min: 2,
    });
  });

  it("rejeita campos obrigatórios e valores inválidos", () => {
    const base = { sku: "A", nome: "B", preco: 1, quant_min: 1 };

    expect(productSchema.safeParse({ ...base, sku: "" }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, nome: "" }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, preco: -1 }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, quant_min: 1.5 }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, unidade: "" }).success).toBe(false);
  });
});

describe("formatação", () => {
  it("formata valores em reais", () => {
    expect(brl(1234.56)).toContain("1.234,56");
    expect(brl(1234.56)).toContain("R$");
  });

  it("mascara CPF completo e preserva entradas inválidas", () => {
    expect(formatCpf("12345678901")).toBe("123.456.789-01");
    expect(formatCpf("123")).toBe("123");
  });

  it("escapa aspas e usa ponto e vírgula no CSV", () => {
    expect(toCsv([['a"b', 2]])).toBe('"a""b";"2"');
  });

  it("baixa CSV com BOM e libera a URL", async () => {
    const OriginalBlob = globalThis.Blob;
    let parts: BlobPart[] = [];
    class TrackingBlob extends OriginalBlob {
      constructor(blobParts?: BlobPart[], options?: BlobPropertyBag) {
        parts = blobParts ?? [];
        super(blobParts, options);
      }
    }
    vi.stubGlobal("Blob", TrackingBlob);

    let blob: Blob | undefined;
    const createObjectURL = vi.fn((value: Blob) => {
      blob = value;
      return "blob:csv";
    });
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    downloadCsv("estoque.csv", [["produto", 1]]);

    expect(createObjectURL).toHaveBeenCalled();
    expect(blob).toBeInstanceOf(TrackingBlob);
    expect(parts[0]).toBe('\ufeff"produto";"1"');
    await expect(readBlob(blob as Blob)).resolves.toBe('"produto";"1"');
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:csv");
    expect(click).toHaveBeenCalled();
  });
});

describe("friendlyError", () => {
  it("traduz todas as chaves de duplicidade conhecidas", () => {
    expect(friendlyError(new Error('duplicate key "produto_sku_key"'))).toBe(
      "Já existe um produto com este SKU.",
    );
    expect(friendlyError(new Error('duplicate key "produto_nome_key"'))).toBe(
      "Já existe um produto com este nome.",
    );
    expect(friendlyError(new Error('duplicate key "funcionario_telefone_key"'))).toBe(
      "Já existe um funcionário com este telefone.",
    );
  });

  it("traduz a violação de chave estrangeira das movimentações", () => {
    expect(friendlyError(new Error("violates foreign key constraint fk_mov_func"))).toBe(
      "Este funcionário tem movimentações registradas e não pode ser excluído.",
    );
  });

  it("aceita objetos com message e usa o valor bruto como fallback", () => {
    expect(friendlyError({ message: "erro customizado" })).toBe("erro customizado");
    expect(friendlyError("erro direto")).toBe("erro direto");
    expect(friendlyError(new Error("duplicado, mas desconhecido"))).toBe(
      "duplicado, mas desconhecido",
    );
  });
});

describe("queries", () => {
  it("carrega produtos ordenados e propaga erro", async () => {
    const ok = makeBuilder({ data: [{ id_produto: 1 }], error: null });
    fromMock.mockReturnValue(ok);

    await expect(productsQuery.queryFn!()).resolves.toEqual([{ id_produto: 1 }]);
    expect(ok.select).toHaveBeenCalledWith("*");
    expect(ok.order).toHaveBeenCalledWith("nome");

    const failed = makeBuilder({ data: null, error: new Error("falha") });
    fromMock.mockReturnValue(failed);
    await expect(productsQuery.queryFn!()).rejects.toThrow("falha");
  });

  it("carrega funcionários ordenados", async () => {
    const builder = makeBuilder({ data: [{ id_funcionario: 2 }], error: null });
    fromMock.mockReturnValue(builder);

    await expect(funcionariosQuery.queryFn!()).resolves.toEqual([{ id_funcionario: 2 }]);
    expect(builder.order).toHaveBeenCalledWith("nome");
  });

  it("monta filtros de data e propaga erro nas movimentações", async () => {
    const builder = makeBuilder({ data: [], error: null });
    fromMock.mockReturnValue(builder);
    const query = movementsQuery("2026-01-01", "2026-01-31");

    expect(query.queryKey).toEqual(["movimentacoes", "2026-01-01", "2026-01-31"]);
    await query.queryFn!();

    expect(builder.order).toHaveBeenCalledWith("datamov", { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(1000);
    expect(builder.gte).toHaveBeenCalledWith(
      "datamov",
      new Date("2026-01-01T00:00:00").toISOString(),
    );
    expect(builder.lte).toHaveBeenCalledWith(
      "datamov",
      new Date("2026-01-31T23:59:59").toISOString(),
    );

    const failed = makeBuilder({ data: null, error: new Error("falha") });
    fromMock.mockReturnValue(failed);
    await expect(movementsQuery().queryFn!()).rejects.toThrow("falha");
  });
});
