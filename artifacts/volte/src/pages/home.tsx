import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useApp } from "@/lib/auth-theme-context";
import { MOCK_CHATS, MOCK_USERS } from "@/lib/mock-data";
import {
  fetchStories,
  subscribeStories,
  uploadStoryFile,
  createStory,
  timeAgo,
  type StoryRow,
} from "@/lib/stories";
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
  Camera,
  UserPlus,
  MapPin,
  CircleDashed,
  Bell,
  Shield,
  ListChecks,
  MessageSquarePlus
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { motion, AnimatePresence } from "framer-motion";

type Tab = "chat" | "stories" | "live" | "contacts";

const CONTACT_SECTIONS = [
  { id: "invite", label: "Invita un amico", desc: "Invita le persone a chattare su Volte", icon: UserPlus },
  { id: "account", label: "Account", desc: "Notifiche di sicurezza, cambio numero", icon: Shield },
  { id: "privacy", label: "Privacy", desc: "Account bloccati, messaggi effimeri", icon: CircleDashed },
  { id: "lists", label: "Liste", desc: "Gestisci persone e gruppi", icon: ListChecks },
  { id: "chat", label: "Chat", desc: "Tema, sfondi, cronologia chat", icon: MessageSquarePlus },
  { id: "notify", label: "Notifiche", desc: "Toni messaggi, gruppi e chiamate", icon: Bell },
];

