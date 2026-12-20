export type PostType = "reel" | "carousel" | "slideshow";
export const POST_TYPES: PostType[] = ["reel", "carousel", "slideshow"];
export const TYPE_LABEL: Record<PostType, string> = { reel: "Reels", carousel: "Carousels", slideshow: "Slideshows" };
export const TYPE_ONE: Record<PostType, string> = { reel: "Reel", carousel: "Carousel", slideshow: "Slideshow" };

export type Stage = "idea" | "script" | "production" | "ready" | "scheduled" | "live" | "spare" | "requested";
/** Stages you can pick by hand. "spare" (made ahead by the daily run, used by Make one) and "requested" (Make one with no spare left) are set by the app. */
export const STAGES: Stage[] = ["idea", "script", "production", "ready", "scheduled", "live"];

export type Account = {
  id: string; username: string; display_name: string | null; ig_user_id: string | null;
  language: string; timezone: string; active: boolean;
  last_synced_at: string | null; last_sync_error: string | null;
};
export type Slot = { id: string; account_id: string; post_type: PostType; time_of_day: string };
export type Item = {
  id: string; account_id: string; post_type: PostType; title: string; stage: Stage;
  queue_position: number; media_paths: string[]; cover_path: string | null;
  selected_hook: number | null; selected_caption: number | null; song_added: boolean;
  scheduled_for: string | null; posted_at: string | null; permalink: string | null;
  ig_media_id: string | null; notes: string | null; created_at: string;
  song_path?: string | null; song_title?: string | null; song_start?: number; ai_label?: boolean;
  ig_container_id?: string | null; publish_status?: "processing" | "error" | "published" | null; publish_error?: string | null; ig_song_id?: string | null;
};
export type TrendingSong = { id: string; language: string; week_of: string; rank: number; title: string; artist: string; basis: string; source_url: string | null; preview_url: string | null; apple_url: string | null };
export type Option = { id: string; content_id: string; kind: "hook" | "caption"; idx: number; body: string; media_path: string | null };
export type IgMedia = { id: string; account_id: string; post_type: PostType | null; caption: string | null; permalink: string | null; thumbnail_url: string | null; posted_at: string; content_id: string | null };
