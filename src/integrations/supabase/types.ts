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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          id: string
          performed_by: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          id?: string
          performed_by: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          id?: string
          performed_by?: string
          target_user_id?: string | null
        }
        Relationships: []
      }
      convergence_cycles: {
        Row: {
          actual: number | null
          cycle: number
          diverged: boolean
          events: Json | null
          expected: number | null
          id: string
          run_id: string
        }
        ComputedFields: never
        Insert: {
          actual?: number | null
          cycle: number
          diverged?: boolean
          events?: Json | null
          expected?: number | null
          id?: string
          run_id: string
        }
        Update: {
          actual?: number | null
          cycle?: number
          diverged?: boolean
          events?: Json | null
          expected?: number | null
          id?: string
          run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "convergence_cycles_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "convergence_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      convergence_explanations: {
        Row: {
          content: string
          created_at: string
          id: string
          kind: string
          model: string
          run_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          kind?: string
          model: string
          run_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          model?: string
          run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "convergence_explanations_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "convergence_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      convergence_report_settings: {
        Row: {
          app_url: string | null
          enabled: boolean
          frequency: string
          id: number
          include_mismatches: boolean
          include_pass_rate: boolean
          include_recent_runs: boolean
          last_error: string | null
          last_sent_at: string | null
          recipients: string[]
          send_hour_utc: number
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          app_url?: string | null
          enabled?: boolean
          frequency?: string
          id?: number
          include_mismatches?: boolean
          include_pass_rate?: boolean
          include_recent_runs?: boolean
          last_error?: string | null
          last_sent_at?: string | null
          recipients?: string[]
          send_hour_utc?: number
          updated_at?: string
          weekday?: number
        }
        Update: {
          app_url?: string | null
          enabled?: boolean
          frequency?: string
          id?: number
          include_mismatches?: boolean
          include_pass_rate?: boolean
          include_recent_runs?: boolean
          last_error?: string | null
          last_sent_at?: string | null
          recipients?: string[]
          send_hour_utc?: number
          updated_at?: string
          weekday?: number
        }
        Relationships: []
      }
      convergence_runs: {
        Row: {
          branch: string | null
          ci_run_url: string | null
          commit_sha: string | null
          created_at: string
          failed_cycles: number
          id: string
          raw: Json | null
          run_label: string
          status: string
          summary_html_url: string | null
          total_cycles: number
        }
        ComputedFields: never
        Insert: {
          branch?: string | null
          ci_run_url?: string | null
          commit_sha?: string | null
          created_at?: string
          failed_cycles?: number
          id?: string
          raw?: Json | null
          run_label: string
          status: string
          summary_html_url?: string | null
          total_cycles?: number
        }
        Update: {
          branch?: string | null
          ci_run_url?: string | null
          commit_sha?: string | null
          created_at?: string
          failed_cycles?: number
          id?: string
          raw?: Json | null
          run_label?: string
          status?: string
          summary_html_url?: string | null
          total_cycles?: number
        }
        Relationships: []
      }
      notification_history: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          metadata: Json | null
          notification_type: string
          recipient: string
          status: string
          transfer_id: string
          transfer_number: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          metadata?: Json | null
          notification_type: string
          recipient: string
          status: string
          transfer_id: string
          transfer_number: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          metadata?: Json | null
          notification_type?: string
          recipient?: string
          status?: string
          transfer_id?: string
          transfer_number?: string
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_plans: {
        Row: {
          auto_convert: boolean
          description: string
          duration_months: number | null
          enabled: boolean
          exchange_rate: number | null
          id: string
          name: string
          pkr_price: number
          terms: string
          updated_at: string
          usd_price: number | null
        }
        ComputedFields: never
        Insert: {
          auto_convert?: boolean
          description: string
          duration_months?: number | null
          enabled?: boolean
          exchange_rate?: number | null
          id: string
          name: string
          pkr_price: number
          terms?: string
          updated_at?: string
          usd_price?: number | null
        }
        Update: {
          auto_convert?: boolean
          description?: string
          duration_months?: number | null
          enabled?: boolean
          exchange_rate?: number | null
          id?: string
          name?: string
          pkr_price?: number
          terms?: string
          updated_at?: string
          usd_price?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          must_change_password: boolean
          phone: string | null
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          must_change_password?: boolean
          phone?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          must_change_password?: boolean
          phone?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      promotion_displays: {
        Row: {
          clicked: boolean
          created_at: string
          display_id: string
          promotion_id: string
          store_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clicked?: boolean
          created_at?: string
          display_id: string
          promotion_id: string
          store_id: string
          user_id: string
        }
        Update: {
          clicked?: boolean
          created_at?: string
          display_id?: string
          promotion_id?: string
          store_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotion_displays_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "store_promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      software_products: {
        Row: {
          access_days: number | null
          category: string
          created_at: string
          currency: string
          delivery: string
          description: string
          id: string
          name: string
          price: number | null
          published: boolean
          terms: string
        }
        ComputedFields: never
        Insert: {
          access_days?: number | null
          category?: string
          created_at?: string
          currency?: string
          delivery?: string
          description?: string
          id?: string
          name: string
          price?: number | null
          published?: boolean
          terms?: string
        }
        Update: {
          access_days?: number | null
          category?: string
          created_at?: string
          currency?: string
          delivery?: string
          description?: string
          id?: string
          name?: string
          price?: number | null
          published?: boolean
          terms?: string
        }
        Relationships: []
      }
      software_purchases: {
        Row: {
          access_days: number | null
          amount: number
          created_at: string
          currency: string
          expires_at: string | null
          id: string
          license_key: string | null
          payment_method: string
          payment_reference: string
          product_id: string
          product_name: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          terms: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_days?: number | null
          amount: number
          created_at?: string
          currency: string
          expires_at?: string | null
          id?: string
          license_key?: string | null
          payment_method: string
          payment_reference: string
          product_id: string
          product_name: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          terms?: string
          user_id: string
        }
        Update: {
          access_days?: number | null
          amount?: number
          created_at?: string
          currency?: string
          expires_at?: string | null
          id?: string
          license_key?: string | null
          payment_method?: string
          payment_reference?: string
          product_id?: string
          product_name?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          terms?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "software_purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "software_products"
            referencedColumns: ["id"]
          },
        ]
      }
      software_releases: {
        Row: {
          file_name: string
          file_path: string
          file_size: number
          platform: string
          product_id: string
          sha256: string
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          file_name: string
          file_path: string
          file_size: number
          platform: string
          product_id: string
          sha256: string
          updated_at?: string
          version: string
        }
        Update: {
          file_name?: string
          file_path?: string
          file_size?: number
          platform?: string
          product_id?: string
          sha256?: string
          updated_at?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "software_releases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "software_products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_applications: {
        Row: {
          business_type: string
          country: string
          created_at: string
          currency: string
          email: string
          id: string
          owner_name: string
          payment_method: string
          payment_reference: string
          phone: string
          plan_id: string
          quoted_amount: number
          review_note: string | null
          reviewed_at: string | null
          status: string
          store_id: string | null
          store_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_type?: string
          country: string
          created_at?: string
          currency: string
          email: string
          id?: string
          owner_name: string
          payment_method: string
          payment_reference: string
          phone: string
          plan_id: string
          quoted_amount: number
          review_note?: string | null
          reviewed_at?: string | null
          status?: string
          store_id?: string | null
          store_name: string
          user_id: string
        }
        Update: {
          business_type?: string
          country?: string
          created_at?: string
          currency?: string
          email?: string
          id?: string
          owner_name?: string
          payment_method?: string
          payment_reference?: string
          phone?: string
          plan_id?: string
          quoted_amount?: number
          review_note?: string | null
          reviewed_at?: string | null
          status?: string
          store_id?: string | null
          store_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_applications_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "platform_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_applications_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_credentials: {
        Row: {
          changed_by_user: boolean
          id: string
          issued_password: string | null
          role: string
          store_id: string
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          changed_by_user?: boolean
          id?: string
          issued_password?: string | null
          role?: string
          store_id: string
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          changed_by_user?: boolean
          id?: string
          issued_password?: string | null
          role?: string
          store_id?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_credentials_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_members: {
        Row: {
          created_at: string
          store_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          store_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          store_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_members_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_payment_archive: {
        Row: {
          amount: number
          currency: string
          id: string
          method: string
          note: string | null
          paid_at: string
          period_end: string | null
          period_start: string | null
          reference: string | null
          removed_at: string
          store_name: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          currency: string
          id: string
          method: string
          note?: string | null
          paid_at: string
          period_end?: string | null
          period_start?: string | null
          reference?: string | null
          removed_at?: string
          store_name: string
        }
        Update: {
          amount?: number
          currency?: string
          id?: string
          method?: string
          note?: string | null
          paid_at?: string
          period_end?: string | null
          period_start?: string | null
          reference?: string | null
          removed_at?: string
          store_name?: string
        }
        Relationships: []
      }
      store_payments: {
        Row: {
          amount: number
          id: string
          method: string
          note: string | null
          paid_at: string
          period_end: string | null
          period_start: string | null
          recorded_by: string | null
          reference: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          id?: string
          method: string
          note?: string | null
          paid_at?: string
          period_end?: string | null
          period_start?: string | null
          recorded_by?: string | null
          reference?: string | null
          store_id: string
        }
        Update: {
          amount?: number
          id?: string
          method?: string
          note?: string | null
          paid_at?: string
          period_end?: string | null
          period_start?: string | null
          recorded_by?: string | null
          reference?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_promotions: {
        Row: {
          active: boolean
          audience: string
          button_label: string | null
          button_url: string | null
          click_count: number
          created_at: string
          ends_at: string | null
          id: string
          image_path: string | null
          message: string
          priority: number
          starts_at: string | null
          target_business_types: string[]
          target_plans: string[]
          target_store_ids: string[]
          title: string
          updated_at: string
          video_kind: string
          video_path: string | null
          view_count: number
          youtube_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience?: string
          button_label?: string | null
          button_url?: string | null
          click_count?: number
          created_at?: string
          ends_at?: string | null
          id?: string
          image_path?: string | null
          message?: string
          priority?: number
          starts_at?: string | null
          target_business_types?: string[]
          target_plans?: string[]
          target_store_ids?: string[]
          title: string
          updated_at?: string
          video_kind?: string
          video_path?: string | null
          view_count?: number
          youtube_id?: string | null
        }
        Update: {
          active?: boolean
          audience?: string
          button_label?: string | null
          button_url?: string | null
          click_count?: number
          created_at?: string
          ends_at?: string | null
          id?: string
          image_path?: string | null
          message?: string
          priority?: number
          starts_at?: string | null
          target_business_types?: string[]
          target_plans?: string[]
          target_store_ids?: string[]
          title?: string
          updated_at?: string
          video_kind?: string
          video_path?: string | null
          view_count?: number
          youtube_id?: string | null
        }
        Relationships: []
      }
      stores: {
        Row: {
          accent_color: string
          address: string | null
          business_type: string
          created_at: string
          currency: string
          email: string | null
          fee: number
          grace_days: number
          id: string
          invoice_footer: string
          invoice_terms: string | null
          logo_url: string | null
          modules: NonNullable<Json>
          name: string
          notes: string | null
          owner_name: string | null
          phone: string | null
          plan_type: string
          primary_color: string
          renewal_date: string | null
          status: string
          tagline: string | null
          tax_number: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          address?: string | null
          business_type?: string
          created_at?: string
          currency?: string
          email?: string | null
          fee?: number
          grace_days?: number
          id?: string
          invoice_footer?: string
          invoice_terms?: string | null
          logo_url?: string | null
          modules?: NonNullable<Json>
          name: string
          notes?: string | null
          owner_name?: string | null
          phone?: string | null
          plan_type?: string
          primary_color?: string
          renewal_date?: string | null
          status?: string
          tagline?: string | null
          tax_number?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          accent_color?: string
          address?: string | null
          business_type?: string
          created_at?: string
          currency?: string
          email?: string | null
          fee?: number
          grace_days?: number
          id?: string
          invoice_footer?: string
          invoice_terms?: string | null
          logo_url?: string | null
          modules?: NonNullable<Json>
          name?: string
          notes?: string | null
          owner_name?: string | null
          phone?: string | null
          plan_type?: string
          primary_color?: string
          renewal_date?: string | null
          status?: string
          tagline?: string | null
          tax_number?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      delete_store_records: {
        Args: { _confirm_name: string; _store_id: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_platform_admin: { Args: { _user_id: string }; Returns: boolean }
      my_store_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_store_promotions: {
        Args: Record<PropertyKey, never>
        Returns: {
          button_label: string
          button_url: string
          ends_at: string
          id: string
          image_path: string
          message: string
          priority: number
          starts_at: string
          title: string
          updated_at: string
          video_kind: string
          video_path: string
          youtube_id: string
        }[]
      }
      record_promotion_activity: {
        Args: {
          _display_id: string
          _kind: string
          _promotion_id: string
          _store_id: string
        }
        Returns: boolean
      }
      review_store_application: {
        Args: { _approve: boolean; _id: string; _note: string }
        Returns: string
      }
      save_platform_plan: {
        Args: {
          _auto: boolean
          _description: string
          _enabled: boolean
          _id: string
          _name: string
          _pkr: number
          _rate: number
          _terms: string
          _usd: number
        }
        Returns: undefined
      }
      store_license: { Args: { _store_id: string }; Returns: Json }
      submit_store_application: {
        Args: {
          _business?: string
          _country: string
          _currency: string
          _method: string
          _owner: string
          _phone: string
          _plan: string
          _reference: string
          _store: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "manager" | "cashier" | "stock_keeper"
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
      app_role: ["admin", "manager", "cashier", "stock_keeper"],
    },
  },
} as const
