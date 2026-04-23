import { supabase, isSupabaseConfigured } from "./supabase";

export type LiveCommentRow = {
  id: string;
  stream_id: string;
  user_id: string;
  user_name: string;
  user_avatar?: string | null;
  content?: string | null;
  reaction_type?: string | null;
  created_at: string;
};

export async function fetchLiveComments(streamId: string): Promise<LiveCommentRow[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from("live_comments")
    .select("*")
    .eq("stream_id", streamId)
    .is("reaction_type", null)
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) return [];
  return (data ?? []) as LiveCommentRow[];
}

export function subscribeLiveComments(
  streamId: string,
  onRow: (row: LiveCommentRow) => void
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const ch = supabase
    .channel(`live_comments_${streamId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "live_comments", filter: `stream_id=eq.${streamId}` },
      (payload) => onRow(payload.new as LiveCommentRow)
    )
    .subscribe();
  return () => {
    if (supabase) supabase.removeChannel(ch);
  };
}

type Author = { id: string; name: string; avatar?: string };

export async function postLiveComment(streamId: string, author: Author, content: string) {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from("live_comments").insert({
    stream_id: streamId,
    user_id: author.id,
    user_name: author.name,
    user_avatar: author.avatar ?? null,
    content,
    reaction_type: null,
  });
}

export async function postLiveReaction(streamId: string, author: Author, emoji: string) {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from("live_comments").insert({
    stream_id: streamId,
    user_id: author.id,
    user_name: author.name,
    user_avatar: author.avatar ?? null,
    content: null,
    reaction_type: emoji,
  });
}
