import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { MOCK_USERS, MOCK_CHATS } from "@/lib/mock-data";
import { useApp } from "@/lib/auth-theme-context";
import { ChevronLeft, Send, Image as ImageIcon, Check, CheckCheck } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { subscribeToConversation, broadcastMessage } from "@/lib/realtime";

export default function ChatView({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const { user } = useApp();
  const chat = MOCK_CHATS.find((c) => c.id === id);
  const [messages, setMessages] = useState(chat?.messages || []);
  const [inputText, setInputText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!id) return;
    const unsubscribe = subscribeToConversation(id, (msg) => {
      setMessages((prev) => {
        // deduplicate
        if (prev.find((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    });
    return () => unsubscribe();
  }, [id]);

  if (!chat) return <div className="p-4 text-foreground">Chat non trovata</div>;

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
      id: crypto.randomUUID(),
      senderId: user?.id || "me",
      text: inputText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText("");
    
    // Broadcast
    broadcastMessage(id, newMsg);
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

  // Chat background pattern
  const chatBgStyle = {
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.05'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
    backgroundColor: 'var(--background)'
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-background">
      {/* Header */}
      <header className="flex items-center gap-3 p-3 border-b border-border bg-card sticky top-0 z-10 shadow-sm shrink-0">
        <Button variant="ghost" size="icon" className="rounded-full -ml-2 text-primary" onClick={() => setLocation("/")}>
          <ChevronLeft className="w-6 h-6" />
        </Button>
        <Avatar className="w-10 h-10 border border-border cursor-pointer active:opacity-80">
          {chatAvatar ? (
            <AvatarImage src={chatAvatar} />
          ) : (
            <AvatarFallback className="bg-primary/20 text-primary">
              {chatName?.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          )}
        </Avatar>
        <div className="flex-1 overflow-hidden cursor-pointer active:opacity-80">
          <h2 className="font-semibold text-[16px] truncate text-foreground leading-tight">{chatName}</h2>
          <p className="text-[13px] text-muted-foreground truncate leading-tight">
            {chat.isGroup ? chat.participants.length + " membri" : "Online"}
          </p>
        </div>
      </header>

      {/* Messages */}
      <div 
        className="flex-1 overflow-y-auto p-4 flex flex-col gap-3" 
        ref={scrollRef}
        style={chatBgStyle}
      >
        {messages.map((msg, i) => {
          const isMine = msg.senderId === "me" || msg.senderId === user?.id;
          const sender = MOCK_USERS.find(u => u.id === msg.senderId);
          const showSenderName = chat.isGroup && !isMine && (i === 0 || messages[i-1].senderId !== msg.senderId);
          
          return (
            <div key={msg.id} className={`flex w-full ${isMine ? "justify-end" : "justify-start"}`}>
              <div 
                className={`max-w-[85%] flex flex-col gap-1 relative shadow-sm ${
                  isMine 
                    ? "bg-primary text-primary-foreground rounded-2xl rounded-tr-none" 
                    : "bg-card text-foreground rounded-2xl rounded-tl-none border border-border/50"
                }`}
              >
                {/* WhatsApp Tail */}
                <svg viewBox="0 0 8 13" width="8" height="13" className={`absolute top-0 ${isMine ? "-right-[7px] text-primary" : "-left-[7px] text-card"} fill-current`}>
                  {isMine ? (
                    <path opacity=".1" d="M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z" />
                  ) : (
                    <path opacity=".1" d="M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z" transform="scale(-1 1) translate(-8 0)" />
                  )}
                  {isMine ? (
                    <path d="M5.188 0H0v11.193l6.467-8.625C7.526 1.156 6.958 0 5.188 0z" />
                  ) : (
                    <path d="M5.188 0H0v11.193l6.467-8.625C7.526 1.156 6.958 0 5.188 0z" transform="scale(-1 1) translate(-8 0)" />
                  )}
                </svg>

                <div className="px-3 pt-2 pb-1.5 min-w-[120px]">
                  {showSenderName && (
                    <span className="text-[13px] font-bold text-primary mb-1 block">{sender?.name}</span>
                  )}
                  <div className="text-[15px] leading-snug" style={{ wordBreak: 'break-word' }}>
                    {renderTextWithYouTube(msg.text)}
                  </div>
                  <div className={`flex items-center justify-end gap-1 mt-1 ${isMine ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    <span className="text-[10px] leading-none">{msg.time}</span>
                    {isMine && <CheckCheck className="w-3.5 h-3.5" />}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Composer */}
      <div className="p-2 bg-card border-t border-border shrink-0">
        <form onSubmit={handleSend} className="flex items-end gap-2">
          <div className="flex-1 bg-background border border-border rounded-[24px] min-h-[48px] flex items-end p-1 focus-within:ring-1 focus-within:ring-primary/50 transition-shadow">
            <Button type="button" variant="ghost" size="icon" className="text-muted-foreground shrink-0 rounded-full h-10 w-10 hover:text-primary">
              <ImageIcon className="w-5 h-5" />
            </Button>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Messaggio"
              className="flex-1 bg-transparent border-none outline-none resize-none max-h-32 min-h-[24px] text-[15px] py-2.5 px-2 text-foreground placeholder:text-muted-foreground"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
            />
          </div>
          <Button 
            type="submit" 
            size="icon" 
            className={`shrink-0 rounded-full h-12 w-12 transition-all ${
              inputText.trim() 
                ? "bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm" 
                : "bg-muted text-muted-foreground"
            }`}
            disabled={!inputText.trim()}
          >
            <Send className="w-5 h-5 ml-1" />
          </Button>
        </form>
      </div>
    </div>
  );
}
