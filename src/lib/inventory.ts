import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Product = Database["public"]["Tables"]["produto"]["Row"];
export type Funcionario = Database["public"]["Tables"]["funcionario"]["Row"];
export type Movement = Database["public"]["Tables"]["movimentacao"]["Row"] & {
  produto: { nome: string; sku: string } | null;
  funcionario: { nome: string } | null;
};

export const productSchema = z.object({
  sku: z.string().trim().min(1, "Informe o SKU").max(50),
  nome: z.string().trim().min(1, "Informe o nome").max(150),
  categoria: z.string().trim().max(100).optional().default(""),
  unidade: z.string().trim().min(1).max(10).default("un"),
  preco: z.coerce.number().min(0, "Valor inválido").max(1e9),
  quant_min: z.coerce.number().int().min(0, "Valor inválido").max(1e9),
  status: z.boolean().default(true),
});

export const funcionarioSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome").max(100),
  cpf: z
    .string()
    .transform((s) => s.replace(/\D/g, ""))
    .pipe(z.string().length(11, "CPF deve ter 11 dígitos")),
  telefone: z
    .string()
    .trim()
    .max(15, "Telefone muito longo")
    .optional()
    .transform((s) => s || null),
  funcao: z.string().trim().min(1, "Informe a função").max(50),
});

export const movementSchema = z.object({
  id_produto: z.coerce.number().int().positive("Selecione um produto"),
  id_funcionario: z.coerce.number().int().positive("Selecione o funcionário"),
  tipo: z.enum(["entrada", "saida"]),
  quantidade: z.coerce.number().int().positive("Quantidade deve ser maior que zero").max(1e9),
  fornecedor: z
    .string()
    .trim()
    .max(150)
    .optional()
    .transform((v) => v || null),
  destinatario: z
    .string()
    .trim()
    .max(150)
    .optional()
    .transform((v) => v || null),
  observacao: z.string().trim().max(300).optional().default(""),
});

/** Estoque baixo: quantidade igual ou abaixo do mínimo definido. */
export function stockStatus(
  p: Pick<Product, "quantidade" | "quant_min">,
): "zerado" | "baixo" | "ok" {
  if (p.quantidade === 0) return "zerado";
  if (p.quantidade <= p.quant_min) return "baixo";
  return "ok";
}

export function stockValue(p: Pick<Product, "quantidade" | "preco">) {
  return Math.round(p.quantidade * Number(p.preco) * 100) / 100;
}

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const formatCpf = (cpf: string) =>
  cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");

export const productsQuery = queryOptions({
  queryKey: ["produtos"],
  queryFn: async () => {
    const { data, error } = await supabase.from("produto").select("*").order("nome");
    if (error) throw error;
    return data;
  },
});

export const funcionariosQuery = queryOptions({
  queryKey: ["funcionarios"],
  queryFn: async () => {
    const { data, error } = await supabase.from("funcionario").select("*").order("nome");
    if (error) throw error;
    return data;
  },
});

export const movementsQuery = (from?: string, to?: string) =>
  queryOptions({
    queryKey: ["movimentacoes", from ?? "", to ?? ""],
    queryFn: async () => {
      let q = supabase
        .from("movimentacao")
        .select("*, produto(nome, sku), funcionario(nome)")
        .order("datamov", { ascending: false })
        .limit(1000);
      if (from) q = q.gte("datamov", new Date(from + "T00:00:00").toISOString());
      if (to) q = q.lte("datamov", new Date(to + "T23:59:59").toISOString());
      const { data, error } = await q;
      if (error) throw error;
      return data as Movement[];
    },
  });

export function toCsv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const blob = new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const duplicateMessages: Record<string, string> = {
  produto_sku_key: "Já existe um produto com este SKU.",
  produto_nome_key: "Já existe um produto com este nome.",
  funcionario_cpf_key: "Já existe um funcionário com este CPF.",
  funcionario_telefone_key: "Já existe um funcionário com este telefone.",
};

export function friendlyError(e: unknown) {
  const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  if (msg.includes("duplicate key")) {
    const key = Object.keys(duplicateMessages).find((k) => msg.includes(k));
    if (key) return duplicateMessages[key];
  }
  if (msg.includes("fk_mov_func"))
    return "Este funcionário tem movimentações registradas e não pode ser excluído.";
  return msg;
}
