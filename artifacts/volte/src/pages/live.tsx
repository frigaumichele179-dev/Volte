import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { MOCK_STREAMS, MOCK_USERS } from "@/lib/mock-data";
import { useApp } from "@/lib/auth-theme-context";
import { X, Heart, Flame, Smile, Star, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

const EMOJIS = ["❤️", "🔥", "😂", "👏", "⭐"];

export default function LiveView({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const { user: me } = useApp();
  const stream = MOCK_STREAMS.find(s => s.id === id);
  const user = MOCK_USERS.find(u => u.id === stream?.userId);

  const [chatMessages, setChatMessages] = useState([
    { id: 1, user: "Marco", text: "Grandeee!" },
    { id: 2, user: "Sofia", text: "Che spettacolo" },
  ]);
  const [inputText, setInputText] = useState("");
  const [flyingEmojis, setFlyingEmojis] = useState<{id: number, emoji: string, left: number}[]>([]);

  // Simulated chat messages
  useEffect(() => {
    const interval = setInterval(() => {
      if (Math.random() > 0.6) {
        const randomUser = MOCK_USERS[Math.floor(Math.random() * MOCK_USERS.length)];
        const comments = ["Assurdo!", "Che figata", "Manda un saluto", "Spacca tutto", "😍😍", "Continua così"];
        setChatMessages(prev => [...prev.slice(-15), {
          id: Date.now(),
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
    setChatMessages(prev => [...prev.slice(-15), { id: Date.now(), user: me?.name || "Io", text: inputText }]);
    setInputText("");
  };

  const handleReact = (emoji: string) => {
    const id = Date.now();
    const left = 70 + Math.random() * 20; // Random position on the right side
    setFlyingEmojis(prev => [...prev, { id, emoji, left }]);
    setTimeout(() => {
      setFlyingEmojis(prev => prev.filter(e => e.id !== id));
    }, 3000);
  };

  if (!stream) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col touch-none">
      {/* Video Background */}
      <div className="absolute inset-0 z-0">
        <img src={stream.thumbnailUrl} alt="Stream" className="w-full h-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-black/60" />
      </div>

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between p-4 pt-12">
        <div className="flex items-center gap-3 bg-black/40 backdrop-blur-md rounded-full p-1 pr-4 border border-white/10">
          <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-primary">
            <img src={user?.avatar} className="w-full h-full object-cover" />
          </div>
          <div>
            <p className="font-semibold text-white text-sm">{user?.name}</p>
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 bg-red-500 rounded text-[10px] font-bold text-white uppercase animate-pulse">Live</span>
              <span className="text-xs text-white/80">👁️ {stream.viewers}</span>
            </div>
          </div>
        </div>
        <Button variant="ghost" size="icon" className="rounded-full bg-black/40 text-white" onClick={() => setLocation("/")}>
          <X className="w-6 h-6" />
        </Button>
      </div>

      {/* Title */}
      <div className="relative z-10 px-4">
        <h2 className="text-xl font-bold text-white drop-shadow-md">{stream.title}</h2>
      </div>

      <div className="flex-1" />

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
              className="absolute text-4xl"
              style={{ left: `${item.left}%`, bottom: "100px" }}
            >
              {item.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Chat Area */}
      <div className="relative z-20 flex flex-col justify-end p-4 pb-0 h-64 bg-gradient-to-t from-black to-transparent">
        <div className="overflow-y-auto flex flex-col gap-2 mb-4 no-scrollbar flex-1 justify-end">
          {chatMessages.map(msg => (
            <div key={msg.id} className="text-sm bg-black/40 backdrop-blur-sm self-start rounded-xl px-3 py-1.5 max-w-[80%] border border-white/10">
              <span className="font-bold text-primary/90 mr-2">{msg.user}</span>
              <span className="text-white/90">{msg.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Input & Reactions */}
      <div className="relative z-20 p-4 pt-2 bg-black pb-8">
        <div className="flex gap-2 mb-3 justify-end">
          {EMOJIS.map(emoji => (
            <button
              key={emoji}
              onClick={() => handleReact(emoji)}
              className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-xl hover:bg-primary/20 transition-colors active:scale-95"
            >
              {emoji}
            </button>
          ))}
        </div>
        <form onSubmit={handleSendChat} className="flex gap-2">
          <input
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder="Commenta in diretta..."
            className="flex-1 bg-white/10 backdrop-blur-md border border-white/20 rounded-full px-4 text-sm text-white focus:outline-none focus:border-primary transition-colors"
          />
          <Button type="submit" size="icon" className="rounded-full bg-primary hover:bg-primary/90 text-black">
            <Send className="w-4 h-4 ml-1" />
          </Button>
        </form>
      </div>
    </div>
  );
}
