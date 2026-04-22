import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { MOCK_USERS, MOCK_CHATS } from "@/lib/mock-data";
import { useApp } from "@/lib/auth-theme-context";
import { ChevronLeft, Send, Image as ImageIcon } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export default function ChatView({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const { user } = useApp();
  const chat = MOCK_CHATS.find((c) => c.id === id);
  const [messages, setMessages] = useState(chat?.messages || []);
  const [inputText, setInputText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  if (!chat) return <div className="p-4 text-white">Chat non trovata</div>;

  const chatName = chat.isGroup
    ? chat.name
    : MOCK_USERS.find((u) => u.id === chat.participants[0])?.name || "Utente";

  const chatAvatar = chat.isGroup
    ? undefined
    : MOCK_USERS.find((u) => u.id === chat.participants[0])?.avatar;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const newMsg = {
      id: "m_" + Date.now(),
      senderId: "me",
      text: inputText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages([...messages, newMsg]);
    setInputText("");
  };

  const renderTextWithYouTube = (text: string) => {
    const ytRegex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
    const match = text.match(ytRegex);
    
    if (match && match[1]) {
      const videoId = match[1];
      const textBefore = text.substring(0, match.index);
      const textAfter = text.substring(match.index! + match[0].length);
      
      return (
        <div className="flex flex-col gap-2">
          {textBefore && <span>{textBefore}</span>}
          <div className="relative w-full rounded-md overflow-hidden" style={{ paddingTop: '56.25%' }}>
            <iframe
              className="absolute top-0 left-0 w-full h-full"
              src={`https://www.youtube.com/embed/${videoId}`}
              title="YouTube video player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            ></iframe>
          </div>
          {textAfter && <span>{textAfter}</span>}
        </div>
      );
    }
    
    return text;
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-background">
      {/* Header */}
      <header className="flex items-center gap-3 p-4 border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-10">
        <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setLocation("/")}>
          <ChevronLeft className="w-6 h-6" />
        </Button>
        <Avatar className="w-10 h-10 border border-border">
          {chatAvatar ? (
            <AvatarImage src={chatAvatar} />
          ) : (
            <AvatarFallback className="bg-primary/20 text-primary">
              {chatName?.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          )}
        </Avatar>
        <div className="flex-1 overflow-hidden">
          <h2 className="font-semibold text-lg truncate">{chatName}</h2>
          <p className="text-xs text-muted-foreground truncate">
            {chat.isGroup ? chat.participants.length + " membri" : "Online"}
          </p>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4" ref={scrollRef}>
        {messages.map((msg, i) => {
          const isMine = msg.senderId === "me" || msg.senderId === user?.id;
          const sender = MOCK_USERS.find(u => u.id === msg.senderId);
          const showSenderName = chat.isGroup && !isMine && (i === 0 || messages[i-1].senderId !== msg.senderId);
          
          return (
            <div key={msg.id} className={`flex w-full ${isMine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] flex flex-col gap-1 ${isMine ? "items-end" : "items-start"}`}>
                {showSenderName && (
                  <span className="text-xs text-muted-foreground ml-1">{sender?.name}</span>
                )}
                <div 
                  className={`px-4 py-2.5 rounded-2xl ${
                    isMine 
                      ? "bg-primary text-primary-foreground rounded-tr-sm" 
                      : "bg-muted text-foreground rounded-tl-sm"
                  }`}
                  style={{ wordBreak: 'break-word' }}
                >
                  {renderTextWithYouTube(msg.text)}
                </div>
                <span className="text-[10px] text-muted-foreground px-1">{msg.time}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Composer */}
      <div className="p-4 bg-background border-t border-border">
        <form onSubmit={handleSend} className="flex items-end gap-2 bg-muted/50 rounded-3xl p-2 pl-4 focus-within:ring-1 focus-within:ring-primary focus-within:neon-glow-sm transition-all">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Scrivi un messaggio..."
            className="flex-1 bg-transparent border-none outline-none resize-none max-h-32 min-h-[24px] text-sm py-2"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
          />
          <Button type="button" variant="ghost" size="icon" className="text-muted-foreground shrink-0 rounded-full h-10 w-10">
            <ImageIcon className="w-5 h-5" />
          </Button>
          <Button 
            type="submit" 
            size="icon" 
            className="shrink-0 rounded-full h-10 w-10 bg-primary hover:bg-primary/90 text-primary-foreground"
            disabled={!inputText.trim()}
          >
            <Send className="w-4 h-4 ml-1" />
          </Button>
        </form>
      </div>
    </div>
  );
}
