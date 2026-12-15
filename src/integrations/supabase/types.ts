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
      approval_decisions: {
        Row: {
          action: string
          approval_id: string
          comment: string
          created_at: string
          id: string
          level: number
          round: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          approval_id: string
          comment?: string
          created_at?: string
          id?: string
          level: number
          round: number
          user_id: string
        }
        Update: {
          action?: string
          approval_id?: string
          comment?: string
          created_at?: string
          id?: string
          level?: number
          round?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_decisions_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "receipt_approvals"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_hierarchies: {
        Row: {
          approver_user_ids: string[] | null
          id: string
          plant_id: string
          posting_kind: string
          posting_mode: string
          receipt_type: string
          role_ids: string[]
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          approver_user_ids?: string[] | null
          id?: string
          plant_id: string
          posting_kind?: string
          posting_mode?: string
          receipt_type: string
          role_ids: string[]
          updated_at?: string
          updated_by: string
        }
        Update: {
          approver_user_ids?: string[] | null
          id?: string
          plant_id?: string
          posting_kind?: string
          posting_mode?: string
          receipt_type?: string
          role_ids?: string[]
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_hierarchies_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_posting_configs: {
        Row: {
          automatic_enabled: boolean
          hierarchy_id: string
          kind: string
          manual_enabled: boolean
          mode: string
        }
        ComputedFields: never
        Insert: {
          automatic_enabled?: boolean
          hierarchy_id: string
          kind: string
          manual_enabled?: boolean
          mode: string
        }
        Update: {
          automatic_enabled?: boolean
          hierarchy_id?: string
          kind?: string
          manual_enabled?: boolean
          mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_posting_configs_hierarchy_id_fkey"
            columns: ["hierarchy_id"]
            isOneToOne: false
            referencedRelation: "approval_hierarchies"
            referencedColumns: ["id"]
          },
        ]
      }
      dmr_approval_plant_checks: {
        Row: {
          actor_id: string
          expires_at: string
          gate_id: string
          plant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          expires_at: string
          gate_id: string
          plant_id: string
        }
        Update: {
          actor_id?: string
          expires_at?: string
          gate_id?: string
          plant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dmr_approval_plant_checks_gate_id_fkey"
            columns: ["gate_id"]
            isOneToOne: false
            referencedRelation: "receipt_records"
            referencedColumns: ["gate_id"]
          },
          {
            foreignKeyName: "dmr_approval_plant_checks_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      dmr_invoice_attachments: {
        Row: {
          created_at: string
          file_name: string
          gate_id: string | null
          id: string
          linked_at: string | null
          mime_type: string
          object_path: string
          receipt_type: string
          size_bytes: number
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          gate_id?: string | null
          id?: string
          linked_at?: string | null
          mime_type: string
          object_path: string
          receipt_type?: string
          size_bytes: number
          uploaded_by?: string
        }
        Update: {
          created_at?: string
          file_name?: string
          gate_id?: string | null
          id?: string
          linked_at?: string | null
          mime_type?: string
          object_path?: string
          receipt_type?: string
          size_bytes?: number
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "dmr_invoice_attachments_gate_id_fkey"
            columns: ["gate_id"]
            isOneToOne: false
            referencedRelation: "receipt_records"
            referencedColumns: ["gate_id"]
          },
        ]
      }
      dmr_registration_previews: {
        Row: {
          actor_id: string
          created_at: string
          expires_at: string
          gate_ids: string[]
          id: string
          registered_ids: string[] | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          expires_at?: string
          gate_ids: string[]
          id?: string
          registered_ids?: string[] | null
        }
        Update: {
          actor_id?: string
          created_at?: string
          expires_at?: string
          gate_ids?: string[]
          id?: string
          registered_ids?: string[] | null
        }
        Relationships: []
      }
      llm_credentials: {
        Row: {
          created_at: string
          encrypted_key: string
          id: string
          provider: string
          setting_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encrypted_key: string
          id?: string
          provider: string
          setting_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          encrypted_key?: string
          id?: string
          provider?: string
          setting_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "llm_credentials_setting_id_fkey"
            columns: ["setting_id"]
            isOneToOne: false
            referencedRelation: "llm_settings"
            referencedColumns: ["id"]
          },
        ]
      }
      llm_settings: {
        Row: {
          confidence_threshold: number
          created_at: string
          extraction_instructions: string
          highlight_low_confidence: boolean
          id: string
          model: string
          provider: string
          setting_key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          confidence_threshold?: number
          created_at?: string
          extraction_instructions?: string
          highlight_low_confidence?: boolean
          id?: string
          model?: string
          provider?: string
          setting_key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          confidence_threshold?: number
          created_at?: string
          extraction_instructions?: string
          highlight_low_confidence?: boolean
          id?: string
          model?: string
          provider?: string
          setting_key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      plants: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          name: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          name?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          contact: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          email: string
          id: string
          last_login_at: string | null
          name: string
          sap_user_id: string
          status: string
          updated_at: string
          updated_by: string | null
          user_code: string
        }
        ComputedFields: never
        Insert: {
          contact?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email: string
          id: string
          last_login_at?: string | null
          name: string
          sap_user_id: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_code?: string
        }
        Update: {
          contact?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string
          id?: string
          last_login_at?: string | null
          name?: string
          sap_user_id?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_code?: string
        }
        Relationships: []
      }
      receipt_approvals: {
        Row: {
          approver_user_ids: string[] | null
          created_at: string
          current_level: number
          gate_id: string
          id: string
          plant_id: string
          receipt_type: string
          role_ids: string[]
          round: number
          status: string
          submitted_by: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approver_user_ids?: string[] | null
          created_at?: string
          current_level?: number
          gate_id: string
          id?: string
          plant_id: string
          receipt_type: string
          role_ids: string[]
          round?: number
          status?: string
          submitted_by: string
          updated_at?: string
        }
        Update: {
          approver_user_ids?: string[] | null
          created_at?: string
          current_level?: number
          gate_id?: string
          id?: string
          plant_id?: string
          receipt_type?: string
          role_ids?: string[]
          round?: number
          status?: string
          submitted_by?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipt_approvals_gate_id_fkey"
            columns: ["gate_id"]
            isOneToOne: true
            referencedRelation: "receipt_records"
            referencedColumns: ["gate_id"]
          },
          {
            foreignKeyName: "receipt_approvals_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
        ]
      }
      receipt_events: {
        Row: {
          created_at: string
          event: string
          gate_id: string
          id: string
          summary: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          gate_id: string
          id?: string
          summary?: NonNullable<Json>
          user_id?: string
        }
        Update: {
          created_at?: string
          event?: string
          gate_id?: string
          id?: string
          summary?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      receipt_grn_cancellations: {
        Row: {
          actor_id: string
          approval_round: number | null
          created_at: string
          documents: NonNullable<Json>
          gate_id: string
          posting_updated_at: string
          role_id: string
          state: string
          token: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          approval_round?: number | null
          created_at?: string
          documents: NonNullable<Json>
          gate_id: string
          posting_updated_at: string
          role_id: string
          state?: string
          token?: string
        }
        Update: {
          actor_id?: string
          approval_round?: number | null
          created_at?: string
          documents?: NonNullable<Json>
          gate_id?: string
          posting_updated_at?: string
          role_id?: string
          state?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipt_grn_cancellations_gate_id_fkey"
            columns: ["gate_id"]
            isOneToOne: true
            referencedRelation: "receipt_records"
            referencedColumns: ["gate_id"]
          },
        ]
      }
      receipt_postings: {
        Row: {
          api_name: string
          approval_round: number | null
          cancelled_approval_round: number | null
          claim_token: string | null
          claimed_by: string | null
          created_at: string
          created_by: string
          documents: NonNullable<Json>
          endpoint: string
          gate_id: string
          id: string
          kind: string
          mode: string
          request_body: NonNullable<Json>
          review_note: string
          state: string
          updated_at: string
          verified_cancellation: Json | null
        }
        ComputedFields: never
        Insert: {
          api_name: string
          approval_round?: number | null
          cancelled_approval_round?: number | null
          claim_token?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by: string
          documents?: NonNullable<Json>
          endpoint: string
          gate_id: string
          id?: string
          kind: string
          mode: string
          request_body: NonNullable<Json>
          review_note?: string
          state?: string
          updated_at?: string
          verified_cancellation?: Json | null
        }
        Update: {
          api_name?: string
          approval_round?: number | null
          cancelled_approval_round?: number | null
          claim_token?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by?: string
          documents?: NonNullable<Json>
          endpoint?: string
          gate_id?: string
          id?: string
          kind?: string
          mode?: string
          request_body?: NonNullable<Json>
          review_note?: string
          state?: string
          updated_at?: string
          verified_cancellation?: Json | null
        }
        Relationships: []
      }
      receipt_records: {
        Row: {
          created_at: string
          created_by: string
          gate_id: string
          receipt_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          gate_id: string
          receipt_type: string
        }
        Update: {
          created_at?: string
          created_by?: string
          gate_id?: string
          receipt_type?: string
        }
        Relationships: []
      }
      roles: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string | null
          id: string
          is_master: boolean
          is_system: boolean
          name: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_master?: boolean
          is_system?: boolean
          name: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          is_master?: boolean
          is_system?: boolean
          name?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sap_api_call_logs: {
        Row: {
          action: string
          api_name: string
          bytes: number
          created_at: string
          duration_ms: number | null
          http_status: number | null
          id: string
          message: string | null
          method: string | null
          ok: boolean
          record_count: number
          response_preview: Json | null
          url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string
          api_name: string
          bytes?: number
          created_at?: string
          duration_ms?: number | null
          http_status?: number | null
          id?: string
          message?: string | null
          method?: string | null
          ok?: boolean
          record_count?: number
          response_preview?: Json | null
          url?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          api_name?: string
          bytes?: number
          created_at?: string
          duration_ms?: number | null
          http_status?: number | null
          id?: string
          message?: string | null
          method?: string | null
          ok?: boolean
          record_count?: number
          response_preview?: Json | null
          url?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      sap_api_configs: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          id: string
          name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      screen_permissions: {
        Row: {
          can_approve: boolean
          can_create: boolean
          can_delete: boolean
          can_edit: boolean
          can_view: boolean
          created_at: string
          id: string
          role_id: string
          screen_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          can_approve?: boolean
          can_create?: boolean
          can_delete?: boolean
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          role_id: string
          screen_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          can_approve?: boolean
          can_create?: boolean
          can_delete?: boolean
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          role_id?: string
          screen_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "screen_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "screen_permissions_screen_id_fkey"
            columns: ["screen_id"]
            isOneToOne: false
            referencedRelation: "screens"
            referencedColumns: ["id"]
          },
        ]
      }
      screens: {
        Row: {
          created_at: string
          id: string
          key: string
          name: string
          route: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          name: string
          route?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          name?: string
          route?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_plants: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          plant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          plant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          plant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_plants_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_plants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          plant_id: string | null
          role_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          plant_id?: string | null
          role_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          plant_id?: string | null
          role_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_plant_id_fkey"
            columns: ["plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approval_actor_allowed: {
        Args: { _plant: string; _role: string }
        Returns: boolean
      }
      approval_user_eligible: {
        Args: { _plant: string; _role: string; _user: string }
        Returns: boolean
      }
      assert_receipt_posting_route: {
        Args: { _automatic: boolean; _gate: string; _kind: string }
        Returns: string
      }
      bind_dmr_approval_plant: {
        Args: { _actor: string; _code: string; _gate: string }
        Returns: string
      }
      bind_receipt_posting_plant: {
        Args: { _actor: string; _code: string; _gate: string; _kind: string }
        Returns: string
      }
      claim_grn_cancellation: {
        Args: {
          _actor: string
          _documents: Json
          _gate: string
          _role: string
          _round: number
          _updated: string
        }
        Returns: {
          actor_id: string
          approval_round: number | null
          created_at: string
          documents: NonNullable<Json>
          gate_id: string
          posting_updated_at: string
          role_id: string
          state: string
          token: string
        }
        SetofOptions: {
          from: "*"
          to: "receipt_grn_cancellations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_grn_cancellation: {
        Args: {
          _actor: string
          _expected_updated: string
          _gate: string
          _reversals: Json
        }
        Returns: {
          api_name: string
          approval_round: number | null
          cancelled_approval_round: number | null
          claim_token: string | null
          claimed_by: string | null
          created_at: string
          created_by: string
          documents: NonNullable<Json>
          endpoint: string
          gate_id: string
          id: string
          kind: string
          mode: string
          request_body: NonNullable<Json>
          review_note: string
          state: string
          updated_at: string
          verified_cancellation: Json | null
        }
        SetofOptions: {
          from: "*"
          to: "receipt_postings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      correct_receipt_type: {
        Args: {
          _actor: string
          _code: string
          _expected: string
          _gate: string
          _type: string
        }
        Returns: Json
      }
      delete_approval_hierarchy: {
        Args: { _plant: string; _type: string }
        Returns: undefined
      }
      dmr_invoice_stage_removable: { Args: { _path: string }; Returns: boolean }
      finalize_dmr_invoice_attachment: {
        Args: { _attachment: string; _gate: string }
        Returns: {
          created_at: string
          file_name: string
          gate_id: string | null
          id: string
          linked_at: string | null
          mime_type: string
          object_path: string
          receipt_type: string
          size_bytes: number
          uploaded_by: string
        }
        SetofOptions: {
          from: "*"
          to: "dmr_invoice_attachments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_grn_cancellation: {
        Args: { _gate: string; _rejected: boolean; _token: string }
        Returns: undefined
      }
      get_approval_posting_configs: {
        Args: { _plant: string; _type: string }
        Returns: Json
      }
      get_plant_approval_people: { Args: { _plant: string }; Returns: Json }
      get_receipt_approver_names: { Args: { _gates: string[] }; Returns: Json }
      get_receipt_decision_history: {
        Args: { _gate: string; _offset?: number }
        Returns: Json
      }
      grn_cancel_actor_allowed: {
        Args: {
          _actor: string
          _gate: string
          _recovery?: boolean
          _role?: string
        }
        Returns: boolean
      }
      has_permission: {
        Args: { _action: string; _screen_key: string; _user_id: string }
        Returns: boolean
      }
      is_master_admin: { Args: { _user_id: string }; Returns: boolean }
      permission_screen_targets: {
        Args: { _action: string; _key: string }
        Returns: string[]
      }
      preview_existing_dmrs: {
        Args: { _actor: string; _gates: string[] }
        Returns: Json
      }
      receipt_approval_action: {
        Args: {
          _action: string
          _comment?: string
          _expected_level?: number
          _expected_round?: number
          _gate: string
          _plant?: string
        }
        Returns: string
      }
      receipt_approval_actor_allowed: {
        Args: { _gate: string; _level: number }
        Returns: boolean
      }
      receipt_posting_command: {
        Args: {
          _action: string
          _api?: string
          _automatic?: boolean
          _body?: Json
          _documents?: Json
          _endpoint?: string
          _gate: string
          _kind: string
          _note?: string
          _token?: string
        }
        Returns: {
          api_name: string
          approval_round: number | null
          cancelled_approval_round: number | null
          claim_token: string | null
          claimed_by: string | null
          created_at: string
          created_by: string
          documents: NonNullable<Json>
          endpoint: string
          gate_id: string
          id: string
          kind: string
          mode: string
          request_body: NonNullable<Json>
          review_note: string
          state: string
          updated_at: string
          verified_cancellation: Json | null
        }
        SetofOptions: {
          from: "*"
          to: "receipt_postings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      receipt_posting_target_allowed: {
        Args: { _kind: string; _type: string }
        Returns: boolean
      }
      register_existing_dmrs: {
        Args: { _actor: string; _preview: string; _verified_gates: string[] }
        Returns: Json
      }
      resolve_login_email: { Args: { _login: string }; Returns: string }
      save_approval_hierarchy:
        | {
            Args: { _plant: string; _roles: string[]; _type: string }
            Returns: undefined
          }
        | {
            Args: {
              _plant: string
              _roles: string[]
              _type: string
              _users: string[]
            }
            Returns: undefined
          }
      save_approval_posting_configs: {
        Args: { _plant: string; _rows: Json; _type: string }
        Returns: undefined
      }
      save_posting_config: {
        Args: { _kind: string; _mode: string; _plant: string; _type: string }
        Returns: undefined
      }
      sync_dmr_plants: {
        Args: { _actor: string; _codes: string[] }
        Returns: number
      }
      touch_last_login: { Args: Record<PropertyKey, never>; Returns: undefined }
      validate_approval_user_chain: {
        Args: { _plant: string; _roles: string[]; _users: string[] }
        Returns: undefined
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
    Enums: {},
  },
} as const
