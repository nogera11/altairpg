export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      anulaciones: {
        Row: {
          anulado_por: string
          cliente_nombre: string
          created_at: string
          id: string
          monto: number
          motivo: string
          original: NonNullable<Json>
          propietario_id: string | null
          registro_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          anulado_por: string
          cliente_nombre: string
          created_at?: string
          id?: string
          monto: number
          motivo: string
          original: NonNullable<Json>
          propietario_id?: string | null
          registro_id: string
          tipo: string
        }
        Update: {
          anulado_por?: string
          cliente_nombre?: string
          created_at?: string
          id?: string
          monto?: number
          motivo?: string
          original?: NonNullable<Json>
          propietario_id?: string | null
          registro_id?: string
          tipo?: string
        }
        Relationships: []
      }
      aportes_capital: {
        Row: {
          creado_por: string
          created_at: string
          fecha: string
          id: string
          monto: number
          ruta_id: string
        }
        ComputedFields: never
        Insert: {
          creado_por?: string
          created_at?: string
          fecha: string
          id?: string
          monto: number
          ruta_id: string
        }
        Update: {
          creado_por?: string
          created_at?: string
          fecha?: string
          id?: string
          monto?: number
          ruta_id?: string
        }
        Relationships: []
      }
      clientes: {
        Row: {
          created_at: string
          created_by: string | null
          direccion: string
          fecha_nacimiento: string | null
          id: string
          identificacion_path: string | null
          latitud: number | null
          longitud: number | null
          nombre: string
          telefono: string
          tipo_negocio: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          direccion?: string
          fecha_nacimiento?: string | null
          id?: string
          identificacion_path?: string | null
          latitud?: number | null
          longitud?: number | null
          nombre: string
          telefono?: string
          tipo_negocio?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          direccion?: string
          fecha_nacimiento?: string | null
          id?: string
          identificacion_path?: string | null
          latitud?: number | null
          longitud?: number | null
          nombre?: string
          telefono?: string
          tipo_negocio?: string
        }
        Relationships: []
      }
      cobrador_permisos: {
        Row: {
          anular_registros: boolean
          crear_prestamos: boolean
          registrar_abonos: boolean
          updated_at: string
          updated_by: string | null
          user_id: string
          ver_reportes: boolean
        }
        ComputedFields: never
        Insert: {
          anular_registros?: boolean
          crear_prestamos?: boolean
          registrar_abonos?: boolean
          updated_at?: string
          updated_by?: string | null
          user_id: string
          ver_reportes?: boolean
        }
        Update: {
          anular_registros?: boolean
          crear_prestamos?: boolean
          registrar_abonos?: boolean
          updated_at?: string
          updated_by?: string | null
          user_id?: string
          ver_reportes?: boolean
        }
        Relationships: []
      }
      comentarios_cobro: {
        Row: {
          calificacion: number
          cliente_id: string
          cobrador_id: string
          created_at: string
          etiqueta_calificacion: string
          id: string
          mensaje_generado: string
          prestamo_id: string
          situacion: string
        }
        ComputedFields: never
        Insert: {
          calificacion: number
          cliente_id: string
          cobrador_id?: string
          created_at?: string
          etiqueta_calificacion?: string
          id?: string
          mensaje_generado: string
          prestamo_id: string
          situacion: string
        }
        Update: {
          calificacion?: number
          cliente_id?: string
          cobrador_id?: string
          created_at?: string
          etiqueta_calificacion?: string
          id?: string
          mensaje_generado?: string
          prestamo_id?: string
          situacion?: string
        }
        Relationships: [
          {
            foreignKeyName: "comentarios_cobro_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comentarios_cobro_prestamo_id_fkey"
            columns: ["prestamo_id"]
            isOneToOne: false
            referencedRelation: "prestamos"
            referencedColumns: ["id"]
          },
        ]
      }
      pagos: {
        Row: {
          cobrador_id: string | null
          created_at: string
          id: string
          monto: number
          prestamo_id: string
        }
        ComputedFields: never
        Insert: {
          cobrador_id?: string | null
          created_at?: string
          id?: string
          monto: number
          prestamo_id: string
        }
        Update: {
          cobrador_id?: string | null
          created_at?: string
          id?: string
          monto?: number
          prestamo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pagos_prestamo_id_fkey"
            columns: ["prestamo_id"]
            isOneToOne: false
            referencedRelation: "prestamos"
            referencedColumns: ["id"]
          },
        ]
      }
      prestamos: {
        Row: {
          cliente_id: string
          created_at: string
          created_by: string | null
          cuota_diaria: number
          fecha_inicio: string
          id: string
          interes: number
          monto: number
          plazo_dias: number
          total: number
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          created_at?: string
          created_by?: string | null
          cuota_diaria: number
          fecha_inicio?: string
          id?: string
          interes?: number
          monto: number
          plazo_dias: number
          total: number
        }
        Update: {
          cliente_id?: string
          created_at?: string
          created_by?: string | null
          cuota_diaria?: number
          fecha_inicio?: string
          id?: string
          interes?: number
          monto?: number
          plazo_dias?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "prestamos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          nombre?: string
        }
        Update: {
          created_at?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_by: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      anular_registro: {
        Args: { _motivo: string; _registro_id: string; _tipo: string }
        Returns: string
      }
      consultar_caja_ruta: {
        Args: {
          _fecha: string
          _fin: string
          _inicio: string
          _ruta_id: string
        }
        Returns: Json
      }
      consultar_historico_caja: {
        Args: {
          _desde: string
          _hasta: string
          _ruta_id: string
          _zona: string
        }
        Returns: {
          abonos: number
          caja_anterior: number
          capital: number
          desembolsos: number
          fecha: string
          ingresos: number
          retiros: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_worker_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      is_managed_by: {
        Args: { _manager_id: string; _worker_id: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "cobrador" | "admin_ruta"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "cobrador", "admin_ruta"],
    },
  },
} as const
