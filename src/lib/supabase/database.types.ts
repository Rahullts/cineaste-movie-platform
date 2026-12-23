export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type MovieStatus = "want" | "watching" | "watched" | "dropped";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string;
          avatar_url: string | null;
          bio: string | null;
          member_since: string;
          preferred_genres: string[];
          region: string;
          language: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          display_name: string;
          avatar_url?: string | null;
          bio?: string | null;
          member_since?: string;
          preferred_genres?: string[];
          region?: string;
          language?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          display_name?: string;
          avatar_url?: string | null;
          bio?: string | null;
          member_since?: string;
          preferred_genres?: string[];
          region?: string;
          language?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          user_id: string;
          theme: string;
          accent_color: string;
          interface_density: string;
          autoplay_trailers: boolean;
          rating_system: string;
          streaming_region: string;
          email_notifications: boolean;
          push_notifications: boolean;
          profile_visibility: string;
          show_activity: boolean;
          show_watchlist: boolean;
          reduce_motion: boolean;
          high_contrast: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          theme?: string;
          accent_color?: string;
          interface_density?: string;
          autoplay_trailers?: boolean;
          rating_system?: string;
          streaming_region?: string;
          email_notifications?: boolean;
          push_notifications?: boolean;
          profile_visibility?: string;
          show_activity?: boolean;
          show_watchlist?: boolean;
          reduce_motion?: boolean;
          high_contrast?: boolean;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          theme?: string;
          accent_color?: string;
          interface_density?: string;
          autoplay_trailers?: boolean;
          rating_system?: string;
          streaming_region?: string;
          email_notifications?: boolean;
          push_notifications?: boolean;
          profile_visibility?: string;
          show_activity?: boolean;
          show_watchlist?: boolean;
          reduce_motion?: boolean;
          high_contrast?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          user_id: string;
          role: "admin" | "user";
          created_at: string;
        };
        Insert: {
          user_id: string;
          role?: "admin" | "user";
          created_at?: string;
        };
        Update: {
          user_id?: string;
          role?: "admin" | "user";
          created_at?: string;
        };
        Relationships: [];
      };
      movies: {
        Row: {
          id: string;
          tmdb_id: number;
          media_type: string;
          title: string;
          original_title: string | null;
          overview: string | null;
          poster_path: string | null;
          backdrop_path: string | null;
          release_date: string | null;
          runtime: number | null;
          vote_average: number | null;
          vote_count: number | null;
          genres: Json | null;
          metadata_updated_at: string;
        };
        Insert: {
          id?: string;
          tmdb_id: number;
          media_type?: string;
          title: string;
          original_title?: string | null;
          overview?: string | null;
          poster_path?: string | null;
          backdrop_path?: string | null;
          release_date?: string | null;
          runtime?: number | null;
          vote_average?: number | null;
          vote_count?: number | null;
          genres?: Json | null;
          metadata_updated_at?: string;
        };
        Update: {
          id?: string;
          tmdb_id?: number;
          media_type?: string;
          title?: string;
          original_title?: string | null;
          overview?: string | null;
          poster_path?: string | null;
          backdrop_path?: string | null;
          release_date?: string | null;
          runtime?: number | null;
          vote_average?: number | null;
          vote_count?: number | null;
          genres?: Json | null;
          metadata_updated_at?: string;
        };
        Relationships: [];
      };
      user_movies: {
        Row: {
          id: string;
          user_id: string;
          movie_id: string;
          tmdb_id: number;
          media_type?: "movie" | "tv";
          status: MovieStatus;
          is_favorite: boolean;
          personal_rating: number | null;
          review: string | null;
          watched_date: string | null;
          added_at: string;
          updated_at: string;
          import_batch_id?: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          movie_id: string;
          tmdb_id: number;
          media_type?: "movie" | "tv";
          status?: MovieStatus;
          is_favorite?: boolean;
          personal_rating?: number | null;
          review?: string | null;
          watched_date?: string | null;
          added_at?: string;
          updated_at?: string;
          import_batch_id?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          movie_id?: string;
          tmdb_id?: number;
          media_type?: "movie" | "tv";
          status?: MovieStatus;
          is_favorite?: boolean;
          personal_rating?: number | null;
          review?: string | null;
          watched_date?: string | null;
          added_at?: string;
          updated_at?: string;
          import_batch_id?: string | null;
        };
        Relationships: [];
      };
      collections: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          color: string;
          is_public: boolean;
          cover_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          color?: string;
          is_public?: boolean;
          cover_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string | null;
          color?: string;
          is_public?: boolean;
          cover_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      collection_movies: {
        Row: {
          id: string;
          collection_id: string;
          movie_id: string;
          tmdb_id: number;
          position: number;
          added_at: string;
        };
        Insert: {
          id?: string;
          collection_id: string;
          movie_id: string;
          tmdb_id: number;
          position?: number;
          added_at?: string;
        };
        Update: {
          id?: string;
          collection_id?: string;
          movie_id?: string;
          tmdb_id?: number;
          position?: number;
          added_at?: string;
        };
        Relationships: [];
      };
      movie_activities: {
        Row: {
          id: string;
          user_id: string;
          movie_id: string | null;
          tmdb_id: number | null;
          activity_type: "viewed" | "added" | "watched";
          occurred_at: string;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          movie_id?: string | null;
          tmdb_id?: number | null;
          activity_type: "viewed" | "added" | "watched";
          occurred_at?: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          movie_id?: string | null;
          tmdb_id?: number | null;
          activity_type?: "viewed" | "added" | "watched";
          occurred_at?: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          provider: string;
          provider_customer_id: string | null;
          provider_subscription_id: string | null;
          plan: "free" | "pro" | "premium";
          status: "active" | "canceled" | "past_due" | "trialing";
          current_period_start: string | null;
          current_period_end: string | null;
          cancel_at_period_end: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          provider?: string;
          provider_customer_id?: string | null;
          provider_subscription_id?: string | null;
          plan?: "free" | "pro" | "premium";
          status?: "active" | "canceled" | "past_due" | "trialing";
          current_period_start?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          provider?: string;
          provider_customer_id?: string | null;
          provider_subscription_id?: string | null;
          plan?: "free" | "pro" | "premium";
          status?: "active" | "canceled" | "past_due" | "trialing";
          current_period_start?: string | null;
          current_period_end?: string | null;
          cancel_at_period_end?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_featured_spotlight: {
        Row: {
          id: string;
          tmdb_id: number;
          title: string;
          poster_path: string | null;
          backdrop_path: string | null;
          priority: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          tmdb_id: number;
          title: string;
          poster_path?: string | null;
          backdrop_path?: string | null;
          priority?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          tmdb_id?: number;
          title?: string;
          poster_path?: string | null;
          backdrop_path?: string | null;
          priority?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_announcements: {
        Row: {
          id: string;
          title: string;
          body: string;
          type: "info" | "warning" | "success";
          target: "all" | "pro" | "premium";
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          type?: "info" | "warning" | "success";
          target?: "all" | "pro" | "premium";
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          body?: string;
          type?: "info" | "warning" | "success";
          target?: "all" | "pro" | "premium";
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_feature_flags: {
        Row: {
          id: string;
          key: string;
          name: string;
          description: string | null;
          enabled: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          key: string;
          name: string;
          description?: string | null;
          enabled?: boolean;
          updated_at?: string;
        };
        Update: {
          id?: string;
          key?: string;
          name?: string;
          description?: string | null;
          enabled?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_moderation_records: {
        Row: {
          id: string;
          author: string;
          body: string;
          target_title: string;
          flag_reason: string | null;
          status: "pending" | "dismissed" | "removed";
          created_at: string;
        };
        Insert: {
          id?: string;
          author: string;
          body: string;
          target_title: string;
          flag_reason?: string | null;
          status?: "pending" | "dismissed" | "removed";
          created_at?: string;
        };
        Update: {
          id?: string;
          author?: string;
          body?: string;
          target_title?: string;
          flag_reason?: string | null;
          status?: "pending" | "dismissed" | "removed";
          created_at?: string;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          admin_user_id: string;
          action: string;
          target_type: string;
          target_id: string | null;
          details: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id: string;
          action: string;
          target_type: string;
          target_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string;
          action?: string;
          target_type?: string;
          target_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      import_batches: {
        Row: {
          id: string;
          user_id: string;
          filename: string | null;
          imported_at: string;
          added_tmdb_ids: number[];
          updated_tmdb_ids: number[];
          updated_snapshots: Json;
          skipped_tmdb_ids: number[];
          collection_ids: string[];
          activity_ids: string[];
          total_parsed: number;
          unmatched_count: number;
          status: "completed" | "partial" | "undone" | "failed";
          removed_count: number;
          undone_at: string | null;
          error_message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          filename?: string | null;
          imported_at?: string;
          added_tmdb_ids?: number[];
          updated_tmdb_ids?: number[];
          updated_snapshots?: Json;
          skipped_tmdb_ids?: number[];
          collection_ids?: string[];
          activity_ids?: string[];
          total_parsed?: number;
          unmatched_count?: number;
          status?: "completed" | "partial" | "undone" | "failed";
          removed_count?: number;
          undone_at?: string | null;
          error_message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          filename?: string | null;
          imported_at?: string;
          added_tmdb_ids?: number[];
          updated_tmdb_ids?: number[];
          updated_snapshots?: Json;
          skipped_tmdb_ids?: number[];
          collection_ids?: string[];
          activity_ids?: string[];
          total_parsed?: number;
          unmatched_count?: number;
          status?: "completed" | "partial" | "undone" | "failed";
          removed_count?: number;
          undone_at?: string | null;
          error_message?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: { user_uid?: string };
        Returns: boolean;
      };
      ensure_movie_catalog_entry: {
        Args: {
          p_tmdb_id: number;
          p_title: string;
          p_original_title?: string | null;
          p_overview?: string | null;
          p_poster_path?: string | null;
          p_backdrop_path?: string | null;
          p_release_date?: string | null;
          p_runtime?: number | null;
          p_vote_average?: number | null;
          p_vote_count?: number | null;
          p_genres?: Json | null;
          p_media_type?: "movie" | "tv";
        };
        Returns: string;
      };
      undo_import_batch: {
        Args: {
          p_batch_id: string;
          p_tmdb_ids?: number[] | null;
          p_remove_collections?: boolean;
          p_remove_activities?: boolean;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
