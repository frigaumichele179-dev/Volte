import { supabase, isSupabaseConfigured } from "./supabase";

export function subscribeToConversation(
  conversationId: string,
  onMessage: (msg: any) => void
) {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const channel = supabase.channel(`conv:${conversationId}`);
  
  channel
    .on("broadcast", { event: "message" }, (payload) => {
      if (payload.payload) {
        onMessage(payload.payload);
      }
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export async function broadcastMessage(conversationId: string, message: any) {
  if (!isSupabaseConfigured || !supabase) return;
  const channel = supabase.channel(`conv:${conversationId}`);
  
  // To broadcast reliably we just use the channel if it's already subscribed, 
  // or we subscribe and send. For simplicity, just subscribe and send.
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      channel.send({
        type: "broadcast",
        event: "message",
        payload: message,
      });
    }
  });
}

export function subscribeToLive(streamId: string, onReaction: (emoji: string) => void) {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const channel = supabase.channel(`live:${streamId}`);
  channel
    .on("broadcast", { event: "reaction" }, (payload) => {
      if (payload.payload?.emoji) {
        onReaction(payload.payload.emoji);
      }
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export async function broadcastReaction(streamId: string, emoji: string) {
  if (!isSupabaseConfigured || !supabase) return;
  const channel = supabase.channel(`live:${streamId}`);
  
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      channel.send({
        type: "broadcast",
        event: "reaction",
        payload: { emoji },
      });
    }
  });
}
