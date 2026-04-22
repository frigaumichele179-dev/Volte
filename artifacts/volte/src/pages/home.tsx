import { useState, useMemo, useRef } from "react";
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
  Sun,
  Moon,
  Video,
  Link as LinkIcon,
  Camera
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Tab = "chat" | "stories" | "live" | "contacts";

export default function Home() {
  const { user, theme, themeMode, setTheme, setThemeMode, logout } = useApp();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<Tab>("chat");
  const [searchQuery, setSearchQuery] = useState("");
  const [liveLink, setLiveLink] = useState("");
  const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);

  const [stories, setStories] = useState(MOCK_STORIES);

  const storyInputRef = useRef<HTMLInputElement>(null);
  const profileInputRef = useRef<HTMLInputElement>(null);

  const handleLogout = () => {
    logout();
    setLocation("/login");
  };

  const handlePlayLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveLink.trim()) return;
    const encoded = encodeURIComponent(liveLink);
    setLocation(`/live/link?url=${encoded}`);
    setIsLinkDialogOpen(false);
  };

  const handleStoryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    const newStory = {
      id: crypto.randomUUID(),
      userId: user?.id || "u1",
      imageUrl: objectUrl,
      type,
      timeAgo: "Adesso",
      viewed: false
    };
    
    // Prepend to MOCK_STORIES so it's globally available
    MOCK_STORIES.unshift(newStory);
    setStories([...MOCK_STORIES]);
    e.target.value = '';
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    updateUserAvatar(objectUrl);
    e.target.value = '';
  };

  const renderChat = () => {
    const filteredChats = MOCK_CHATS.filter(chat => {
      const chatName = chat.isGroup
        ? chat.name
        : MOCK_USERS.find(u => u.id === chat.participants[0])?.name || "";
      const matchesName = chatName?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesMsg = chat.lastMessage.text.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesName || matchesMsg;
    });

    return (
      <div className="flex flex-col bg-background h-full overflow-y-auto">
        {filteredChats.map((chat, i) => {
          const chatName = chat.isGroup
            ? chat.name
            : MOCK_USERS.find(u => u.id === chat.participants[0])?.name || "Utente";
          
          const chatAvatar = chat.isGroup
            ? undefined
            : MOCK_USERS.find(u => u.id === chat.participants[0])?.avatar;

          return (
            <Link key={chat.id} href={`/chat/${chat.id}`}>
              <div className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50 cursor-pointer active:bg-muted transition-colors relative">
                <div className="relative shrink-0">
                  {chat.isGroup ? (
                    <div className="w-12 h-12 relative flex">
                      <Avatar className="w-8 h-8 border-2 border-background absolute top-0 left-0 z-20">
                        <AvatarImage src={MOCK_USERS.find(u => u.id === chat.participants[0])?.avatar} />
                      </Avatar>
                      <Avatar className="w-8 h-8 border-2 border-background absolute bottom-0 right-0 z-10">
                        <AvatarImage src={MOCK_USERS.find(u => u.id === chat.participants[1])?.avatar} />
                      </Avatar>
                    </div>
                  ) : (
                    <Avatar className="w-12 h-12">
                      {chatAvatar ? (
                        <AvatarImage src={chatAvatar} />
                      ) : (
                        <AvatarFallback className="bg-primary/20 text-primary">
                          {chatName?.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      )}
                    </Avatar>
                  )}
                </div>
                <div className="flex-1 overflow-hidden border-b border-border/50 pb-3 pt-1">
                  <div className="flex justify-between items-baseline mb-0.5">
                    <h3 className="font-semibold text-[16px] truncate pr-2 text-foreground">{chatName}</h3>
                    <span className={`text-[12px] shrink-0 ${chat.unread > 0 ? "text-primary font-medium" : "text-muted-foreground"}`}>
                      {chat.lastMessage.time}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <p className="text-[14px] truncate text-muted-foreground flex-1">
                      {chat.lastMessage.isMine && <span className="text-primary mr-1 text-[16px] inline-block translate-y-[2px]">✓✓</span>}
                      {chat.lastMessage.text}
                    </p>
                    {chat.unread > 0 && (
                      <div className="w-5 h-5 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-[11px] font-bold shrink-0">
                        {chat.unread}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    );
  };

  const renderStories = () => {
    const filteredStories = MOCK_STORIES.filter(story => {
      const author = MOCK_USERS.find(u => u.id === story.userId);
      return author?.name.toLowerCase().includes(searchQuery.toLowerCase());
    });

    return (
      <div className="flex flex-col h-full bg-background">
        {/* Stories row */}
        <div className="flex gap-4 overflow-x-auto p-4 pb-4 no-scrollbar border-b border-border/50 bg-card">
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div 
              className="w-16 h-16 rounded-full border-2 border-dashed border-border flex items-center justify-center relative bg-muted cursor-pointer"
              onClick={() => storyInputRef.current?.click()}
            >
              <Avatar className="w-14 h-14">
                <AvatarImage src={user?.avatar} />
              </Avatar>
              <div className="absolute bottom-0 right-0 w-5 h-5 bg-primary rounded-full flex items-center justify-center border-2 border-background">
                <Plus className="w-3 h-3 text-primary-foreground" />
              </div>
            </div>
            <span className="text-[12px] text-foreground mt-1 font-medium">La tua storia</span>
          </div>
          
          {stories.map((story: any) => {
            const author = MOCK_USERS.find(u => u.id === story.userId);
            return (
              <Link key={story.id} href={`/stories/${story.id}`}>
                <div className="flex flex-col items-center gap-1 shrink-0 cursor-pointer group active:scale-95 transition-transform">
                  <div className={`p-[2px] rounded-full ${story.viewed ? 'bg-border' : 'bg-primary neon-glow-sm'}`}>
                    <div className="w-[60px] h-[60px] rounded-full border-2 border-background overflow-hidden bg-muted">
                      <img src={author?.avatar} alt={author?.name} className="w-full h-full object-cover" />
                    </div>
                  </div>
                  <span className="text-[12px] text-foreground mt-1 font-medium">{author?.name}</span>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          <h3 className="font-semibold text-lg text-foreground mb-2">Aggiornamenti</h3>
          <div className="grid grid-cols-2 gap-4">
            {stories.map((story: any) => {
              const author = MOCK_USERS.find(u => u.id === story.userId) || user;
              return (
                <Link key={story.id} href={`/stories/${story.id}`}>
                  <div className="relative aspect-[3/4] rounded-2xl overflow-hidden cursor-pointer group shadow-sm bg-black">
                    {story.type === 'video' ? (
                      <video src={story.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 pointer-events-none" />
                    ) : (
                      <img src={story.imageUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    )}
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
  };

  const renderLive = () => {
    const filteredStreams = MOCK_STREAMS.filter(stream => {
      const streamer = MOCK_USERS.find(u => u.id === stream.userId);
      const matchTitle = stream.title.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStreamer = streamer?.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchTitle || matchStreamer;
    });

    return (
      <div className="p-4 flex flex-col gap-6 bg-background h-full overflow-y-auto">
        <div className="flex gap-2">
          <Button 
            onClick={() => setLocation("/live/camera")}
            className="flex-1 h-14 bg-primary hover:bg-primary/90 text-primary-foreground text-lg font-bold rounded-2xl neon-glow-sm"
          >
            <Radio className="w-5 h-5 mr-2" />
            VAI LIVE
          </Button>
          <Dialog open={isLinkDialogOpen} onOpenChange={setIsLinkDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="h-14 w-14 rounded-2xl shrink-0 border-border">
                <LinkIcon className="w-5 h-5 text-foreground" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md bg-card border-border">
              <DialogHeader>
                <DialogTitle className="text-foreground">Riproduci Video</DialogTitle>
              </DialogHeader>
              <form onSubmit={handlePlayLink} className="flex flex-col gap-4 mt-4">
                <Input 
                  placeholder="Incolla un URL di YouTube, Vimeo, Twitch o video..." 
                  value={liveLink}
                  onChange={e => setLiveLink(e.target.value)}
                  className="bg-background border-border"
                />
                <Button type="submit" className="w-full bg-primary text-primary-foreground">Apri Video</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div>
          <h3 className="font-semibold text-lg text-foreground mb-4 flex items-center gap-2">
            Ora in diretta
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          </h3>
          
          <div className="flex flex-col gap-4">
            {filteredStreams.map(stream => {
              const streamer = MOCK_USERS.find(u => u.id === stream.userId);
              return (
                <Link key={stream.id} href={`/live/${stream.id}`}>
                  <div className="relative w-full aspect-video rounded-2xl overflow-hidden cursor-pointer group bg-muted shadow-sm">
                    <img src={stream.thumbnailUrl} className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-700" />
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
  };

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
      <div className="bg-background h-full flex flex-col overflow-y-auto pl-4">
        {Object.entries(grouped).map(([letter, users]) => (
          <div key={letter} className="mb-6">
            <h4 className="text-primary font-bold text-[14px] mb-3 pt-3 sticky top-0 bg-background/90 backdrop-blur-md z-10">{letter}</h4>
            <div className="flex flex-col">
              {users.map(u => (
                <Link key={u.id} href={`/chat/c1` /* Hack for demo to open existing chat */}>
                  <div className="flex items-center gap-3 py-2 border-b border-border/50 pr-4 hover:bg-muted/50 cursor-pointer transition-colors active:bg-muted group">
                    <Avatar className="w-10 h-10 border border-border">
                      <AvatarImage src={u.avatar} />
                      <AvatarFallback>{u.name[0]}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="font-medium text-foreground text-[16px]">{u.name}</p>
                      <p className="text-[13px] text-muted-foreground">{u.status}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ))}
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
      {/* App Header (WhatsApp style: Title on top, search + camera below or inline) */}
      <header className="flex flex-col p-4 pt-4 shrink-0 bg-card z-20 border-b border-border sticky top-0 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold tracking-tight text-foreground">Volte</h1>
          
          <div className="flex items-center gap-4">
            <Link href="/live/camera">
              <button className="text-muted-foreground hover:text-foreground transition-colors relative group">
                <Video className="w-6 h-6" />
                <div className="absolute inset-0 rounded-full group-hover:neon-glow-sm opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            </Link>
            
            <Sheet>
              <SheetTrigger asChild>
                <Avatar className="w-8 h-8 cursor-pointer border border-border hover:border-primary transition-colors">
                  <AvatarImage src={user?.avatar} />
                  <AvatarFallback>{user?.name?.[0]}</AvatarFallback>
                </Avatar>
              </SheetTrigger>
              <SheetContent className="bg-card text-foreground w-[300px] border-l border-border">
                <SheetHeader className="mb-8 mt-4">
                  <SheetTitle className="text-left text-foreground font-bold text-2xl">Profilo</SheetTitle>
                </SheetHeader>
                
                <div className="flex flex-col items-center mb-8">
                  <Avatar 
                    className="w-24 h-24 mb-4 border-2 border-primary cursor-pointer relative group"
                    onClick={() => profileInputRef.current?.click()}
                  >
                    <AvatarImage src={user?.avatar} />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="w-6 h-6 text-white" />
                    </div>
                  </Avatar>
                  <h2 className="text-xl font-bold text-foreground">{user?.name}</h2>
                  {user?.isGuest && <span className="px-2 py-0.5 bg-muted rounded text-xs font-medium mt-1">Ospite</span>}
                </div>

                <div className="space-y-8">
                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Palette className="w-4 h-4" />
                      Tema Colore
                    </h3>
                    <div className="flex gap-4">
                      {(["green", "pink", "blue"] as const).map(t => (
                        <button
                          key={t}
                          onClick={() => setTheme(t)}
                          className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all ${
                            theme === t ? "border-foreground scale-110" : "border-transparent scale-100 hover:scale-105"
                          }`}
                          style={{ 
                            backgroundColor: t === "green" ? "#25D366" /* WhatsApp green */ : t === "pink" ? "#FF2D87" : "#00C2FF",
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                      {themeMode === "light" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                      Modalità
                    </h3>
                    <div className="flex gap-2 bg-muted p-1 rounded-xl">
                      <button
                        className={`flex-1 flex items-center justify-center py-2 rounded-lg font-medium text-sm transition-all ${themeMode === "light" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
                        onClick={() => setThemeMode("light")}
                      >
                        <Sun className="w-4 h-4 mr-2" /> Chiaro
                      </button>
                      <button
                        className={`flex-1 flex items-center justify-center py-2 rounded-lg font-medium text-sm transition-all ${themeMode === "dark" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
                        onClick={() => setThemeMode("dark")}
                      >
                        <Moon className="w-4 h-4 mr-2" /> Scuro
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border">
                    <Button 
                      variant="ghost" 
                      className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10 h-12 rounded-xl"
                      onClick={handleLogout}
                    >
                      <LogOut className="w-5 h-5 mr-3" />
                      Esci dall'app
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder={`Cerca in ${getTabLabel(activeTab).toLowerCase()}...`}
            className="pl-9 bg-muted border-none rounded-xl h-10 focus-visible:ring-0 focus-visible:ring-offset-0 text-[15px]"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
      </header>

      {/* Hidden inputs */}
      <input type="file" ref={storyInputRef} accept="image/*,video/*" capture="environment" className="hidden" onChange={handleStoryUpload} />
      <input type="file" ref={profileInputRef} accept="image/*" capture="environment" className="hidden" onChange={handleAvatarUpload} />

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-hidden bg-background">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.15 }}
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
      <nav className="shrink-0 bg-card border-t border-border p-2 pb-safe flex justify-around items-center shadow-[0_-1px_3px_rgba(0,0,0,0.05)]">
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
              onClick={() => {
                setActiveTab(item.id as Tab);
                setSearchQuery(""); // clear search on tab change
              }}
              className={`flex flex-col items-center justify-center w-16 h-12 transition-all ${
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <div className={`px-4 py-1 rounded-full mb-1 transition-colors ${isActive ? "bg-primary/10" : ""}`}>
                <Icon className={`w-5 h-5 ${isActive ? "fill-primary/20" : ""}`} strokeWidth={isActive ? 2.5 : 2} />
              </div>
              <span className={`text-[10px] font-semibold`}>
                {getTabLabel(item.id as Tab)}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
