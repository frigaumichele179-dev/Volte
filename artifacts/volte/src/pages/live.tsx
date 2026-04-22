import { useState, useEffect, useRef, useMemo } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/lib/auth-theme-context";
import { ArrowLeft, Send, Radio, Users, X, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UnifiedPlayer, MediaSource } from "@/components/UnifiedPlayer";
import {
  LiveRoom,
  LiveState,
  LiveComment,
  detectMediaKind,
} from "@/lib/live-room";
import { isSupabaseConfigured } from "@/lib/supabase";

const EMOJIS = ["❤️", "🔥", "😂", "👏", "⭐"];

export default function LiveView() {
  const [, setLocation] = useLocation();
  const { user: me } = useApp();

  const [state, setState] = useState<LiveState>({ active: false });
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [viewers, setViewers] = useState(1);
  const [inputText, setInputText] = useState("");
  const [flyingEmojis, setFlyingEmojis] = useState<{ id: string; emoji: string; left: number }[]>(
    []
  );
  const [showStartForm, setShowStartForm] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");

  const stateRef = useRef<LiveState>({ active: false });
  const roomRef = useRef<LiveRoom | null>(null);
  const commentsScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    if (!me) return;
    const room = new LiveRoom(me.id, {
      onState: (s) => setState(s),
      onComment: (c) =>
        setComments((prev) => {
          if (prev.some((p) => p.id === c.id)) return prev;
          return [...prev.slice(-49), c];
        }),
      onReaction: ({ emoji }) => {
        const id = crypto.randomUUID();
        const left = 70 + Math.random() * 25;
        setFlyingEmojis((prev) => [...prev, { id, emoji, left }]);
        setTimeout(() => {
          setFlyingEmojis((prev) => prev.filter((e) => e.id !== id));
        }, 2800);
      },
      onPresenceChange: (count) => setViewers(Math.max(1, count)),
      onStateRequest: () => {
        const cur = stateRef.current;
        if (cur.active && cur.broadcasterId === me.id) {
          room.publishState(cur);
        }
      },
    });
    room.connect();
    roomRef.current = room;
    return () => {
      const cur = stateRef.current;
      if (cur.active && cur.broadcasterId === me.id) {
        room.publishState({ active: false });
      }
      room.disconnect();
      roomRef.current = null;
    };
  }, [me?.id]);

  useEffect(() => {
    const el = commentsScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [comments.length]);

  const mediaSource: MediaSource | null = useMemo(() => {
    if (!state.active) return null;
    return { kind: state.kind, value: state.url } as MediaSource;
  }, [state]);

  const isBroadcaster = state.active && me && state.broadcasterId === me.id;

  const handleStartLive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim() || !me || !roomRef.current) return;
    const kind = detectMediaKind(linkUrl);
    const newState: LiveState = {
      active: true,
      kind,
      url: linkUrl.trim(),
      title: linkTitle.trim() || "Diretta di " + me.name,
      broadcasterId: me.id,
      broadcasterName: me.name,
      broadcasterAvatar: me.avatar,
      startedAt: Date.now(),
    };
    setState(newState);
    roomRef.current.publishState(newState);
    setShowStartForm(false);
    setLinkUrl("");
    setLinkTitle("");
  };

  const handleEndLive = () => {
    if (!roomRef.current) return;
    const ended: LiveState = { active: false };
    setState(ended);
    roomRef.current.publishState(ended);
  };

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !me || !roomRef.current) return;
    const c: LiveComment = {
      id: crypto.randomUUID(),
      userId: me.id,
      userName: me.name,
      userAvatar: me.avatar,
      text: inputText.trim(),
      ts: Date.now(),
    };
    setComments((prev) => [...prev.slice(-49), c]);
    roomRef.current.sendComment(c);
    setInputText("");
  };

  const handleReact = (emoji: string) => {
    if (!roomRef.current) return;
    const id = crypto.randomUUID();
    const left = 70 + Math.random() * 25;
    setFlyingEmojis((prev) => [...prev, { id, emoji, left }]);
    setTimeout(() => {
      setFlyingEmojis((prev) => prev.filter((e) => e.id !== id));
    }, 2800);
    roomRef.current.sendReaction(emoji);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col text-white">
      {/* Header */}
      <header className="relative z-30 flex items-center justify-between p-3 bg-black/80 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full text-white hover:bg-white/10 shrink-0"
            onClick={() => setLocation("/")}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          {state.active ? (
            <>
              {state.broadcasterAvatar && (
                <Avatar className="w-9 h-9 border-2 border-primary shrink-0">
                  <AvatarImage src={state.broadcasterAvatar} />
                  <AvatarFallback>{state.broadcasterName[0]}</AvatarFallback>
                </Avatar>
              )}
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{state.broadcasterName}</p>
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 bg-red-500 rounded text-[10px] font-bold uppercase animate-pulse">
                    Live
                  </span>
                  <span className="text-[11px] text-white/80 flex items-center gap-1">
                    <Users className="w-3 h-3" /> {viewers}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <h1 className="font-semibold text-base">Diretta</h1>
          )}
        </div>

        {isBroadcaster && (
          <Button
            onClick={handleEndLive}
            size="sm"
            variant="destructive"
            className="rounded-full text-xs h-8"
          >
            Termina
          </Button>
        )}
      </header>

      {/* Player area */}
      <div className="relative bg-zinc-950 aspect-video w-full flex items-center justify-center overflow-hidden">
        {mediaSource ? (
          <UnifiedPlayer source={mediaSource} className="absolute inset-0 w-full h-full" />
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
              <Radio className="w-8 h-8 text-white/60" />
            </div>
            <div>
              <p className="font-semibold text-base">Nessuna diretta in corso</p>
              <p className="text-xs text-white/60 mt-1">
                {showStartForm ? "Inserisci un link e avvia la diretta" : "Avvia tu una diretta!"}
              </p>
            </div>
            {!showStartForm && (
              <Button
                onClick={() => setShowStartForm(true)}
                className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-5"
              >
                <Radio className="w-4 h-4 mr-2" /> Avvia diretta
              </Button>
            )}
          </div>
        )}

        {/* Flying emojis layer */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <AnimatePresence>
            {flyingEmojis.map((item) => (
              <motion.div
                key={item.id}
                initial={{ y: 20, opacity: 1, scale: 0.6 }}
                animate={{
                  y: -260,
                  x: (Math.random() - 0.5) * 80,
                  opacity: 0,
                  scale: 1.4 + Math.random() * 0.6,
                }}
                transition={{ duration: 2.5, ease: "easeOut" }}
                className="absolute text-3xl drop-shadow-md"
                style={{ left: `${item.left}%`, bottom: 10 }}
              >
                {item.emoji}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {state.active && state.title && (
          <div className="absolute top-3 left-3 right-3 pointer-events-none">
            <h2 className="text-white font-semibold text-sm drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] line-clamp-2">
              {state.title}
            </h2>
          </div>
        )}
      </div>

      {/* Start broadcast form */}
      {showStartForm && !state.active && (
        <div className="bg-zinc-900 border-t border-white/10 p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="font-semibold text-sm flex items-center gap-2">
              <LinkIcon className="w-4 h-4" /> Avvia diretta da link
            </p>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-white/70 hover:bg-white/10"
              onClick={() => setShowStartForm(false)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
          <form onSubmit={handleStartLive} className="flex flex-col gap-2">
            <Input
              autoFocus
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="URL YouTube, Vimeo, Twitch o video .mp4"
              className="bg-zinc-800 border-white/10 text-white placeholder:text-white/40"
            />
            <Input
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Titolo della diretta (opzionale)"
              className="bg-zinc-800 border-white/10 text-white placeholder:text-white/40"
            />
            <Button
              type="submit"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
              disabled={!linkUrl.trim()}
            >
              <Radio className="w-4 h-4 mr-2" /> Vai live
            </Button>
            {!isSupabaseConfigured && (
              <p className="text-[11px] text-amber-400 text-center">
                Realtime non configurato: gli altri utenti non vedranno la diretta.
              </p>
            )}
          </form>
        </div>
      )}

      {/* Comments + composer */}
      <div className="flex-1 flex flex-col min-h-0 bg-zinc-950">
        <div
          ref={commentsScrollRef}
          className="flex-1 overflow-y-auto px-3 py-3 space-y-2 no-scrollbar"
        >
          {comments.length === 0 ? (
            <p className="text-center text-white/40 text-xs mt-6">
              Nessun commento. Scrivi tu il primo!
            </p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex items-start gap-2">
                <Avatar className="w-7 h-7 shrink-0 mt-0.5">
                  <AvatarImage src={c.userAvatar} />
                  <AvatarFallback className="text-[10px]">{c.userName[0]}</AvatarFallback>
                </Avatar>
                <div className="bg-white/5 rounded-2xl rounded-tl-sm px-3 py-1.5 max-w-[85%]">
                  <p className="text-[11px] font-semibold text-primary leading-tight">
                    {c.userName}
                  </p>
                  <p className="text-sm text-white/90 leading-snug break-words">{c.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-3 pt-2 pb-3 border-t border-white/10 bg-zinc-900/80 backdrop-blur-md pb-safe">
          <div className="flex gap-2 mb-2 justify-center">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => handleReact(emoji)}
                className="w-10 h-10 rounded-full bg-white/5 hover:bg-primary/20 flex items-center justify-center text-xl active:scale-90 transition-all border border-white/10"
              >
                {emoji}
              </button>
            ))}
          </div>
          <form onSubmit={handleSendComment} className="flex gap-2 items-center">
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Scrivi un commento..."
              className="flex-1 bg-white/10 border border-white/10 rounded-full px-4 h-10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-primary"
            />
            <Button
              type="submit"
              size="icon"
              className="rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shrink-0 h-10 w-10"
              disabled={!inputText.trim()}
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
