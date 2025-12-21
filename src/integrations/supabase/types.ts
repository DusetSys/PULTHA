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
      audio_library: {
        Row: {
          audio_content: string
          audio_type: string
          created_at: string
          description: string | null
          duration_seconds: number | null
          id: string
          language: string | null
          name: string
          prompt: string | null
          tags: string[] | null
          updated_at: string
          user_id: string
          voice_id: string | null
        }
        Insert: {
          audio_content: string
          audio_type: string
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          language?: string | null
          name: string
          prompt?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id: string
          voice_id?: string | null
        }
        Update: {
          audio_content?: string
          audio_type?: string
          created_at?: string
          description?: string | null
          duration_seconds?: number | null
          id?: string
          language?: string | null
          name?: string
          prompt?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id?: string
          voice_id?: string | null
        }
        Relationships: []
      }
      badaro_chat_history: {
        Row: {
          created_at: string
          id: string
          messages: Json
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          messages?: Json
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          messages?: Json
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      browser_sessions: {
        Row: {
          browser_name: string
          browser_type: string
          created_at: string
          fingerprint: string | null
          id: string
          installed_at: string | null
          is_active: boolean | null
          is_installed: boolean | null
          last_billed_at: string | null
          last_used_at: string | null
          next_billing_at: string | null
          proxy_country: string | null
          proxy_id: string | null
          proxy_language: string | null
          session_data: Json | null
          total_cost: number | null
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          browser_name: string
          browser_type: string
          created_at?: string
          fingerprint?: string | null
          id?: string
          installed_at?: string | null
          is_active?: boolean | null
          is_installed?: boolean | null
          last_billed_at?: string | null
          last_used_at?: string | null
          next_billing_at?: string | null
          proxy_country?: string | null
          proxy_id?: string | null
          proxy_language?: string | null
          session_data?: Json | null
          total_cost?: number | null
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          browser_name?: string
          browser_type?: string
          created_at?: string
          fingerprint?: string | null
          id?: string
          installed_at?: string | null
          is_active?: boolean | null
          is_installed?: boolean | null
          last_billed_at?: string | null
          last_used_at?: string | null
          next_billing_at?: string | null
          proxy_country?: string | null
          proxy_id?: string | null
          proxy_language?: string | null
          session_data?: Json | null
          total_cost?: number | null
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "browser_sessions_proxy_id_fkey"
            columns: ["proxy_id"]
            isOneToOne: false
            referencedRelation: "proxy_pool"
            referencedColumns: ["id"]
          },
        ]
      }
      browser_tabs_sync: {
        Row: {
          active_tab_id: string | null
          created_at: string
          id: string
          is_maximized: boolean | null
          last_synced_at: string | null
          tab_groups: Json
          tabs: Json
          updated_at: string
          user_id: string
          window_position: Json | null
          window_size: Json | null
        }
        Insert: {
          active_tab_id?: string | null
          created_at?: string
          id?: string
          is_maximized?: boolean | null
          last_synced_at?: string | null
          tab_groups?: Json
          tabs?: Json
          updated_at?: string
          user_id: string
          window_position?: Json | null
          window_size?: Json | null
        }
        Update: {
          active_tab_id?: string | null
          created_at?: string
          id?: string
          is_maximized?: boolean | null
          last_synced_at?: string | null
          tab_groups?: Json
          tabs?: Json
          updated_at?: string
          user_id?: string
          window_position?: Json | null
          window_size?: Json | null
        }
        Relationships: []
      }
      campaign_account_rules: {
        Row: {
          account_id: string
          campaign_id: string
          created_at: string
          id: string
          is_active: boolean | null
          max_messages: number | null
          weight: number | null
        }
        Insert: {
          account_id: string
          campaign_id: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          max_messages?: number | null
          weight?: number | null
        }
        Update: {
          account_id?: string
          campaign_id?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          max_messages?: number | null
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_account_rules_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_account_rules_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_logs: {
        Row: {
          account_id: string | null
          account_name: string | null
          campaign_id: string
          contact_id: string
          error_message: string | null
          id: string
          sent_at: string | null
          status: string
        }
        Insert: {
          account_id?: string | null
          account_name?: string | null
          campaign_id: string
          contact_id: string
          error_message?: string | null
          id?: string
          sent_at?: string | null
          status: string
        }
        Update: {
          account_id?: string | null
          account_name?: string | null
          campaign_id?: string
          contact_id?: string
          error_message?: string | null
          id?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_logs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_logs_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_logs_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_retries: {
        Row: {
          campaign_id: string
          contact_id: string
          created_at: string | null
          id: string
          last_error: string | null
          next_retry_at: string | null
          retry_count: number | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          campaign_id: string
          contact_id: string
          created_at?: string | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          retry_count?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          campaign_id?: string
          contact_id?: string
          created_at?: string | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          retry_count?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_retries_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_retries_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          completed_at: string | null
          created_at: string | null
          delay_between_messages: number | null
          failed_count: number | null
          id: string
          last_day_reset: string | null
          last_hour_reset: string | null
          list_id: string | null
          max_retries: number | null
          max_sends_per_day: number | null
          max_sends_per_hour: number | null
          media_type: string | null
          media_url: string | null
          message_content: string | null
          name: string
          platform: string
          retry_failed: boolean | null
          scheduled_at: string | null
          sends_this_hour: number | null
          sends_today: number | null
          sent_count: number | null
          started_at: string | null
          status: string
          template_id: string | null
          total_contacts: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          delay_between_messages?: number | null
          failed_count?: number | null
          id?: string
          last_day_reset?: string | null
          last_hour_reset?: string | null
          list_id?: string | null
          max_retries?: number | null
          max_sends_per_day?: number | null
          max_sends_per_hour?: number | null
          media_type?: string | null
          media_url?: string | null
          message_content?: string | null
          name: string
          platform: string
          retry_failed?: boolean | null
          scheduled_at?: string | null
          sends_this_hour?: number | null
          sends_today?: number | null
          sent_count?: number | null
          started_at?: string | null
          status?: string
          template_id?: string | null
          total_contacts?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          delay_between_messages?: number | null
          failed_count?: number | null
          id?: string
          last_day_reset?: string | null
          last_hour_reset?: string | null
          list_id?: string | null
          max_retries?: number | null
          max_sends_per_day?: number | null
          max_sends_per_hour?: number | null
          media_type?: string | null
          media_url?: string | null
          message_content?: string | null
          name?: string
          platform?: string
          retry_failed?: boolean | null
          scheduled_at?: string | null
          sends_this_hour?: number | null
          sends_today?: number | null
          sent_count?: number | null
          started_at?: string | null
          status?: string
          template_id?: string | null
          total_contacts?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "contact_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_list_members: {
        Row: {
          added_at: string | null
          contact_id: string
          id: string
          list_id: string
        }
        Insert: {
          added_at?: string | null
          contact_id: string
          id?: string
          list_id: string
        }
        Update: {
          added_at?: string | null
          contact_id?: string
          id?: string
          list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_list_members_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_list_members_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "contact_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_lists: {
        Row: {
          contact_count: number | null
          created_at: string | null
          description: string | null
          id: string
          name: string
          platform: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          contact_count?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          platform: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          contact_count?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          platform?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      contacts: {
        Row: {
          activity_score: number | null
          created_at: string | null
          email: string | null
          id: string
          is_verified: boolean | null
          last_active_at: string | null
          last_contacted_at: string | null
          name: string | null
          notes: string | null
          phone: string | null
          platform: string
          scraped_at: string | null
          source: string | null
          source_group: string | null
          source_group_type: string | null
          status: string | null
          tags: string[] | null
          updated_at: string | null
          user_id: string
          username: string | null
        }
        Insert: {
          activity_score?: number | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_verified?: boolean | null
          last_active_at?: string | null
          last_contacted_at?: string | null
          name?: string | null
          notes?: string | null
          phone?: string | null
          platform: string
          scraped_at?: string | null
          source?: string | null
          source_group?: string | null
          source_group_type?: string | null
          status?: string | null
          tags?: string[] | null
          updated_at?: string | null
          user_id: string
          username?: string | null
        }
        Update: {
          activity_score?: number | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_verified?: boolean | null
          last_active_at?: string | null
          last_contacted_at?: string | null
          name?: string | null
          notes?: string | null
          phone?: string | null
          platform?: string
          scraped_at?: string | null
          source?: string | null
          source_group?: string | null
          source_group_type?: string | null
          status?: string | null
          tags?: string[] | null
          updated_at?: string | null
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          description: string | null
          id: string
          reference_id: string | null
          reference_type: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          description?: string | null
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      data_retention_settings: {
        Row: {
          created_at: string
          delete_campaign_logs: boolean
          delete_contacts: boolean
          delete_images: boolean
          delete_logs: boolean
          delete_notifications: boolean
          delete_scrape_history: boolean
          id: string
          is_active: boolean
          last_cleanup_at: string | null
          retention_hours: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          delete_campaign_logs?: boolean
          delete_contacts?: boolean
          delete_images?: boolean
          delete_logs?: boolean
          delete_notifications?: boolean
          delete_scrape_history?: boolean
          id?: string
          is_active?: boolean
          last_cleanup_at?: string | null
          retention_hours?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          delete_campaign_logs?: boolean
          delete_contacts?: boolean
          delete_images?: boolean
          delete_logs?: boolean
          delete_notifications?: boolean
          delete_scrape_history?: boolean
          id?: string
          is_active?: boolean
          last_cleanup_at?: string | null
          retention_hours?: number
          updated_at?: string
        }
        Relationships: []
      }
      invalid_numbers: {
        Row: {
          auto_removed: boolean | null
          contact_id: string | null
          detected_at: string | null
          id: string
          phone: string
          platform: string
          reason: string | null
          source_campaign_id: string | null
          user_id: string
        }
        Insert: {
          auto_removed?: boolean | null
          contact_id?: string | null
          detected_at?: string | null
          id?: string
          phone: string
          platform: string
          reason?: string | null
          source_campaign_id?: string | null
          user_id: string
        }
        Update: {
          auto_removed?: boolean | null
          contact_id?: string | null
          detected_at?: string | null
          id?: string
          phone?: string
          platform?: string
          reason?: string | null
          source_campaign_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invalid_numbers_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invalid_numbers_source_campaign_id_fkey"
            columns: ["source_campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      keyword_mentions: {
        Row: {
          found_at: string
          id: string
          is_read: boolean | null
          monitor_id: string
          platform: string
          snippet: string | null
          title: string | null
          url: string
          user_id: string
          username: string | null
        }
        Insert: {
          found_at?: string
          id?: string
          is_read?: boolean | null
          monitor_id: string
          platform: string
          snippet?: string | null
          title?: string | null
          url: string
          user_id: string
          username?: string | null
        }
        Update: {
          found_at?: string
          id?: string
          is_read?: boolean | null
          monitor_id?: string
          platform?: string
          snippet?: string | null
          title?: string | null
          url?: string
          user_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "keyword_mentions_monitor_id_fkey"
            columns: ["monitor_id"]
            isOneToOne: false
            referencedRelation: "keyword_monitors"
            referencedColumns: ["id"]
          },
        ]
      }
      keyword_monitors: {
        Row: {
          check_frequency: string | null
          created_at: string
          id: string
          is_active: boolean | null
          keyword: string
          last_checked_at: string | null
          location_city: string | null
          location_country: string | null
          next_check_at: string | null
          platforms: string[] | null
          total_mentions: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          check_frequency?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          keyword: string
          last_checked_at?: string | null
          location_city?: string | null
          location_country?: string | null
          next_check_at?: string | null
          platforms?: string[] | null
          total_mentions?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          check_frequency?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          keyword?: string
          last_checked_at?: string | null
          location_city?: string | null
          location_country?: string | null
          next_check_at?: string | null
          platforms?: string[] | null
          total_mentions?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          consent_date: string | null
          consent_given: boolean | null
          created_at: string | null
          custom_data: Json | null
          email: string | null
          form_id: string | null
          id: string
          ip_address: string | null
          name: string | null
          phone: string | null
          platform: string
          source: string | null
          status: string | null
          tags: string[] | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          consent_date?: string | null
          consent_given?: boolean | null
          created_at?: string | null
          custom_data?: Json | null
          email?: string | null
          form_id?: string | null
          id?: string
          ip_address?: string | null
          name?: string | null
          phone?: string | null
          platform?: string
          source?: string | null
          status?: string | null
          tags?: string[] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          consent_date?: string | null
          consent_given?: boolean | null
          created_at?: string | null
          custom_data?: Json | null
          email?: string | null
          form_id?: string | null
          id?: string
          ip_address?: string | null
          name?: string | null
          phone?: string | null
          platform?: string
          source?: string | null
          status?: string | null
          tags?: string[] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "opt_in_forms"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          content: string
          created_at: string | null
          id: string
          name: string
          platform: string
          updated_at: string | null
          user_id: string
          variables: string[] | null
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          name: string
          platform: string
          updated_at?: string | null
          user_id: string
          variables?: string[] | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          name?: string
          platform?: string
          updated_at?: string | null
          user_id?: string
          variables?: string[] | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string | null
          data: Json | null
          id: string
          is_read: boolean | null
          message: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          data?: Json | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          data?: Json | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      number_validations: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          is_valid: boolean | null
          phone: string
          platform: string
          user_id: string
          validation_date: string | null
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          is_valid?: boolean | null
          phone: string
          platform?: string
          user_id: string
          validation_date?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          is_valid?: boolean | null
          phone?: string
          platform?: string
          user_id?: string
          validation_date?: string | null
        }
        Relationships: []
      }
      opt_in_forms: {
        Row: {
          created_at: string | null
          custom_fields: Json | null
          description: string | null
          from_email: string | null
          from_name: string | null
          id: string
          is_active: boolean | null
          name: string
          platform: string
          slug: string
          thank_you_message: string | null
          title: string
          total_leads: number | null
          updated_at: string | null
          user_id: string
          welcome_email_body: string | null
          welcome_email_enabled: boolean | null
          welcome_email_subject: string | null
        }
        Insert: {
          created_at?: string | null
          custom_fields?: Json | null
          description?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          platform?: string
          slug: string
          thank_you_message?: string | null
          title: string
          total_leads?: number | null
          updated_at?: string | null
          user_id: string
          welcome_email_body?: string | null
          welcome_email_enabled?: boolean | null
          welcome_email_subject?: string | null
        }
        Update: {
          created_at?: string | null
          custom_fields?: Json | null
          description?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          platform?: string
          slug?: string
          thank_you_message?: string | null
          title?: string
          total_leads?: number | null
          updated_at?: string | null
          user_id?: string
          welcome_email_body?: string | null
          welcome_email_enabled?: boolean | null
          welcome_email_subject?: string | null
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          account_details: Json | null
          created_at: string
          icon: string | null
          id: string
          instructions: string | null
          is_active: boolean | null
          name: string
          sort_order: number | null
          type: string
          updated_at: string
        }
        Insert: {
          account_details?: Json | null
          created_at?: string
          icon?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean | null
          name: string
          sort_order?: number | null
          type: string
          updated_at?: string
        }
        Update: {
          account_details?: Json | null
          created_at?: string
          icon?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string | null
          currency: string | null
          id: string
          paid_at: string | null
          payment_method: string | null
          payment_reference: string | null
          status: string | null
          subscription_id: string | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          currency?: string | null
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          status?: string | null
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          currency?: string | null
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          status?: string | null
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_user_approvals: {
        Row: {
          created_at: string | null
          id: string
          referral_code_id: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          referral_code_id?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          referral_code_id?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_user_approvals_referral_code_id_fkey"
            columns: ["referral_code_id"]
            isOneToOne: false
            referencedRelation: "referral_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          max_campaigns_per_month: number | null
          max_contacts: number | null
          max_lists: number | null
          max_messages_per_day: number | null
          name: string
          price_monthly: number
          price_yearly: number | null
          sort_order: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          max_campaigns_per_month?: number | null
          max_contacts?: number | null
          max_lists?: number | null
          max_messages_per_day?: number | null
          name: string
          price_monthly?: number
          price_yearly?: number | null
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          max_campaigns_per_month?: number | null
          max_contacts?: number | null
          max_lists?: number | null
          max_messages_per_day?: number | null
          name?: string
          price_monthly?: number
          price_yearly?: number | null
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      platform_scripts: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          platform: string
          script_content: string
          script_name: string
          selectors: Json | null
          updated_at: string | null
          version: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          platform: string
          script_content: string
          script_name: string
          selectors?: Json | null
          updated_at?: string | null
          version?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          platform?: string
          script_content?: string
          script_name?: string
          selectors?: Json | null
          updated_at?: string | null
          version?: string | null
        }
        Relationships: []
      }
      pricing_configs: {
        Row: {
          created_at: string
          id: string
          is_active: boolean | null
          platform: string
          price_per_environment: number | null
          price_per_message: number
          price_per_validation: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          platform: string
          price_per_environment?: number | null
          price_per_message?: number
          price_per_validation?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean | null
          platform?: string
          price_per_environment?: number | null
          price_per_message?: number
          price_per_validation?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          is_approved: boolean | null
          is_blocked: boolean | null
          updated_at: string | null
          user_code: string
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          id: string
          is_approved?: boolean | null
          is_blocked?: boolean | null
          updated_at?: string | null
          user_code: string
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          is_approved?: boolean | null
          is_blocked?: boolean | null
          updated_at?: string | null
          user_code?: string
        }
        Relationships: []
      }
      proxy_alert_configs: {
        Row: {
          alert_on_high_latency: boolean | null
          alert_on_offline: boolean | null
          created_at: string
          email_alerts: boolean | null
          enabled: boolean | null
          id: string
          latency_threshold_ms: number | null
          notification_alerts: boolean | null
          updated_at: string
          user_id: string
        }
        Insert: {
          alert_on_high_latency?: boolean | null
          alert_on_offline?: boolean | null
          created_at?: string
          email_alerts?: boolean | null
          enabled?: boolean | null
          id?: string
          latency_threshold_ms?: number | null
          notification_alerts?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          alert_on_high_latency?: boolean | null
          alert_on_offline?: boolean | null
          created_at?: string
          email_alerts?: boolean | null
          enabled?: boolean | null
          id?: string
          latency_threshold_ms?: number | null
          notification_alerts?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      proxy_health_history: {
        Row: {
          checked_at: string
          id: string
          is_healthy: boolean
          latency_ms: number | null
          proxy_id: string
          success_rate: number | null
          user_id: string
        }
        Insert: {
          checked_at?: string
          id?: string
          is_healthy?: boolean
          latency_ms?: number | null
          proxy_id: string
          success_rate?: number | null
          user_id: string
        }
        Update: {
          checked_at?: string
          id?: string
          is_healthy?: boolean
          latency_ms?: number | null
          proxy_id?: string
          success_rate?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proxy_health_history_proxy_id_fkey"
            columns: ["proxy_id"]
            isOneToOne: false
            referencedRelation: "proxy_pool"
            referencedColumns: ["id"]
          },
        ]
      }
      proxy_pool: {
        Row: {
          assigned_accounts: number | null
          country_code: string | null
          created_at: string
          failed_requests: number | null
          host: string
          id: string
          is_active: boolean | null
          is_healthy: boolean | null
          last_health_check: string | null
          latency_ms: number | null
          name: string
          notes: string | null
          password: string | null
          port: number
          provider: string | null
          proxy_type: string
          success_rate: number | null
          total_requests: number | null
          updated_at: string
          user_id: string
          username: string | null
        }
        Insert: {
          assigned_accounts?: number | null
          country_code?: string | null
          created_at?: string
          failed_requests?: number | null
          host: string
          id?: string
          is_active?: boolean | null
          is_healthy?: boolean | null
          last_health_check?: string | null
          latency_ms?: number | null
          name: string
          notes?: string | null
          password?: string | null
          port: number
          provider?: string | null
          proxy_type?: string
          success_rate?: number | null
          total_requests?: number | null
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          assigned_accounts?: number | null
          country_code?: string | null
          created_at?: string
          failed_requests?: number | null
          host?: string
          id?: string
          is_active?: boolean | null
          is_healthy?: boolean | null
          last_health_check?: string | null
          latency_ms?: number | null
          name?: string
          notes?: string | null
          password?: string | null
          port?: number
          provider?: string | null
          proxy_type?: string
          success_rate?: number | null
          total_requests?: number | null
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      proxy_rotation_configs: {
        Row: {
          created_at: string
          enabled: boolean | null
          id: string
          interval_minutes: number | null
          last_rotation_at: string | null
          next_rotation_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean | null
          id?: string
          interval_minutes?: number | null
          last_rotation_at?: string | null
          next_rotation_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean | null
          id?: string
          interval_minutes?: number | null
          last_rotation_at?: string | null
          next_rotation_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      proxy_rotation_logs: {
        Row: {
          account_id: string | null
          action: string
          created_at: string
          id: string
          old_proxy_id: string | null
          proxy_id: string | null
          reason: string | null
          user_id: string
        }
        Insert: {
          account_id?: string | null
          action: string
          created_at?: string
          id?: string
          old_proxy_id?: string | null
          proxy_id?: string | null
          reason?: string | null
          user_id: string
        }
        Update: {
          account_id?: string | null
          action?: string
          created_at?: string
          id?: string
          old_proxy_id?: string | null
          proxy_id?: string | null
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proxy_rotation_logs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proxy_rotation_logs_proxy_id_fkey"
            columns: ["proxy_id"]
            isOneToOne: false
            referencedRelation: "proxy_pool"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string | null
          created_by: string | null
          current_uses: number | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          max_uses: number | null
          owner_user_id: string | null
          updated_at: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          created_by?: string | null
          current_uses?: number | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          owner_user_id?: string | null
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          created_by?: string | null
          current_uses?: number | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          owner_user_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      scheduled_scrapes: {
        Row: {
          created_at: string
          frequency: string
          id: string
          is_active: boolean
          last_run_at: string | null
          name: string
          next_run_at: string | null
          platform: string
          target: string
          target_type: string
          total_scraped: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          name: string
          next_run_at?: string | null
          platform?: string
          target: string
          target_type?: string
          total_scraped?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          name?: string
          next_run_at?: string | null
          platform?: string
          target?: string
          target_type?: string
          total_scraped?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      scrape_history: {
        Row: {
          completed_at: string | null
          contacts_found: number | null
          contacts_new: number | null
          error_message: string | null
          id: string
          platform: string
          scheduled_scrape_id: string | null
          started_at: string
          status: string
          target: string
          target_type: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          contacts_found?: number | null
          contacts_new?: number | null
          error_message?: string | null
          id?: string
          platform?: string
          scheduled_scrape_id?: string | null
          started_at?: string
          status?: string
          target: string
          target_type?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          contacts_found?: number | null
          contacts_new?: number | null
          error_message?: string | null
          id?: string
          platform?: string
          scheduled_scrape_id?: string | null
          started_at?: string
          status?: string
          target?: string
          target_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scrape_history_scheduled_scrape_id_fkey"
            columns: ["scheduled_scrape_id"]
            isOneToOne: false
            referencedRelation: "scheduled_scrapes"
            referencedColumns: ["id"]
          },
        ]
      }
      scraping_analytics: {
        Row: {
          action_type: string
          created_at: string
          execution_time_ms: number | null
          id: string
          metadata: Json | null
          platform: string
          records_extracted: number | null
          success_rate: number | null
          target_identifier: string | null
          user_id: string
        }
        Insert: {
          action_type: string
          created_at?: string
          execution_time_ms?: number | null
          id?: string
          metadata?: Json | null
          platform: string
          records_extracted?: number | null
          success_rate?: number | null
          target_identifier?: string | null
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          execution_time_ms?: number | null
          id?: string
          metadata?: Json | null
          platform?: string
          records_extracted?: number | null
          success_rate?: number | null
          target_identifier?: string | null
          user_id?: string
        }
        Relationships: []
      }
      send_sessions: {
        Row: {
          activity_log: Json | null
          campaign_id: string
          completed_at: string | null
          created_at: string | null
          current_account_id: string | null
          id: string
          invalid_detected: number | null
          last_activity_at: string | null
          paused_at: string | null
          platform: string
          settings: Json | null
          started_at: string | null
          status: string | null
          total_failed: number | null
          total_sent: number | null
          total_to_send: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          activity_log?: Json | null
          campaign_id: string
          completed_at?: string | null
          created_at?: string | null
          current_account_id?: string | null
          id?: string
          invalid_detected?: number | null
          last_activity_at?: string | null
          paused_at?: string | null
          platform: string
          settings?: Json | null
          started_at?: string | null
          status?: string | null
          total_failed?: number | null
          total_sent?: number | null
          total_to_send?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          activity_log?: Json | null
          campaign_id?: string
          completed_at?: string | null
          created_at?: string | null
          current_account_id?: string | null
          id?: string
          invalid_detected?: number | null
          last_activity_at?: string | null
          paused_at?: string | null
          platform?: string
          settings?: Json | null
          started_at?: string | null
          status?: string | null
          total_failed?: number | null
          total_sent?: number | null
          total_to_send?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "send_sessions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "send_sessions_current_account_id_fkey"
            columns: ["current_account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          access_token: string | null
          account_id: string | null
          account_name: string
          bot_token: string | null
          created_at: string
          daily_limit: number | null
          hourly_limit: number | null
          id: string
          is_active: boolean | null
          is_verified: boolean | null
          last_day_reset: string | null
          last_hour_reset: string | null
          metadata: Json | null
          phone_number_id: string | null
          platform: string
          sends_this_hour: number | null
          sends_today: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token?: string | null
          account_id?: string | null
          account_name: string
          bot_token?: string | null
          created_at?: string
          daily_limit?: number | null
          hourly_limit?: number | null
          id?: string
          is_active?: boolean | null
          is_verified?: boolean | null
          last_day_reset?: string | null
          last_hour_reset?: string | null
          metadata?: Json | null
          phone_number_id?: string | null
          platform: string
          sends_this_hour?: number | null
          sends_today?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string | null
          account_id?: string | null
          account_name?: string
          bot_token?: string | null
          created_at?: string
          daily_limit?: number | null
          hourly_limit?: number | null
          id?: string
          is_active?: boolean | null
          is_verified?: boolean | null
          last_day_reset?: string | null
          last_hour_reset?: string | null
          metadata?: Json | null
          phone_number_id?: string | null
          platform?: string
          sends_this_hour?: number | null
          sends_today?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          auto_renew: boolean | null
          created_at: string | null
          ends_at: string | null
          id: string
          payment_method: string | null
          payment_reference: string | null
          plan_id: string | null
          starts_at: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          auto_renew?: boolean | null
          created_at?: string | null
          ends_at?: string | null
          id?: string
          payment_method?: string | null
          payment_reference?: string | null
          plan_id?: string | null
          starts_at?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          auto_renew?: boolean | null
          created_at?: string | null
          ends_at?: string | null
          id?: string
          payment_method?: string | null
          payment_reference?: string | null
          plan_id?: string | null
          starts_at?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      system_configs: {
        Row: {
          description: string | null
          id: string
          key: string
          updated_at: string | null
          updated_by: string | null
          value: string | null
        }
        Insert: {
          description?: string | null
          id?: string
          key: string
          updated_at?: string | null
          updated_by?: string | null
          value?: string | null
        }
        Update: {
          description?: string | null
          id?: string
          key?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: string | null
        }
        Relationships: []
      }
      telegram_sessions: {
        Row: {
          auth_status: string | null
          created_at: string
          expires_at: string | null
          id: string
          phone_code_hash: string | null
          phone_number: string
          session_data: Json | null
          updated_at: string
          user_id: string
        }
        Insert: {
          auth_status?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          phone_code_hash?: string | null
          phone_number: string
          session_data?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auth_status?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          phone_code_hash?: string | null
          phone_number?: string
          session_data?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      usage_tracking: {
        Row: {
          campaigns_count: number | null
          contacts_count: number | null
          created_at: string | null
          id: string
          lists_count: number | null
          messages_sent: number | null
          month_year: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          campaigns_count?: number | null
          contacts_count?: number | null
          created_at?: string | null
          id?: string
          lists_count?: number | null
          messages_sent?: number | null
          month_year: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          campaigns_count?: number | null
          contacts_count?: number | null
          created_at?: string | null
          id?: string
          lists_count?: number | null
          messages_sent?: number | null
          month_year?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_ai_credentials: {
        Row: {
          created_at: string
          credential_key: string
          credential_value: string
          id: string
          is_active: boolean | null
          service_name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          credential_key: string
          credential_value: string
          id?: string
          is_active?: boolean | null
          service_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          credential_key?: string
          credential_value?: string
          id?: string
          is_active?: boolean | null
          service_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_credits: {
        Row: {
          balance: number
          created_at: string
          id: string
          total_spent: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          total_spent?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          total_spent?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          ai_version: string | null
          created_at: string
          id: string
          selected_voice: string | null
          stt_language: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_version?: string | null
          created_at?: string
          id?: string
          selected_voice?: string | null
          stt_language?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_version?: string | null
          created_at?: string
          id?: string
          selected_voice?: string | null
          stt_language?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      virtual_number_orders: {
        Row: {
          completed_at: string | null
          country: string | null
          created_at: string
          currency: string | null
          id: string
          metadata: Json | null
          order_id: string
          phone_number: string | null
          price: number | null
          provider: string
          service: string | null
          sms_code: string | null
          sms_text: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          country?: string | null
          created_at?: string
          currency?: string | null
          id?: string
          metadata?: Json | null
          order_id: string
          phone_number?: string | null
          price?: number | null
          provider?: string
          service?: string | null
          sms_code?: string | null
          sms_text?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          country?: string | null
          created_at?: string
          currency?: string | null
          id?: string
          metadata?: Json | null
          order_id?: string
          phone_number?: string | null
          price?: number | null
          provider?: string
          service?: string | null
          sms_code?: string | null
          sms_text?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_usage_history: {
        Row: {
          created_at: string
          date: string
          hour: number | null
          id: string
          sends_count: number
          session_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date?: string
          hour?: number | null
          id?: string
          sends_count?: number
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          hour?: number | null
          id?: string
          sends_count?: number
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_usage_history_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_add_credits: {
        Args: { p_amount: number; p_description: string; p_user_id: string }
        Returns: undefined
      }
      admin_change_user_role: {
        Args: {
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      admin_delete_user: { Args: { p_user_id: string }; Returns: undefined }
      admin_toggle_user_block: {
        Args: { p_blocked: boolean; p_user_id: string }
        Returns: undefined
      }
      approve_user: {
        Args: { p_admin_id: string; p_user_id: string }
        Returns: undefined
      }
      cleanup_old_data: { Args: never; Returns: undefined }
      generate_user_code: { Args: never; Returns: string }
      get_profile_by_code: {
        Args: { p_code: string }
        Returns: {
          user_id: string
        }[]
      }
      get_storage_statistics: { Args: never; Returns: Json }
      get_user_by_code: {
        Args: { p_code: string }
        Returns: {
          is_approved: boolean
          is_blocked: boolean
          role: string
          user_code: string
          user_id: string
        }[]
      }
      get_user_storage_stats: { Args: { p_user_id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      lookup_user_by_code: {
        Args: { p_code: string }
        Returns: {
          email: string
          is_approved: boolean
          is_blocked: boolean
          user_id: string
        }[]
      }
      reject_user: {
        Args: { p_admin_id: string; p_reason: string; p_user_id: string }
        Returns: undefined
      }
      use_referral_code: { Args: { p_code_id: string }; Returns: undefined }
      validate_referral_code: { Args: { p_code: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "user" | "funcional"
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
    Enums: {
      app_role: ["admin", "user", "funcional"],
    },
  },
} as const
