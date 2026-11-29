export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      funcionario: {
        Row: {
          cpf: string;
          funcao: string;
          id_funcionario: number;
          login: string | null;
          nome: string;
          telefone: string | null;
        };
        Insert: {
          cpf: string;
          funcao: string;
          id_funcionario?: number;
          login?: string | null;
          nome: string;
          telefone?: string | null;
        };
        Update: {
          cpf?: string;
          funcao?: string;
          id_funcionario?: number;
          login?: string | null;
          nome?: string;
          telefone?: string | null;
        };
        Relationships: [];
      };
      produto: {
        Row: {
          categoria: string | null;
          created_at: string;
          created_by: number | null;
          id_produto: number;
          nome: string;
          preco: number;
          quant_min: number;
          quantidade: number;
          sku: string;
          status: boolean;
          unidade: string;
          updated_at: string;
        };
        Insert: {
          categoria?: string | null;
          created_at?: string;
          created_by?: number | null;
          id_produto?: number;
          nome: string;
          preco?: number;
          quant_min?: number;
          quantidade?: number;
          sku: string;
          status?: boolean;
          unidade?: string;
          updated_at?: string;
        };
        Update: {
          categoria?: string | null;
          created_at?: string;
          created_by?: number | null;
          id_produto?: number;
          nome?: string;
          preco?: number;
          quant_min?: number;
          quantidade?: number;
          sku?: string;
          status?: boolean;
          unidade?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fk_produto_func";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "funcionario";
            referencedColumns: ["id_funcionario"];
          },
        ];
      };
      movimentacao: {
        Row: {
          datamov: string;
          destinatario: string | null;
          fornecedor: string | null;
          id_funcionario: number;
          id_movimentacao: number;
          id_produto: number;
          observacao: string | null;
          quantidade: number;
          tipo: Database["public"]["Enums"]["tipo_movimentacao"];
        };
        Insert: {
          datamov?: string;
          destinatario?: string | null;
          fornecedor?: string | null;
          id_funcionario: number;
          id_movimentacao?: number;
          id_produto: number;
          observacao?: string | null;
          quantidade: number;
          tipo: Database["public"]["Enums"]["tipo_movimentacao"];
        };
        Update: {
          datamov?: string;
          destinatario?: string | null;
          fornecedor?: string | null;
          id_funcionario?: number;
          id_movimentacao?: number;
          id_produto?: number;
          observacao?: string | null;
          quantidade?: number;
          tipo?: Database["public"]["Enums"]["tipo_movimentacao"];
        };
        Relationships: [
          {
            foreignKeyName: "fk_mov_produto";
            columns: ["id_produto"];
            isOneToOne: false;
            referencedRelation: "produto";
            referencedColumns: ["id_produto"];
          },
          {
            foreignKeyName: "fk_mov_func";
            columns: ["id_funcionario"];
            isOneToOne: false;
            referencedRelation: "funcionario";
            referencedColumns: ["id_funcionario"];
          },
        ];
      };
      relatorio: {
        Row: {
          datarel: string;
          detalhes: string | null;
          id_movimentacao: number | null;
          id_relatorio: number;
          tipo: string;
        };
        Insert: {
          datarel?: string;
          detalhes?: string | null;
          id_movimentacao?: number | null;
          id_relatorio?: number;
          tipo: string;
        };
        Update: {
          datarel?: string;
          detalhes?: string | null;
          id_movimentacao?: number | null;
          id_relatorio?: number;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fk_relatorio_mov";
            columns: ["id_movimentacao"];
            isOneToOne: false;
            referencedRelation: "movimentacao";
            referencedColumns: ["id_movimentacao"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      tipo_movimentacao: "entrada" | "saida";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      tipo_movimentacao: ["entrada", "saida"],
    },
  },
} as const;
