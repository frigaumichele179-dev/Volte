import { useState, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useApp } from "@/lib/auth-theme-context";
import { MOCK_CHATS, MOCK_USERS, MOCK_STORIES, MOCK_STREAMS } from "@/lib/mock-data";
import { 
  MessageCircle, 
  PlaySquare, 
  Radio, 
  Users, 
  Search, 
  Plus, 
  LogOut,
  Palette,
  ChevronRight
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { motion, AnimatePresence } from "framer-motion";

type Tab = "chat" | "stories" | "live" | "contacts";

export default function Home() {
  const { user, theme, setTheme, logout } = useApp();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<Tab>("chat");
  const [searchQuery, setSearchQuery] = useState("");

  const handleLogout = () => {
    logout();
    setLocation("/login");
  };

  const renderChat = () => (
    <div className="flex flex-col gap-2 p-4 pt-2">
      {MOCK_CHATS.map(chat => {
        const chatName = chat.isGroup
          ? chat.name
          : MOCK_USERS.find(u => u.id === chat.participants[0])?.name || "Utente";
        
        const chatAvatar = chat.isGroup
          ? undefined
          : MOCK_USERS.find(u => u.id === chat.participants[0])?.avatar;

        return (
          <Link key={chat.id} href={`/chat/${chat.id}`}>
            <div className="flex items-center gap-4 p-3 rounded-2xl hover:bg-white/5 cursor-pointer transition-colors active:scale-[0.98]">
              <div className="relative">
                {chat.isGroup ? (
                  <div className="w-14 h-14 relative flex">
                    <Avatar className="w-10 h-10 border-2 border-background absolute top-0 left-0 z-20">
                      <AvatarImage src={MOCK_USERS.find(u => u.id === chat.participants[0])?.avatar} />
                    </Avatar>
                    <Avatar className="w-10 h-10 border-2 border-background absolute bottom-0 right-0 z-10">
                      <AvatarImage src={MOCK_USERS.find(u => u.id === chat.participants[1])?.avatar} />
                    </Avatar>
                  </div>
                ) : (
                  <Avatar className="w-14 h-14 border border-border">
                    {chatAvatar ? (
                      <AvatarImage src={chatAvatar} />
                    ) : (
                      <AvatarFallback className="bg-primary/20 text-primary">
                        {chatName?.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    )}
                  </Avatar>
                )}
                {chat.unread > 0 && (
                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-primary text-black rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-background">
                    {chat.unread}
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="flex justify-between items-center mb-1">
                  <h3 className="font-semibold text-base truncate pr-2 text-white">{chatName}</h3>
                  <span className="text-xs text-muted-foreground shrink-0">{chat.lastMessage.time}</span>
                </div>
                <p className={`text-sm truncate ${chat.unread > 0 ? "text-white font-medium" : "text-muted-foreground"}`}>
                  {chat.lastMessage.isMine && <span className="text-primary mr-1">✓</span>}
                  {chat.lastMessage.text}
                </p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );

  const renderStories = () => (
    <div className="flex flex-col h-full">
      {/* Stories row */}
      <div className="flex gap-4 overflow-x-auto p-4 pb-2 no-scrollbar border-b border-white/5">
        <div className="flex flex-col items-center gap-1 shrink-0">
          <div className="w-16 h-16 rounded-full border-2 border-dashed border-white/20 flex items-center justify-center relative bg-white/5 cursor-pointer">
            <Avatar className="w-14 h-14">
              <AvatarImage src={user?.avatar} />
            </Avatar>
            <div className="absolute bottom-0 right-0 w-5 h-5 bg-primary rounded-full flex items-center justify-center border-2 border-background">
              <Plus className="w-3 h-3 text-black" />
            </div>
          </div>
          <span className="text-xs text-white/80 mt-1">La tua storia</span>
        </div>
        
        {MOCK_STORIES.map(story => {
          const author = MOCK_USERS.find(u => u.id === story.userId);
          return (
            <Link key={story.id} href={`/stories/${story.id}`}>
              <div className="flex flex-col items-center gap-1 shrink-0 cursor-pointer group active:scale-95 transition-transform">
                <div className={`p-1 rounded-full ${story.viewed ? 'bg-white/20' : 'bg-gradient-to-tr from-primary to-accent neon-glow-sm'}`}>
                  <div className="w-14 h-14 rounded-full border-2 border-background overflow-hidden bg-muted">
                    <img src={author?.avatar} alt={author?.name} className="w-full h-full object-cover" />
                  </div>
                </div>
                <span className="text-xs text-white/80 mt-1">{author?.name}</span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <h3 className="font-semibold text-lg text-white mb-2">Aggiornamenti</h3>
        <div className="grid grid-cols-2 gap-4">
          {MOCK_STORIES.map(story => {
            const author = MOCK_USERS.find(u => u.id === story.userId);
            return (
              <Link key={story.id} href={`/stories/${story.id}`}>
                <div className="relative aspect-[3/4] rounded-2xl overflow-hidden cursor-pointer group">
                  <img src={story.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 flex items-center gap-2">
                    <Avatar className="w-6 h-6 border border-white/20">
                      <AvatarImage src={author?.avatar} />
                    </Avatar>
                    <span className="text-xs font-medium text-white">{author?.name}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderLive = () => (
    <div className="p-4 flex flex-col gap-6">
      <Button className="w-full h-14 bg-primary hover:bg-primary/90 text-black text-lg font-bold rounded-2xl neon-glow-sm">
        <Radio className="w-5 h-5 mr-2" />
        VAI LIVE
      </Button>

      <div>
        <h3 className="font-semibold text-lg text-white mb-4 flex items-center gap-2">
          Ora in diretta
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
        </h3>
        
        <div className="flex flex-col gap-4">
          {MOCK_STREAMS.map(stream => {
            const streamer = MOCK_USERS.find(u => u.id === stream.userId);
            return (
              <Link key={stream.id} href={`/live/${stream.id}`}>
                <div className="relative w-full aspect-video rounded-2xl overflow-hidden cursor-pointer group bg-muted border border-white/5">
                  <img src={stream.thumbnailUrl} className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                  
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-red-500 text-white text-[10px] font-bold uppercase rounded flex items-center gap-1 shadow-lg">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      Live
                    </span>
                    <span className="px-2 py-0.5 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold rounded shadow-lg">
                      👁️ {stream.viewers}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3">
                    <h4 className="text-white font-bold text-lg mb-2 drop-shadow-md">{stream.title}</h4>
                    <div className="flex items-center gap-2">
                      <Avatar className="w-8 h-8 border border-white/20">
                        <AvatarImage src={streamer?.avatar} />
                      </Avatar>
                      <span className="text-sm font-medium text-white/90">{streamer?.name}</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderContacts = () => {
    const filteredUsers = MOCK_USERS.filter(u => 
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) && u.id !== user?.id
    ).sort((a, b) => a.name.localeCompare(b.name));

    // Group by first letter
    const grouped = filteredUsers.reduce((acc, curr) => {
      const letter = curr.name[0].toUpperCase();
      if (!acc[letter]) acc[letter] = [];
      acc[letter].push(curr);
      return acc;
    }, {} as Record<string, typeof filteredUsers>);

    return (
      <div className="p-4 pt-2 h-full flex flex-col">
        <div className="relative mb-4 shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Cerca contatti..." 
            className="pl-9 bg-white/5 border-white/10 rounded-xl h-11 focus-visible:ring-primary"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex-1 overflow-y-auto pr-2">
          {Object.entries(grouped).map(([letter, users]) => (
            <div key={letter} className="mb-6">
              <h4 className="text-primary font-bold text-sm mb-3 sticky top-0 bg-background/90 backdrop-blur-md py-1 z-10">{letter}</h4>
              <div className="flex flex-col gap-4">
                {users.map(u => (
                  <div key={u.id} className="flex items-center justify-between group">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-12 h-12 border border-border">
                        <AvatarImage src={u.avatar} />
                        <AvatarFallback>{u.name[0]}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-white text-base">{u.name}</p>
                        <p className="text-xs text-muted-foreground">{u.status}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                      <MessageCircle className="w-5 h-5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const getTabLabel = (t: Tab) => {
    switch(t) {
      case "chat": return "Chat";
      case "stories": return "Storie";
      case "live": return "Dirette";
      case "contacts": return "Rubrica";
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-background text-foreground overflow-hidden">
      {/* App Header */}
      <header className="flex items-center justify-between p-4 shrink-0 bg-background/80 backdrop-blur-xl z-20 border-b border-border sticky top-0">
        <h1 className="text-2xl font-black tracking-tighter text-white neon-text-glow">VOLTE</h1>
        
        <Sheet>
          <SheetTrigger asChild>
            <Avatar className="w-9 h-9 cursor-pointer border border-primary/50 hover:border-primary transition-colors">
              <AvatarImage src={user?.avatar} />
              <AvatarFallback>{user?.name?.[0]}</AvatarFallback>
            </Avatar>
          </SheetTrigger>
          <SheetContent className="bg-black/95 backdrop-blur-2xl border-white/10 text-white w-[300px]">
            <SheetHeader className="mb-8">
              <SheetTitle className="text-left text-white font-bold text-2xl">Profilo</SheetTitle>
            </SheetHeader>
            
            <div className="flex flex-col items-center mb-8">
              <Avatar className="w-24 h-24 mb-4 border-2 border-primary neon-glow-sm">
                <AvatarImage src={user?.avatar} />
              </Avatar>
              <h2 className="text-xl font-bold text-white">{user?.name}</h2>
              {user?.isGuest && <span className="px-2 py-0.5 bg-white/10 rounded text-xs font-medium mt-1">Ospite</span>}
            </div>

            <div className="space-y-8">
              <div>
                <h3 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Palette className="w-4 h-4" />
                  Tema Colore
                </h3>
                <div className="flex gap-4">
                  {(["green", "pink", "blue"] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => setTheme(t)}
                      className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all ${
                        theme === t ? "border-white scale-110" : "border-transparent scale-100 hover:scale-105"
                      }`}
                      style={{ 
                        backgroundColor: t === "green" ? "#39FF14" : t === "pink" ? "#FF2D87" : "#00C2FF",
                        boxShadow: theme === t ? `0 0 15px ${t === "green" ? "#39FF14" : t === "pink" ? "#FF2D87" : "#00C2FF"}` : "none"
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/10">
                <Button 
                  variant="ghost" 
                  className="w-full justify-start text-red-500 hover:text-red-400 hover:bg-red-500/10 h-12 rounded-xl"
                  onClick={handleLogout}
                >
                  <LogOut className="w-5 h-5 mr-3" />
                  Esci dall'app
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0"
          >
            {activeTab === "chat" && renderChat()}
            {activeTab === "stories" && renderStories()}
            {activeTab === "live" && renderLive()}
            {activeTab === "contacts" && renderContacts()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      <nav className="shrink-0 bg-card/90 backdrop-blur-xl border-t border-border p-2 pb-safe flex justify-around items-center">
        {[
          { id: "chat", icon: MessageCircle },
          { id: "stories", icon: PlaySquare },
          { id: "live", icon: Radio },
          { id: "contacts", icon: Users },
        ].map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as Tab)}
              className={`flex flex-col items-center justify-center w-16 h-12 rounded-xl transition-all ${
                isActive ? "text-primary scale-110" : "text-muted-foreground hover:text-white/80"
              }`}
            >
              <Icon className={`w-6 h-6 mb-1 ${isActive ? "drop-shadow-[0_0_8px_rgba(var(--primary),0.8)]" : ""}`} />
              <span className={`text-[10px] font-medium ${isActive ? "opacity-100" : "opacity-0"} transition-opacity`}>
                {getTabLabel(item.id as Tab)}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
