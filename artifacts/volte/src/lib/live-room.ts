import { supabase, isSupabaseConfigured } from "./supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";

export type LiveState =
  | { active: false }
  | {
      active: true;
      kind: "youtube" | "vimeo" | "twitch" | "video" | "camera";
      url?: string;
      title: string;
      broadcasterId: string;
      broadcasterName: string;
      broadcasterAvatar?: string;
      startedAt: number;
    };

export interface LiveComment {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string;
  ts: number;
}

export interface LiveReaction {
  emoji: string;
  userId: string;
}

export type SignalPayload =
  | { kind: "offer"; sdp: RTCSessionDescriptionInit }
  | { kind: "answer"; sdp: RTCSessionDescriptionInit }
  | { kind: "ice"; candidate: RTCIceCandidateInit };

export interface SignalMessage {
  to: string;
  from: string;
  data: SignalPayload;
}

const ROOM = "main";

interface LiveRoomHandlers {
  onState?: (state: LiveState) => void;
  onComment?: (c: LiveComment) => void;
  onReaction?: (r: LiveReaction) => void;
  onPresenceChange?: (count: number) => void;
  onStateRequest?: (fromUserId: string) => void;
  onJoinRequest?: (viewerId: string) => void;
  onSignal?: (msg: SignalMessage) => void;
}

export class LiveRoom {
  private channel: RealtimeChannel | null = null;
  private subscribed = false;
  private pendingActions: Array<() => void> = [];

  constructor(public userId: string, private handlers: LiveRoomHandlers) {}

  connect() {
    if (!isSupabaseConfigured || !supabase) return;
    if (this.channel) return;

    const ch = supabase.channel(`live-room:${ROOM}`, {
      config: { presence: { key: this.userId } },
    });
    this.channel = ch;

    ch.on("broadcast", { event: "state" }, ({ payload }) => {
      this.handlers.onState?.(payload as LiveState);
    });
    ch.on("broadcast", { event: "comment" }, ({ payload }) => {
      this.handlers.onComment?.(payload as LiveComment);
    });
    ch.on("broadcast", { event: "reaction" }, ({ payload }) => {
      this.handlers.onReaction?.(payload as LiveReaction);
    });
    ch.on("broadcast", { event: "request_state" }, ({ payload }) => {
      this.handlers.onStateRequest?.((payload as any)?.from ?? "");
    });
    ch.on("broadcast", { event: "join" }, ({ payload }) => {
      const p = payload as { viewerId: string };
      if (p.viewerId && p.viewerId !== this.userId) {
        this.handlers.onJoinRequest?.(p.viewerId);
      }
    });
    ch.on("broadcast", { event: "signal" }, ({ payload }) => {
      const msg = payload as SignalMessage;
      if (msg.to === this.userId) this.handlers.onSignal?.(msg);
    });
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      this.handlers.onPresenceChange?.(Object.keys(state).length);
    });

    ch.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        this.subscribed = true;
        await ch.track({ online_at: new Date().toISOString() });
        ch.send({
          type: "broadcast",
          event: "request_state",
          payload: { from: this.userId },
        });
        for (const fn of this.pendingActions) fn();
        this.pendingActions = [];
      }
    });
  }

  disconnect() {
    if (this.channel && supabase) supabase.removeChannel(this.channel);
    this.channel = null;
    this.subscribed = false;
  }

  private send(event: string, payload: unknown) {
    const fn = () => {
      this.channel?.send({ type: "broadcast", event, payload });
    };
    if (this.subscribed) fn();
    else this.pendingActions.push(fn);
  }

  publishState(state: LiveState) {
    this.send("state", state);
  }
  sendComment(c: LiveComment) {
    this.send("comment", c);
  }
  sendReaction(emoji: string) {
    this.send("reaction", { emoji, userId: this.userId });
  }
  sendJoin() {
    this.send("join", { viewerId: this.userId });
  }
  sendSignal(to: string, data: SignalPayload) {
    this.send("signal", { to, from: this.userId, data });
  }
}

export function detectMediaKind(url: string): "youtube" | "vimeo" | "twitch" | "video" {
  const u = url.toLowerCase();
  if (u.includes("youtube.com") || u.includes("youtu.be")) return "youtube";
  if (u.includes("vimeo.com")) return "vimeo";
  if (u.includes("twitch.tv")) return "twitch";
  return "video";
}

export const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];
