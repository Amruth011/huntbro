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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      agent_runs: {
        Row: {
          action: string
          agent: string
          created_at: string
          duration_ms: number | null
          error: string | null
          id: string
          input: Json | null
          output: Json | null
          status: string
          user_id: string
        }
        Insert: {
          action: string
          agent: string
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          input?: Json | null
          output?: Json | null
          status?: string
          user_id: string
        }
        Update: {
          action?: string
          agent?: string
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          input?: Json | null
          output?: Json | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage_daily: {
        Row: {
          count: number
          day: string
          kind: string
          user_id: string
        }
        Insert: {
          count?: number
          day?: string
          kind: string
          user_id: string
        }
        Update: {
          count?: number
          day?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      email_suggestions: {
        Row: {
          created_at: string
          detected_kind: string
          gmail_msg_id: string
          id: string
          job_id: string | null
          received_at: string
          sender: string
          sender_domain: string | null
          snippet: string | null
          status: string
          subject: string | null
          suggested_event: Json | null
          suggested_status: string | null
          thread_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          detected_kind: string
          gmail_msg_id: string
          id?: string
          job_id?: string | null
          received_at: string
          sender: string
          sender_domain?: string | null
          snippet?: string | null
          status?: string
          subject?: string | null
          suggested_event?: Json | null
          suggested_status?: string | null
          thread_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detected_kind?: string
          gmail_msg_id?: string
          id?: string
          job_id?: string | null
          received_at?: string
          sender?: string
          sender_domain?: string | null
          snippet?: string | null
          status?: string
          subject?: string | null
          suggested_event?: Json | null
          suggested_status?: string | null
          thread_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_suggestions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      gmail_connections: {
        Row: {
          access_token: string
          created_at: string
          email: string
          expires_at: string
          last_history_id: string | null
          last_sync_at: string | null
          refresh_token: string
          scope: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token: string
          created_at?: string
          email: string
          expires_at: string
          last_history_id?: string | null
          last_sync_at?: string | null
          refresh_token: string
          scope?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          email?: string
          expires_at?: string
          last_history_id?: string | null
          last_sync_at?: string | null
          refresh_token?: string
          scope?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      job_events: {
        Row: {
          body: string | null
          created_at: string
          id: string
          job_id: string
          kind: string
          occurred_at: string
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          job_id: string
          kind?: string
          occurred_at?: string
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          job_id?: string
          kind?: string
          occurred_at?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          applied_date: string
          company: string
          cover_letter_id: string | null
          cover_letter_version: string | null
          created_at: string
          ctc_currency: string | null
          ctc_period: string
          expected_ctc: number | null
          expected_ctc_max: number | null
          id: string
          jd_file_name: string | null
          jd_file_path: string | null
          jd_text: string | null
          job_type: string | null
          legacy_owner_email: string | null
          level: string | null
          location: string | null
          notes: string | null
          offered_ctc: number | null
          offered_ctc_max: number | null
          resume_id: string | null
          resume_version: string | null
          role: string
          source: string | null
          status: string
          updated_at: string
          url: string | null
          user_id: string
          work_mode: string | null
        }
        Insert: {
          applied_date?: string
          company: string
          cover_letter_id?: string | null
          cover_letter_version?: string | null
          created_at?: string
          ctc_currency?: string | null
          ctc_period?: string
          expected_ctc?: number | null
          expected_ctc_max?: number | null
          id?: string
          jd_file_name?: string | null
          jd_file_path?: string | null
          jd_text?: string | null
          job_type?: string | null
          legacy_owner_email?: string | null
          level?: string | null
          location?: string | null
          notes?: string | null
          offered_ctc?: number | null
          offered_ctc_max?: number | null
          resume_id?: string | null
          resume_version?: string | null
          role: string
          source?: string | null
          status?: string
          updated_at?: string
          url?: string | null
          user_id: string
          work_mode?: string | null
        }
        Update: {
          applied_date?: string
          company?: string
          cover_letter_id?: string | null
          cover_letter_version?: string | null
          created_at?: string
          ctc_currency?: string | null
          ctc_period?: string
          expected_ctc?: number | null
          expected_ctc_max?: number | null
          id?: string
          jd_file_name?: string | null
          jd_file_path?: string | null
          jd_text?: string | null
          job_type?: string | null
          legacy_owner_email?: string | null
          level?: string | null
          location?: string | null
          notes?: string | null
          offered_ctc?: number | null
          offered_ctc_max?: number | null
          resume_id?: string | null
          resume_version?: string | null
          role?: string
          source?: string | null
          status?: string
          updated_at?: string
          url?: string | null
          user_id?: string
          work_mode?: string | null
        }
        Relationships: []
      }
      message_templates: {
        Row: {
          body: string
          channel: string
          created_at: string
          id: string
          name: string
          purpose: string | null
          subject: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          body: string
          channel?: string
          created_at?: string
          id?: string
          name: string
          purpose?: string | null
          subject?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          id?: string
          name?: string
          purpose?: string | null
          subject?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          body: string | null
          id: string
          kind: string
          read_at: string | null
          ref_id: string
          ref_stamp: string
          sent_at: string
          title: string | null
          url: string | null
          user_id: string
        }
        Insert: {
          body?: string | null
          id?: string
          kind: string
          read_at?: string | null
          ref_id: string
          ref_stamp?: string
          sent_at?: string
          title?: string | null
          url?: string | null
          user_id: string
        }
        Update: {
          body?: string | null
          id?: string
          kind?: string
          read_at?: string | null
          ref_id?: string
          ref_stamp?: string
          sent_at?: string
          title?: string | null
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      outreach_log: {
        Row: {
          channel: string
          company: string
          created_at: string
          id: string
          message: string | null
          notes: string | null
          purpose: string | null
          recipient_name: string | null
          recipient_title: string | null
          reply_at: string | null
          sent_at: string
          status: string
          subject: string | null
          target_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          channel?: string
          company: string
          created_at?: string
          id?: string
          message?: string | null
          notes?: string | null
          purpose?: string | null
          recipient_name?: string | null
          recipient_title?: string | null
          reply_at?: string | null
          sent_at?: string
          status?: string
          subject?: string | null
          target_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          company?: string
          created_at?: string
          id?: string
          message?: string | null
          notes?: string | null
          purpose?: string | null
          recipient_name?: string | null
          recipient_title?: string | null
          reply_at?: string | null
          sent_at?: string
          status?: string
          subject?: string | null
          target_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outreach_log_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "outreach_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_targets: {
        Row: {
          company: string
          company_type: string | null
          contact_name: string | null
          contact_role: string | null
          contact_title: string | null
          created_at: string
          email: string | null
          id: string
          job_portal_url: string | null
          linkedin_url: string | null
          location: string | null
          notes: string | null
          priority: string
          status: string
          target_role: string | null
          updated_at: string
          user_id: string
          website: string | null
        }
        Insert: {
          company: string
          company_type?: string | null
          contact_name?: string | null
          contact_role?: string | null
          contact_title?: string | null
          created_at?: string
          email?: string | null
          id?: string
          job_portal_url?: string | null
          linkedin_url?: string | null
          location?: string | null
          notes?: string | null
          priority?: string
          status?: string
          target_role?: string | null
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          company?: string
          company_type?: string | null
          contact_name?: string | null
          contact_role?: string | null
          contact_title?: string | null
          created_at?: string
          email?: string | null
          id?: string
          job_portal_url?: string | null
          linkedin_url?: string | null
          location?: string | null
          notes?: string | null
          priority?: string
          status?: string
          target_role?: string | null
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      resumes: {
        Row: {
          content_text: string | null
          created_at: string
          file_name: string | null
          file_path: string | null
          id: string
          kind: string
          legacy_owner_email: string | null
          link_url: string | null
          name: string
          notes: string | null
          source_type: string
          user_id: string
        }
        Insert: {
          content_text?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          legacy_owner_email?: string | null
          link_url?: string | null
          name: string
          notes?: string | null
          source_type?: string
          user_id: string
        }
        Update: {
          content_text?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          legacy_owner_email?: string | null
          link_url?: string | null
          name?: string
          notes?: string | null
          source_type?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_jobs: {
        Row: {
          company: string | null
          created_at: string
          deadline_at: string | null
          id: string
          legacy_owner_email: string | null
          notes: string | null
          priority: string
          reminder_at: string | null
          status: string
          title: string
          updated_at: string
          url: string | null
          user_id: string
        }
        Insert: {
          company?: string | null
          created_at?: string
          deadline_at?: string | null
          id?: string
          legacy_owner_email?: string | null
          notes?: string | null
          priority?: string
          reminder_at?: string | null
          status?: string
          title: string
          updated_at?: string
          url?: string | null
          user_id: string
        }
        Update: {
          company?: string | null
          created_at?: string
          deadline_at?: string | null
          id?: string
          legacy_owner_email?: string | null
          notes?: string | null
          priority?: string
          reminder_at?: string | null
          status?: string
          title?: string
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bump_ai_usage: {
        Args: { _kind: string; _limit: number; _user_id: string }
        Returns: {
          allowed: boolean
          current_count: number
          daily_limit: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
