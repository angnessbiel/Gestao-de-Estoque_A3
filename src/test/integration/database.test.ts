import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.ESTOCA_TEST_DATABASE_URL;
const describeIntegration = url ? describe : describe.skip;

function lerSql(nome: string): string {
  return readFileSync(resolve(process.cwd(), "supabase", nome), "utf8");
}

function paraSchema(conteudo: string, nomeSchema: string): string {
  return conteudo.replaceAll("public.", `${nomeSchema}.`);
}

describeIntegration("integração com PostgreSQL real", () => {
  let sql: postgres.Sql;
  let schema: string;

  beforeAll(async () => {
    if (!url) return;

    sql = postgres(url, { max: 1, onnotice: () => {} });
    schema = `estoca_test_${randomBytes(5).toString("hex")}`;

    // As policies do schema usam o papel "authenticated" do Supabase.
    await sql.unsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          CREATE ROLE authenticated NOLOGIN;
        END IF;
      END
      $$;
      GRANT authenticated TO CURRENT_USER;
    `);

    await sql`CREATE SCHEMA ${sql(schema)}`;
    await sql.unsafe(paraSchema(lerSql("schema.sql"), schema));

    await sql`GRANT USAGE ON SCHEMA ${sql(schema)} TO authenticated`;
    await sql`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${sql(schema)} TO authenticated`;
    await sql`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ${sql(schema)} TO authenticated`;

    await sql.unsafe(paraSchema(lerSql("seed.sql"), schema));
  });

  afterAll(async () => {
    if (!sql) return;
    await sql`RESET ROLE`;
    await sql`DROP SCHEMA IF EXISTS ${sql(schema)} CASCADE`;
    await sql.end();
  });

  async function saldo(idProduto: number): Promise<number> {
    const [linha] = await sql`
      SELECT quantidade::int AS quantidade
      FROM ${sql(schema)}.produto
      WHERE id_produto = ${idProduto}
    `;
    return Number(linha?.quantidade);
  }

  it("aplica o seed e os saldos calculados pelos gatilhos", async () => {
    const produtos = await sql`
      SELECT sku, quantidade::int AS quantidade
      FROM ${sql(schema)}.produto
      WHERE sku IN ('CAN-001', 'PAP-002', 'DET-003', 'LUV-004')
      ORDER BY sku
    `;
    const saldos = Object.fromEntries(produtos.map((p) => [p.sku, Number(p.quantidade)]));

    expect(saldos).toEqual({
      "CAN-001": 15,
      "DET-003": 35,
      "LUV-004": 30,
      "PAP-002": 4,
    });

    await sql.unsafe(paraSchema(lerSql("seed.sql"), schema));
    const [total] = await sql`
      SELECT count(*)::int AS total FROM ${sql(schema)}.movimentacao
    `;
    expect(Number(total?.total)).toBe(8);
  });

  it("zera o saldo na criação e só o altera por movimentação", async () => {
    const [funcionario] = await sql`
      SELECT id_funcionario::int AS id
      FROM ${sql(schema)}.funcionario
      WHERE cpf = '11111111111'
    `;
    const funcionarioId = Number(funcionario?.id);

    const [produto] = await sql`
      INSERT INTO ${sql(schema)}.produto (sku, nome, preco, quantidade, created_by)
      VALUES ('INT-001', 'Produto de integração', 10, 999, ${funcionarioId})
      RETURNING id_produto::int AS id, quantidade
    `;
    const idProduto = Number(produto?.id);
    expect(Number(produto?.quantidade)).toBe(0);

    await sql`
      INSERT INTO ${sql(schema)}.movimentacao
        (id_produto, id_funcionario, tipo, quantidade, fornecedor)
      VALUES
        (${idProduto}, ${funcionarioId}, 'entrada', 10, 'Fornecedor teste')
    `;
    expect(await saldo(idProduto)).toBe(10);

    // Coloca um marco antigo com os gatilhos temporariamente desligados.
    await sql`ALTER TABLE ${sql(schema)}.produto DISABLE TRIGGER USER`;
    try {
      await sql`
        UPDATE ${sql(schema)}.produto
        SET updated_at = TIMESTAMPTZ '2000-01-01 00:00:00+00'
        WHERE id_produto = ${idProduto}
      `;
    } finally {
      await sql`ALTER TABLE ${sql(schema)}.produto ENABLE TRIGGER USER`;
    }

    const [antes] = await sql`
      SELECT updated_at FROM ${sql(schema)}.produto WHERE id_produto = ${idProduto}
    `;
    expect(new Date(String(antes?.updated_at)).getUTCFullYear()).toBe(2000);

    await sql`
      UPDATE ${sql(schema)}.produto
      SET quantidade = 500
      WHERE id_produto = ${idProduto}
    `;
    const [depois] = await sql`
      SELECT updated_at FROM ${sql(schema)}.produto WHERE id_produto = ${idProduto}
    `;

    expect(await saldo(idProduto)).toBe(10);
    expect(new Date(String(depois?.updated_at)).getTime()).toBeGreaterThan(
      new Date(String(antes?.updated_at)).getTime(),
    );

    await expect(
      sql`
        INSERT INTO ${sql(schema)}.movimentacao
          (id_produto, id_funcionario, tipo, quantidade)
        VALUES
          (${idProduto}, ${funcionarioId}, 'saida', 11)
      `,
    ).rejects.toThrow(/Estoque insuficiente/);

    await sql`
      INSERT INTO ${sql(schema)}.movimentacao
        (id_produto, id_funcionario, tipo, quantidade, destinatario)
      VALUES
        (${idProduto}, ${funcionarioId}, 'saida', 10, 'Destino teste')
    `;
    expect(await saldo(idProduto)).toBe(0);
  });

  it("aplica CASCADE nas movimentações e SET NULL no relatório", async () => {
    const [produto] = await sql`
      SELECT id_produto::int AS id
      FROM ${sql(schema)}.produto
      WHERE sku = 'INT-001'
    `;
    const idProduto = Number(produto?.id);

    const [movimentacao] = await sql`
      SELECT id_movimentacao::int AS id
      FROM ${sql(schema)}.movimentacao
      WHERE id_produto = ${idProduto}
      ORDER BY id_movimentacao
      LIMIT 1
    `;
    const idMovimentacao = Number(movimentacao?.id);

    const [relatorio] = await sql`
      INSERT INTO ${sql(schema)}.relatorio (tipo, id_movimentacao)
      VALUES ('integração', ${idMovimentacao})
      RETURNING id_relatorio::int AS id
    `;
    const idRelatorio = Number(relatorio?.id);

    await sql`
      DELETE FROM ${sql(schema)}.produto WHERE id_produto = ${idProduto}
    `;

    const [movRestantes] = await sql`
      SELECT count(*)::int AS total
      FROM ${sql(schema)}.movimentacao
      WHERE id_movimentacao = ${idMovimentacao}
    `;
    expect(Number(movRestantes?.total)).toBe(0);

    const [relApos] = await sql`
      SELECT id_movimentacao
      FROM ${sql(schema)}.relatorio
      WHERE id_relatorio = ${idRelatorio}
    `;
    expect(relApos?.id_movimentacao).toBeNull();
  });

  it("mantém o produto quando o funcionário autor é excluído", async () => {
    const [funcionario] = await sql`
      INSERT INTO ${sql(schema)}.funcionario (nome, cpf, funcao)
      VALUES ('Responsável temporário', '33333333333', 'Teste')
      RETURNING id_funcionario::int AS id
    `;
    const idFuncionario = Number(funcionario?.id);

    const [produto] = await sql`
      INSERT INTO ${sql(schema)}.produto (sku, nome, created_by)
      VALUES ('INT-002', 'Produto órfão de teste', ${idFuncionario})
      RETURNING id_produto::int AS id
    `;
    const idProduto = Number(produto?.id);

    await sql`
      DELETE FROM ${sql(schema)}.funcionario
      WHERE id_funcionario = ${idFuncionario}
    `;

    const [autor] = await sql`
      SELECT created_by FROM ${sql(schema)}.produto WHERE id_produto = ${idProduto}
    `;
    expect(autor?.created_by).toBeNull();
  });

  it("impõe UNIQUE e CHECK diretamente no banco", async () => {
    await expect(
      sql`
        INSERT INTO ${sql(schema)}.funcionario (nome, cpf, funcao)
        VALUES ('CPF repetido', '11111111111', 'Teste')
      `,
    ).rejects.toThrow(/unique/i);

    await expect(
      sql`
        INSERT INTO ${sql(schema)}.produto (sku, nome, preco)
        VALUES ('INT-003', 'Preço negativo', -1)
      `,
    ).rejects.toThrow(/chk_preco|check/i);
  });

  it("aplica as policies de RLS para authenticated", async () => {
    await sql`SET ROLE authenticated`;
    try {
      const produtos = await sql`
        SELECT sku FROM ${sql(schema)}.produto ORDER BY sku
      `;
      expect(produtos.length).toBeGreaterThan(0);

      // Sem policy de UPDATE/DELETE, o RLS não levanta erro: ele não expõe linhas.
      const atualizadas = await sql`
        UPDATE ${sql(schema)}.movimentacao
        SET observacao = 'alterada'
        RETURNING id_movimentacao
      `;
      expect(atualizadas.length).toBe(0);

      const excluidas = await sql`
        DELETE FROM ${sql(schema)}.movimentacao
        RETURNING id_movimentacao
      `;
      expect(excluidas.length).toBe(0);

      const [relatorio] = await sql`
        INSERT INTO ${sql(schema)}.relatorio (tipo)
        VALUES ('leitura-autenticada')
        RETURNING id_relatorio::int AS id
      `;
      expect(Number(relatorio?.id)).toBeGreaterThan(0);
    } finally {
      await sql`RESET ROLE`;
    }
  });
});
