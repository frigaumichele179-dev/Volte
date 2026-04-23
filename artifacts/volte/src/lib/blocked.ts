import { supabase, isSupabaseConfigured } from "./supabase";

export async function fetchBlocked(userId: string): Promise<string[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from("blocked_users")
    .select("blocked_id")
    .eq("blocker_id", userId);
  if (error) return [];
  return (data ?? []).map((r: any) => r.blocked_id);
}

export async function addBlock(userId: string, blockedId: string) {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase
    .from("blocked_users")
    .upsert(
      { blocker_id: userId, blocked_id: blockedId },
      { onConflict: "blocker_id,blocked_id" }
    );
}

export async function removeBlock(userId: string, blockedId: string) {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase
    .from("blocked_users")
    .delete()
    .eq("blocker_id", userId)
    .eq("blocked_id", blockedId);
}

export function subscribeBlocked(userId: string, onChange: () => void): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};
  const ch = supabase
    .channel(`blocked_${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "blocked_users", filter: `blocker_id=eq.${userId}` },
      () => onChange()
    )
    .subscribe();
  return () => {
    if (supabase) supabase.removeChannel(ch);
  };
}
