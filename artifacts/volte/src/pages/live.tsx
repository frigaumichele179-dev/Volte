import { useState, useEffect, useRef, useMemo } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/lib/auth-theme-context";
import {
  ArrowLeft,
  Send,
  Radio,
  Users,
  X,
  Link as LinkIcon,
  Video as VideoIcon,
  CameraOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UnifiedPlayer, MediaSource } from "@/components/UnifiedPlayer";
import {
  LiveRoom,
  LiveState,
  LiveComment,
  detectMediaKind,
  ICE_SERVERS,
  SignalMessage,
} from "@/lib/live-room";
import { isSupabaseConfigured } from "@/lib/supabase";

const EMOJIS = ["❤️", "🔥", "😂", "👏", "⭐"];

type Mode = "url" | "camera";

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
  const [startMode, setStartMode] = useState<Mode>("url");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [cameraError, setCameraError] = useState("");

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const stateRef = useRef<LiveState>({ active: false });
  const roomRef = useRef<LiveRoom | null>(null);
  const commentsScrollRef = useRef<HTMLDivElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  // Broadcaster: viewerId -> RTCPeerConnection
  const viewerPcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  // Viewer: single PC to broadcaster
  const viewerPcRef = useRef<RTCPeerConnection | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  // ------- WebRTC helpers -------
  const closeAllViewerPcs = () => {
    viewerPcsRef.current.forEach((pc) => pc.close());
    viewerPcsRef.current.clear();
  };

  const closeViewerPc = () => {
    viewerPcRef.current?.close();
    viewerPcRef.current = null;
    setRemoteStream(null);
  };

  const stopLocalStream = () => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    setLocalStream(null);
  };

  const handleJoinRequest = async (viewerId: string) => {
    const cur = stateRef.current;
    const room = roomRef.current;
    const stream = localStreamRef.current;
    if (!room || !cur.active || cur.broadcasterId !== me?.id || cur.kind !== "camera") return;
    if (!stream) return;
    if (viewerPcsRef.current.has(viewerId)) {
      viewerPcsRef.current.get(viewerId)?.close();
    }
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    viewerPcsRef.current.set(viewerId, pc);
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.onicecandidate = (e) => {
      if (e.candidate) room.sendSignal(viewerId, { kind: "ice", candidate: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (["failed", "closed", "disconnected"].includes(pc.connectionState)) {
        pc.close();
        viewerPcsRef.current.delete(viewerId);
      }
    };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    room.sendSignal(viewerId, { kind: "offer", sdp: offer });
  };

  const handleSignal = async (msg: SignalMessage) => {
    const cur = stateRef.current;
    const room = roomRef.current;
    if (!room || !cur.active || cur.kind !== "camera") return;

    const isBroadcaster = cur.broadcasterId === me?.id;

    if (isBroadcaster) {
      const pc = viewerPcsRef.current.get(msg.from);
      if (!pc) return;
      if (msg.data.kind === "answer") {
        try {
          await pc.setRemoteDescription(msg.data.sdp);
        } catch (err) {
          console.error("setRemoteDescription answer failed", err);
        }
      } else if (msg.data.kind === "ice") {
        try {
          await pc.addIceCandidate(msg.data.candidate);
        } catch {
          /* ignore */
        }
      }
      return;
    }

    // Viewer side: signal must come from broadcaster
    if (msg.from !== cur.broadcasterId) return;

    if (msg.data.kind === "offer") {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      viewerPcRef.current?.close();
      viewerPcRef.current = pc;
      const incoming = new MediaStream();
      setRemoteStream(incoming);
      pc.ontrack = (e) => {
        e.streams[0]?.getTracks().forEach((t) => {
          if (!incoming.getTracks().includes(t)) incoming.addTrack(t);
        });
        setRemoteStream(new MediaStream(incoming.getTracks()));
      };
      pc.onicecandidate = (e) => {
        if (e.candidate)
          room.sendSignal(cur.broadcasterId, { kind: "ice", candidate: e.candidate.toJSON() });
      };
      pc.onconnectionstatechange = () => {
        if (["failed", "closed", "disconnected"].includes(pc.connectionState)) {
          if (viewerPcRef.current === pc) closeViewerPc();
        }
      };
      try {
        await pc.setRemoteDescription(msg.data.sdp);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        room.sendSignal(cur.broadcasterId, { kind: "answer", sdp: answer });
      } catch (err) {
        console.error("answer flow failed", err);
      }
    } else if (msg.data.kind === "ice") {
      const pc = viewerPcRef.current;
      if (!pc) return;
      try {
        await pc.addIceCandidate(msg.data.candidate);
      } catch {
        /* ignore */
      }
    }
  };

  // ------- Connect to room -------
  useEffect(() => {
    if (!me) return;
    const room = new LiveRoom(me.id, {
      onState: (s) => {
        const prev = stateRef.current;
        setState(s);
        // If we were viewing a camera stream and broadcaster ended/changed → cleanup viewer PC
        if (prev.active && prev.kind === "camera" && (!s.active || s.kind !== "camera" || (s.active && s.broadcasterId !== prev.broadcasterId))) {
          closeViewerPc();
        }
        // If a brand-new camera broadcast started and we're not the broadcaster, send join.
        if (s.active && s.kind === "camera" && s.broadcasterId !== me.id) {
          setTimeout(() => roomRef.current?.sendJoin(), 200);
        }
      },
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
          roomRef.current?.publishState(cur);
        }
      },
      onJoinRequest: (viewerId) => {
        handleJoinRequest(viewerId).catch((e) => console.error(e));
      },
      onSignal: (msg) => {
        handleSignal(msg).catch((e) => console.error(e));
      },
    });
    room.connect();
    roomRef.current = room;

    return () => {
      const cur = stateRef.current;
      if (cur.active && cur.broadcasterId === me.id) {
        room.publishState({ active: false });
      }
      closeAllViewerPcs();
      closeViewerPc();
      stopLocalStream();
      room.disconnect();
      roomRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);

  useEffect(() => {
    const el = commentsScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [comments.length]);

  // ------- Player source -------
  const mediaSource: MediaSource | null = useMemo(() => {
    if (!state.active) return null;
    if (state.kind === "camera") {
      // Broadcaster: show local stream. Viewer: show remote stream once received.
      if (me && state.broadcasterId === me.id && localStream) {
        return { kind: "camera", value: localStream };
      }
      if (remoteStream && remoteStream.getTracks().length > 0) {
        return { kind: "camera", value: remoteStream };
      }
      return null;
    }
    return { kind: state.kind, value: state.url || "" } as MediaSource;
  }, [state, localStream, remoteStream, me?.id]);

  const isBroadcaster = state.active && me && state.broadcasterId === me.id;
  const isCameraConnecting =
    state.active && state.kind === "camera" && !isBroadcaster && !mediaSource;

  // ------- Actions -------
  const handleStartUrl = (e: React.FormEvent) => {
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

  const handleStartCamera = async () => {
    if (!me || !roomRef.current) return;
    setCameraError("");
    if (!window.isSecureContext) {
      setCameraError("La fotocamera richiede HTTPS. Apri l'app in una nuova scheda.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Fotocamera non disponibile in questa visualizzazione. Apri l'app in una nuova scheda."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: true,
      });
      setLocalStream(stream);
      const newState: LiveState = {
        active: true,
        kind: "camera",
        title: linkTitle.trim() || "Diretta di " + me.name,
        broadcasterId: me.id,
        broadcasterName: me.name,
        broadcasterAvatar: me.avatar,
        startedAt: Date.now(),
      };
      setState(newState);
      roomRef.current.publishState(newState);
      setShowStartForm(false);
      setLinkTitle("");
    } catch (err: any) {
      const name = err?.name || "Error";
      if (name === "NotAllowedError") {
        setCameraError(
          "Permesso negato. L'anteprima blocca la fotocamera: apri l'app in una nuova scheda."
        );
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setCameraError("Nessuna fotocamera trovata su questo dispositivo.");
      } else if (name === "NotReadableError") {
        setCameraError("La fotocamera è già usata da un'altra app.");
      } else {
        setCameraError(`Errore fotocamera: ${err?.message || name}`);
      }
    }
  };

  const handleEndLive = () => {
    if (!roomRef.current) return;
    closeAllViewerPcs();
    stopLocalStream();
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
        ) : isCameraConnecting ? (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <div className="w-12 h-12 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm text-white/80">
              Connessione alla diretta di {state.active ? state.broadcasterName : ""}...
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
              <Radio className="w-8 h-8 text-white/60" />
            </div>
            <div>
              <p className="font-semibold text-base">Nessuna diretta in corso</p>
              <p className="text-xs text-white/60 mt-1">
                {showStartForm ? "Scegli come trasmettere" : "Avvia tu una diretta!"}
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
            <p className="font-semibold text-sm">Avvia diretta</p>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-white/70 hover:bg-white/10"
              onClick={() => {
                setShowStartForm(false);
                setCameraError("");
              }}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-3">
            <button
              onClick={() => setStartMode("url")}
              className={`flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium border transition-colors ${
                startMode === "url"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-zinc-800 text-white/80 border-white/10 hover:bg-zinc-700"
              }`}
            >
              <LinkIcon className="w-4 h-4" /> Link
            </button>
            <button
              onClick={() => setStartMode("camera")}
              className={`flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium border transition-colors ${
                startMode === "camera"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-zinc-800 text-white/80 border-white/10 hover:bg-zinc-700"
              }`}
            >
              <VideoIcon className="w-4 h-4" /> Fotocamera
            </button>
          </div>

          {startMode === "url" ? (
            <form onSubmit={handleStartUrl} className="flex flex-col gap-2">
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
            </form>
          ) : (
            <div className="flex flex-col gap-2">
              <Input
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="Titolo della diretta (opzionale)"
                className="bg-zinc-800 border-white/10 text-white placeholder:text-white/40"
              />
              <Button
                onClick={handleStartCamera}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <VideoIcon className="w-4 h-4 mr-2" /> Avvia dalla fotocamera
              </Button>
              {cameraError && (
                <p className="text-[11px] text-red-400 text-center flex items-center justify-center gap-1">
                  <CameraOff className="w-3 h-3" /> {cameraError}
                </p>
              )}
            </div>
          )}

          {!isSupabaseConfigured && (
            <p className="text-[11px] text-amber-400 text-center mt-2">
              Realtime non configurato: gli altri utenti non vedranno la diretta.
            </p>
          )}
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