export default function Home() {
  const { user, theme, themeMode, setTheme, setThemeMode, logout, blockedIds, updateUserAvatar, unblockUser } = useApp();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<Tab>("chat");
  const [searchQuery, setSearchQuery] = useState("");
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [storyUploading, setStoryUploading] = useState(false);
  const [newContactName, setNewContactName] = useState("");
  const [newContactStatus, setNewContactStatus] = useState("");
  const [contacts, setContacts] = useState(MOCK_USERS);
  const [selectedContact, setSelectedContact] = useState<string | null>(null);

  const storyInputRef = useRef<HTMLInputElement>(null);
  const profileInputRef = useRef<HTMLInputElement>(null);

  // Carica le storie da Supabase e iscriviti agli aggiornamenti realtime.
  useEffect(() => {
    let cancelled = false;
    const reload = async () => {
      const rows = await fetchStories();
      if (!cancelled) setStories(rows);
    };
    reload();
    const unsub = subscribeStories(reload);
    // Refresh periodico per nascondere le storie che superano le 24 ore.
    const t = window.setInterval(reload, 60_000);
    return () => {
      cancelled = true;
      unsub();
      window.clearInterval(t);
    };
  }, []);

  const handleLogout = () => {
    logout();
    setLocation("/login");
  };

  const handleStoryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    setStoryUploading(true);
    try {
      const url = await uploadStoryFile(file, user.id);
      if (!url) {
        alert("Caricamento storia non riuscito. Verifica che il bucket 'stories' esista su Supabase.");
        return;
      }
      const kind = file.type.startsWith("video/") ? "video" : "image";
      const created = await createStory(
        { id: user.id, name: user.name, avatar: user.avatar },
        url,
        kind
      );
      if (created) setStories((prev) => [created, ...prev]);
    } finally {
      setStoryUploading(false);
    }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    updateUserAvatar(objectUrl);
    e.target.value = '';
  };

  const addContact = () => {
    if (!newContactName.trim()) return;
    setContacts((prev) => [
      { id: crypto.randomUUID(), name: newContactName.trim(), avatar: "/images/avatar4.png", status: newContactStatus.trim() || "Disponibile" },
      ...prev,
    ]);
    setNewContactName("");
    setNewContactStatus("");
  };

  const renderChat = () => {
    const filteredChats = MOCK_CHATS.filter(chat => {
      // Nascondi le chat 1-a-1 con utenti bloccati
      if (!chat.isGroup && blockedIds.includes(chat.participants[0])) return false;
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
                      <Avatar className="w-8 h-8 border-2 border-background absolute top-0 left-0 z-20"><AvatarImage src={MOCK_USERS.find(u => u.id === chat.participants[0])?.avatar} /></Avatar>
                      <Avatar className="w-8 h-8 border-2 border-background absolute bottom-0 right-0 z-10"><AvatarImage src={MOCK_USERS.find(u => u.id === chat.participants[1])?.avatar} /></Avatar>
                    </div>
                  ) : (
                    <Avatar className="w-12 h-12"><AvatarImage src={chatAvatar} /></Avatar>
                  )}
                </div>
                <div className="flex-1 overflow-hidden border-b border-border/50 pb-3 pt-1">
                  <div className="flex justify-between items-baseline mb-0.5">
                    <h3 className="font-semibold text-[16px] truncate pr-2 text-foreground">{chatName}</h3>
                    <span className={`text-[12px] shrink-0 ${chat.unread > 0 ? "text-primary font-medium" : "text-muted-foreground"}`}>{chat.lastMessage.time}</span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <p className="text-[14px] truncate text-muted-foreground flex-1">{chat.lastMessage.isMine && <span className="text-primary mr-1 text-[16px] inline-block translate-y-[2px]">✓✓</span>}{chat.lastMessage.text}</p>
                    {chat.unread > 0 && <div className="w-5 h-5 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-[11px] font-bold shrink-0">{chat.unread}</div>}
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
    // Nascondi le storie pubblicate da utenti bloccati
    const visibleStories = stories.filter((s) => !blockedIds.includes(s.user_id));
    const filteredStories = visibleStories.filter((story) =>
      story.user_name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex gap-4 overflow-x-auto p-4 pb-4 no-scrollbar border-b border-border/50 bg-card">
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="w-16 h-16 rounded-full border-2 border-dashed border-border flex items-center justify-center relative bg-muted cursor-pointer" onClick={() => !storyUploading && storyInputRef.current?.click()}>
              <Avatar className="w-14 h-14"><AvatarImage src={user?.avatar} /></Avatar>
              <div className="absolute bottom-0 right-0 w-5 h-5 bg-primary rounded-full flex items-center justify-center border-2 border-background"><Plus className="w-3 h-3 text-primary-foreground" /></div>
            </div>
            <span className="text-[12px] text-foreground mt-1 font-medium">{storyUploading ? "Caricamento…" : "La tua storia"}</span>
          </div>
          {filteredStories.map((story) => (
            <Link key={story.id} href={`/stories/${story.id}`}>
              <div className="flex flex-col items-center gap-1 shrink-0 cursor-pointer group active:scale-95 transition-transform">
                <div className="p-[2px] rounded-full bg-primary neon-glow-sm">
                  <div className="w-[60px] h-[60px] rounded-full border-2 border-background overflow-hidden bg-muted">
                    {story.media_kind === "video" ? (
                      <video src={story.media_url} className="w-full h-full object-cover" muted playsInline />
                    ) : (
                      <img src={story.media_url} alt={story.user_name} className="w-full h-full object-cover" />
                    )}
                  </div>
                </div>
                <span className="text-[12px] text-foreground mt-1 font-medium">{story.user_name}</span>
              </div>
            </Link>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          <h3 className="font-semibold text-lg text-foreground mb-2">Aggiornamenti</h3>
          {filteredStories.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nessuna storia attiva nelle ultime 24 ore. Pubblica la prima!</p>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {filteredStories.map((story) => (
                <Link key={story.id} href={`/stories/${story.id}`}>
                  <div className="relative aspect-[3/4] rounded-2xl overflow-hidden cursor-pointer group shadow-sm bg-black">
                    {story.media_kind === "video" ? (
                      <video src={story.media_url} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 pointer-events-none" muted playsInline />
                    ) : (
                      <img src={story.media_url} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/40 text-[10px] text-white">{timeAgo(story.created_at)}</div>
                    <div className="absolute bottom-3 left-3 flex items-center gap-2">
                      <Avatar className="w-6 h-6 border border-white/20"><AvatarImage src={story.user_avatar || undefined} /><AvatarFallback>{story.user_name[0]}</AvatarFallback></Avatar>
                      <span className="text-xs font-medium text-white">{story.user_name}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderLive = () => {
    return (
      <div className="p-4 flex flex-col gap-6 bg-background h-full overflow-y-auto">
        <div onClick={() => setLocation("/live")} className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-primary/30 via-primary/10 to-background border border-primary/30 p-6 cursor-pointer active:scale-[0.99] transition-transform shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center neon-glow-sm shrink-0"><Radio className="w-7 h-7 text-primary-foreground" /></div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1"><h3 className="font-bold text-lg text-foreground">Stanza Live</h3><span className="px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold uppercase rounded animate-pulse">Live</span></div>
              <p className="text-sm text-muted-foreground">Una sola diretta condivisa con tutti. Entra per guardare o avvia la tua trasmissione.</p>
            </div>
          </div>
          <Button className="w-full mt-5 h-12 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-2xl">Entra nella diretta</Button>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4"><h4 className="font-semibold text-sm text-foreground mb-2">Come funziona</h4><ul className="text-sm text-muted-foreground space-y-1.5 list-disc pl-5"><li>Tutti vedono lo stesso player.</li><li>Incolla un link YouTube, Vimeo, Twitch o un video .mp4 per trasmettere.</li><li>Commenti ed emoji volanti in tempo reale.</li></ul></div>
      </div>
    );
  };

  const renderContacts = () => {
    // Esclude utente corrente e utenti bloccati dalla rubrica
    const filteredUsers = contacts.filter(u =>
      u.id !== user?.id &&
      !blockedIds.includes(u.id) &&
      u.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const blockedContacts = contacts.filter(u => blockedIds.includes(u.id));
    const grouped = filteredUsers.reduce((acc, curr) => {
      const letter = curr.name[0].toUpperCase();
      if (!acc[letter]) acc[letter] = [];
      acc[letter].push(curr);
      return acc;
    }, {} as Record<string, typeof filteredUsers>);

    return (
      <div className="bg-background h-full flex flex-col overflow-y-auto p-4 gap-4">
        <div className="rounded-3xl border border-border bg-card p-4 space-y-3">
          <h3 className="font-semibold text-lg">Aggiungi contatto</h3>
          <Input value={newContactName} onChange={(e) => setNewContactName(e.target.value)} placeholder="Nome contatto" className="bg-background border-border" />
          <Input value={newContactStatus} onChange={(e) => setNewContactStatus(e.target.value)} placeholder="Stato (opzionale)" className="bg-background border-border" />
          <Button onClick={addContact} className="w-full bg-primary text-primary-foreground rounded-2xl"><Plus className="w-4 h-4 mr-2" /> Aggiungi contatto</Button>
        </div>
        <div className="rounded-3xl border border-border bg-card p-4 space-y-3">
          <h3 className="font-semibold text-lg">Rubrica</h3>
          {Object.entries(grouped).map(([letter, users]) => (
            <div key={letter} className="mb-4">
              <h4 className="text-primary font-bold text-[14px] mb-2 sticky top-0 bg-card/90 backdrop-blur-md z-10">{letter}</h4>
              <div className="flex flex-col">
                {users.map(u => (
                  <button key={u.id} onClick={() => setSelectedContact(u.id)} className="flex items-center gap-3 py-3 border-b border-border/50 pr-1 hover:bg-muted/50 cursor-pointer transition-colors active:bg-muted text-left">
                    <Avatar className="w-10 h-10 border border-border"><AvatarImage src={u.avatar} /><AvatarFallback>{u.name[0]}</AvatarFallback></Avatar>
                    <div className="flex-1"><p className="font-medium text-foreground text-[16px]">{u.name}</p><p className="text-[13px] text-muted-foreground">{u.status}</p></div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {selectedContact && (
          <div className="rounded-3xl border border-border bg-card p-4 sticky bottom-3 shadow-lg">
            <p className="text-sm text-muted-foreground mb-3">Contatto selezionato</p>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="w-10 h-10"><AvatarImage src={contacts.find((c) => c.id === selectedContact)?.avatar} /></Avatar>
                <div className="min-w-0"><p className="font-semibold truncate">{contacts.find((c) => c.id === selectedContact)?.name}</p><p className="text-xs text-muted-foreground truncate">{contacts.find((c) => c.id === selectedContact)?.status}</p></div>
              </div>
              <Button onClick={() => setLocation(`/chat/c1`)} className="rounded-2xl">Chatta</Button>
            </div>
          </div>
        )}
        {blockedIds.length > 0 && (
          <div className="rounded-3xl border border-border bg-card p-4">
            <p className="font-semibold mb-3">Bloccati ({blockedIds.length})</p>
            <div className="flex flex-col">
              {blockedContacts.map(u => (
                <div key={u.id} className="flex items-center gap-3 py-2 border-b border-border/40 last:border-b-0">
                  <Avatar className="w-9 h-9"><AvatarImage src={u.avatar} /><AvatarFallback>{u.name[0]}</AvatarFallback></Avatar>
                  <div className="flex-1 min-w-0"><p className="font-medium text-foreground text-[15px] truncate">{u.name}</p><p className="text-[12px] text-muted-foreground truncate">Bloccato</p></div>
                  <Button size="sm" variant="ghost" className="text-primary" onClick={() => unblockUser(u.id)}>Sblocca</Button>
                </div>
              ))}
              {blockedContacts.length === 0 && (
                <p className="text-sm text-muted-foreground">Hai bloccato {blockedIds.length} utenti non presenti in rubrica.</p>
              )}
            </div>
          </div>
        )}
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
      <header className="flex flex-col p-4 pt-4 shrink-0 bg-card z-20 border-b border-border sticky top-0 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold tracking-tight text-foreground">Volte</h1>
          <div className="flex items-center gap-4">
            <Link href="/live"><button className="text-muted-foreground hover:text-foreground transition-colors relative group"><Video className="w-6 h-6" /><div className="absolute inset-0 rounded-full group-hover:neon-glow-sm opacity-0 group-hover:opacity-100 transition-opacity" /></button></Link>
            <Sheet>
              <SheetTrigger asChild><Avatar className="w-8 h-8 cursor-pointer border border-border hover:border-primary transition-colors"><AvatarImage src={user?.avatar} /><AvatarFallback>{user?.name?.[0]}</AvatarFallback></Avatar></SheetTrigger>
              <SheetContent className="bg-card text-foreground w-[300px] border-l border-border">
                <SheetHeader className="mb-8 mt-4"><SheetTitle className="text-left text-foreground font-bold text-2xl">Profilo</SheetTitle></SheetHeader>
                <div className="flex flex-col items-center mb-8">
                  <Avatar className="w-24 h-24 mb-4 border-2 border-primary cursor-pointer relative group" onClick={() => profileInputRef.current?.click()}><AvatarImage src={user?.avatar} /><div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Camera className="w-6 h-6 text-white" /></div></Avatar>
                  <h2 className="text-xl font-bold text-foreground">{user?.name}</h2>
                  {user?.isGuest && <span className="px-2 py-0.5 bg-muted rounded text-xs font-medium mt-1">Ospite</span>}
                </div>
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2"><Palette className="w-4 h-4" /> Tema Colore</h3>
                    <div className="flex gap-4">{(["green", "pink", "blue"] as const).map(t => <button key={t} onClick={() => setTheme(t)} className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all ${theme === t ? "border-foreground scale-110" : "border-transparent scale-100 hover:scale-105"}`} style={{ backgroundColor: t === "green" ? "#25D366" : t === "pink" ? "#FF2D87" : "#00C2FF" }} />)}</div>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">{themeMode === "light" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />} Modalità</h3>
                    <div className="flex gap-2 bg-muted p-1 rounded-xl"><button className={`flex-1 flex items-center justify-center py-2 rounded-lg font-medium text-sm transition-all ${themeMode === "light" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`} onClick={() => setThemeMode("light")}><Sun className="w-4 h-4 mr-2" /> Chiaro</button><button className={`flex-1 flex items-center justify-center py-2 rounded-lg font-medium text-sm transition-all ${themeMode === "dark" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`} onClick={() => setThemeMode("dark")}><Moon className="w-4 h-4 mr-2" /> Scuro</button></div>
                  </div>
                  <div className="pt-4 border-t border-border"><Button variant="ghost" className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10 h-12 rounded-xl" onClick={handleLogout}><LogOut className="w-5 h-5 mr-3" /> Esci dall'app</Button></div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
        <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" /><Input placeholder={`Cerca in ${getTabLabel(activeTab).toLowerCase()}...`} className="pl-9 bg-muted border-none rounded-xl h-10 focus-visible:ring-0 focus-visible:ring-offset-0 text-[15px]" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} /></div>
      </header>
      <input type="file" ref={storyInputRef} accept="image/*,video/*" capture="environment" className="hidden" onChange={handleStoryUpload} />
      <input type="file" ref={profileInputRef} accept="image/*" capture="environment" className="hidden" onChange={handleAvatarUpload} />
      <main className="flex-1 relative overflow-hidden bg-background">
        <AnimatePresence mode="wait">
          <motion.div key={activeTab} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.15 }} className="absolute inset-0">
            {activeTab === "chat" && renderChat()}
            {activeTab === "stories" && renderStories()}
            {activeTab === "live" && renderLive()}
            {activeTab === "contacts" && renderContacts()}
          </motion.div>
        </AnimatePresence>
      </main>
      <nav className="shrink-0 bg-card border-t border-border p-2 pb-safe flex justify-around items-center shadow-[0_-1px_3px_rgba(0,0,0,0.05)]">
        {[
          { id: "chat", icon: MessageCircle },
          { id: "stories", icon: PlaySquare },
          { id: "live", icon: Radio },
          { id: "contacts", icon: Users },
        ].map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return <button key={item.id} onClick={() => { setActiveTab(item.id as Tab); setSearchQuery(""); }} className={`flex flex-col items-center justify-center w-16 h-12 transition-all ${isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}><div className={`px-4 py-1 rounded-full mb-1 transition-colors ${isActive ? "bg-primary/10" : ""}`}><Icon className={`w-5 h-5 ${isActive ? "fill-primary/20" : ""}`} strokeWidth={isActive ? 2.5 : 2} /></div><span className="text-[10px] font-semibold">{getTabLabel(item.id as Tab)}</span></button>;
        })}
      </nav>
    </div>
  );
}
