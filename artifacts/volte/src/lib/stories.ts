import { supabase, isSupabaseConfigured } from "./supabase";

export type StoryRow = {
  id: string;
  user_id: string;
  user_name: string;
  user_avatar?: string | null;
  media_url: string;
  media_kind: "image" | "video";
  created_at: string;
  expires_at: string;
};

const BUCKET = "stories";

export async function fetchStories(): Promise<StoryRow[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("stories")
    .select("*")
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data ?? []) as StoryRow[];
}

export async function fetchStoryById(id: string): Promise<StoryRow | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data } = await supabase
    .from("stories")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return (data as StoryRow) ?? null;
}

export function subscribeStories(onChange: () => void): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const ch = supabase
    .channel("stories_changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "stories" },
      () => onChange()
    )
    .subscribe();
  return () => {
    if (supabase) supabase.removeChannel(ch);
  };
}

export async function uploadStoryFile(file: File, userId: string): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const ext = (file.name.split(".").pop() || "bin").toLowerCase();
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    console.error("Story upload failed:", error.message);
    return null;
  }
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function createStory(
  author: { id: string; name: string; avatar?: string },
  mediaUrl: string,
  kind: "image" | "video"
): Promise<StoryRow | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from("stories")
    .insert({
      user_id: author.id,
      user_name: author.name,
      user_avatar: author.avatar ?? null,
      media_url: mediaUrl,
      media_kind: kind,
    })
    .select("*")
    .single();
  if (error) return null;
  return data as StoryRow;
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Adesso";
  if (m < 60) return `${m} min fa`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h fa`;
  return `${Math.floor(h / 24)} g fa`;
}
