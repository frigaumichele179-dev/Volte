import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { MOCK_STREAMS, MOCK_USERS } from "@/lib/mock-data";
import { useApp } from "@/lib/auth-theme-context";
import { X, Heart, Flame, Smile, Star, Send, CameraOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UnifiedPlayer, MediaSource } from "@/components/UnifiedPlayer";
import { subscribeToLive, broadcastReaction } from "@/lib/realtime";

const EMOJIS = ["❤️", "🔥", "😂", "👏", "⭐"];

export default function LiveView({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const { user: me } = useApp();
  
  const [source, setSource] = useState<MediaSource | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [title, setTitle] = useState("Live Stream");
  const [streamerName, setStreamerName] = useState(me?.name || "Utente");
  const [streamerAvatar, setStreamerAvatar] = useState(me?.avatar);
  const [viewers, setViewers] = useState(0);

  const [chatMessages, setChatMessages] = useState([
    { id: "1", user: "Marco", text: "Grandeee!" },
    { id: "2", user: "Sofia", text: "Che spettacolo" },
  ]);
  const [inputText, setInputText] = useState("");
  const [flyingEmojis, setFlyingEmojis] = useState<{id: string, emoji: string, left: number}[]>([]);
  
  // Parse query params for link
  const queryParams = new URLSearchParams(window.location.search);
  const urlParam = queryParams.get("url");

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
      setSource({ kind: "camera", value: stream });
      setErrorMsg("");
    } catch (err: any) {
      setErrorMsg("Permesso negato o fotocamera non disponibile.");
    }
  };

  useEffect(() => {
    if (id === "camera") {
      setTitle("La tua diretta");
      setViewers(0);
      startCamera();
    } else if (id === "link" && urlParam) {
      setTitle("Video Esterno");
      setStreamerName("Esterno");
      setStreamerAvatar(undefined);
      setViewers(Math.floor(Math.random() * 500));
      
      const decodedUrl = decodeURIComponent(urlParam);
      if (decodedUrl.includes("youtube.com") || decodedUrl.includes("youtu.be")) {
        setSource({ kind: "youtube", value: decodedUrl });
      } else if (decodedUrl.includes("vimeo.com")) {
        setSource({ kind: "vimeo", value: decodedUrl });
      } else if (decodedUrl.includes("twitch.tv")) {
        setSource({ kind: "twitch", value: decodedUrl });
      } else {
        setSource({ kind: "video", value: decodedUrl });
      }
    } else {
      // Mock stream
      const stream = MOCK_STREAMS.find(s => s.id === id);
      if (stream) {
        setTitle(stream.title);
        setViewers(stream.viewers);
        const streamer = MOCK_USERS.find(u => u.id === stream.userId);
        if (streamer) {
          setStreamerName(streamer.name);
          setStreamerAvatar(streamer.avatar);
        }
        // Just use a dummy video URL for seeded streams, e.g. youtube
        setSource({ kind: "youtube", value: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
      }
    }

    return () => {
      // Cleanup camera on unmount
      if (source?.kind === "camera") {
        const stream = source.value as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [id, urlParam]);

  // Realtime Reactions
  useEffect(() => {
    if (!id || id === "camera") return; // For camera, we don't have a real stream ID to subscribe to in this demo, but we could use a random one.
    
    const streamId = id === "link" ? urlParam || "link" : id;
    
    const unsubscribe = subscribeToLive(streamId, (emoji) => {
      const newId = crypto.randomUUID();
      const left = 70 + Math.random() * 20;
      setFlyingEmojis(prev => [...prev, { id: newId, emoji, left }]);
      setTimeout(() => {
        setFlyingEmojis(prev => prev.filter(e => e.id !== newId));
      }, 3000);
    });
    
    return () => unsubscribe();
  }, [id, urlParam]);

  // Simulated chat messages
  useEffect(() => {
    const interval = setInterval(() => {
      if (Math.random() > 0.6) {
        const randomUser = MOCK_USERS[Math.floor(Math.random() * MOCK_USERS.length)];
        const comments = ["Assurdo!", "Che figata", "Manda un saluto", "Spacca tutto", "😍😍", "Continua così"];
        setChatMessages(prev => [...prev.slice(-15), {
          id: crypto.randomUUID(),
          user: randomUser.name,
          text: comments[Math.floor(Math.random() * comments.length)]
        }]);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    setChatMessages(prev => [...prev.slice(-15), { id: crypto.randomUUID(), user: me?.name || "Io", text: inputText }]);
    setInputText("");
  };

  const handleReact = (emoji: string) => {
    const newId = crypto.randomUUID();
    const left = 70 + Math.random() * 20; // Random position on the right side
    setFlyingEmojis(prev => [...prev, { id: newId, emoji, left }]);
    setTimeout(() => {
      setFlyingEmojis(prev => prev.filter(e => e.id !== newId));
    }, 3000);

    const streamId = id === "link" ? urlParam || "link" : id;
    broadcastReaction(streamId, emoji);
  };

  const closeLive = () => {
    if (source?.kind === "camera") {
      const stream = source.value as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    setLocation("/");
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col touch-none">
      {/* Video Background */}
      <div className="absolute inset-0 z-0 flex items-center justify-center bg-zinc-950">
        {errorMsg ? (
          <div className="flex flex-col items-center gap-4 text-white p-6 text-center">
            <CameraOff className="w-12 h-12 text-red-500" />
            <p>{errorMsg}</p>
            <Button onClick={startCamera} variant="outline" className="mt-4 border-white/20 text-white hover:bg-white/10">
              <RefreshCw className="w-4 h-4 mr-2" /> Riprova
            </Button>
          </div>
        ) : source ? (
          <UnifiedPlayer source={source} className="absolute inset-0 z-0 pointer-events-none" />
        ) : null}
        
        {/* Only show dark gradient overlay if it's a regular stream or camera to make text readable, but for youtube embeds it might block interaction. Actually, we use pointer-events-none for the overlay. */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/60 pointer-events-none z-0" />
      </div>

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between p-4 pt-safe">
        <div className="flex items-center gap-3 bg-black/40 backdrop-blur-md rounded-full p-1 pr-4 border border-white/10">
          {streamerAvatar && (
            <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-primary">
              <img src={streamerAvatar} className="w-full h-full object-cover" />
            </div>
          )}
          <div className={!streamerAvatar ? "pl-3" : ""}>
            <p className="font-semibold text-white text-sm">{streamerName}</p>
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 bg-red-500 rounded text-[10px] font-bold text-white uppercase animate-pulse shadow-lg">
                Live
              </span>
              <span className="text-xs text-white/80 font-medium">👁️ {viewers}</span>
            </div>
          </div>
        </div>
        <Button variant="ghost" size="icon" className="rounded-full bg-black/40 text-white backdrop-blur-md border border-white/10 hover:bg-white/20" onClick={closeLive}>
          <X className="w-6 h-6" />
        </Button>
      </div>

      {/* Title */}
      <div className="relative z-10 px-4">
        <h2 className="text-xl font-bold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{title}</h2>
      </div>

      <div className="flex-1 pointer-events-none" />

      {/* Flying Emojis */}
      <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
        <AnimatePresence>
          {flyingEmojis.map(item => (
            <motion.div
              key={item.id}
              initial={{ y: "100vh", x: 0, opacity: 1, scale: 0.5 }}
              animate={{ 
                y: "-20vh", 
                x: (Math.random() - 0.5) * 100, 
                opacity: 0,
                scale: 1.5 + Math.random()
              }}
              transition={{ duration: 2.5, ease: "easeOut" }}
              className="absolute text-4xl drop-shadow-md"
              style={{ left: `${item.left}%`, bottom: "100px" }}
            >
              {item.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Chat Area */}
      <div className="relative z-20 flex flex-col justify-end p-4 pb-0 h-64 bg-gradient-to-t from-black to-transparent pointer-events-none">
        <div className="overflow-y-auto flex flex-col gap-2 mb-4 no-scrollbar flex-1 justify-end">
          {chatMessages.map(msg => (
            <div key={msg.id} className="text-sm bg-black/40 backdrop-blur-sm self-start rounded-2xl px-3 py-1.5 max-w-[80%] border border-white/10 shadow-sm pointer-events-auto">
              <span className="font-bold text-primary mr-2 drop-shadow-sm">{msg.user}</span>
              <span className="text-white/90 drop-shadow-sm">{msg.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Input & Reactions */}
      <div className="relative z-20 p-4 pt-2 bg-gradient-to-t from-black via-black/90 to-transparent pb-safe">
        <div className="flex gap-2 mb-3 justify-end pointer-events-auto">
          {EMOJIS.map(emoji => (
            <button
              key={emoji}
              onClick={() => handleReact(emoji)}
              className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-xl hover:bg-primary/20 transition-colors active:scale-95 border border-white/10 shadow-sm"
            >
              {emoji}
            </button>
          ))}
        </div>
        <form onSubmit={handleSendChat} className="flex gap-2 pointer-events-auto">
          <input
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder="Commenta..."
            className="flex-1 bg-white/10 backdrop-blur-md border border-white/20 rounded-full px-4 text-sm text-white focus:outline-none focus:border-primary transition-colors shadow-inner"
          />
          <Button type="submit" size="icon" className="rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm shrink-0">
            <Send className="w-4 h-4 ml-1" />
          </Button>
        </form>
      </div>
    </div>
  );
}
