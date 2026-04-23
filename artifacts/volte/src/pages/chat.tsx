import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { MOCK_USERS, MOCK_CHATS } from "@/lib/mock-data";
import { useApp } from "@/lib/auth-theme-context";
import { ChevronLeft, Send, CheckCheck, Paperclip, FileText, Camera, Video as VideoIcon, X, Mic, Square, Trash2, Play, Pause, MoreVertical, Ban, Eraser } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { subscribeToConversation, broadcastMessage } from "@/lib/realtime";

export default function ChatView({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const { user, blockUser, unblockUser, isBlocked } = useApp();
  const chat = MOCK_CHATS.find((c) => c.id === id);
  const storageKey = user?.id ? `volte-chat-${user.id}-${id}` : null;
  const [messages, setMessages] = useState<any[]>(() => {
    if (typeof window === "undefined") return chat?.messages || [];
    const key = user?.id ? `volte-chat-${user.id}-${id}` : null;
    if (key) {
      const cached = localStorage.getItem(key);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) return parsed;
        } catch {}
      }
      // chiave "cancellata" esplicitamente: lista vuota
      if (localStorage.getItem(key + "-cleared") === "1") return [];
    }
    return chat?.messages || [];
  });
  const [inputText, setInputText] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const [isAttachmentOpen, setIsAttachmentOpen] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordCancelledRef = useRef(false);
  const recordStartRef = useRef<number>(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioElementsRef = useRef<Record<string, HTMLAudioElement>>({});

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
    if (storageKey) {
      localStorage.setItem(storageKey, JSON.stringify(messages));
      if (messages.length > 0) localStorage.removeItem(storageKey + "-cleared");
    }
  }, [messages, storageKey]);

  const handleClearChat = () => {
    if (!confirm(`Cancellare tutti i messaggi con ${chatName}?`)) return;
    setMessages([]);
    if (storageKey) {
      localStorage.setItem(storageKey, "[]");
      localStorage.setItem(storageKey + "-cleared", "1");
    }
  };

  useEffect(() => {
    if (!id) return;
    const unsubscribe = subscribeToConversation(id, (msg) => {
      setMessages((prev) => {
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

  const otherUserId = chat.isGroup ? null : chat.participants[0];
  const isChatBlocked = !!(otherUserId && isBlocked(otherUserId));

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    if (isChatBlocked) return;

    const newMsg = {
      id: crypto.randomUUID(),
      senderId: user?.id || "me",
      text: inputText,
      kind: 'text',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText("");
    broadcastMessage(id, newMsg);
  };

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const startRecording = async () => {
    if (isChatBlocked) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      alert("Microfono non disponibile su questo dispositivo.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recordChunksRef.current = [];
      recordCancelledRef.current = false;
      recordStartRef.current = Date.now();

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        const elapsed = (Date.now() - recordStartRef.current) / 1000;
        if (recordCancelledRef.current) {
          recordChunksRef.current = [];
          setIsRecording(false);
          setRecordSeconds(0);
          return;
        }
        const blob = new Blob(recordChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        recordChunksRef.current = [];
        const url = URL.createObjectURL(blob);
        const newMsg = {
          id: crypto.randomUUID(),
          senderId: user?.id || "me",
          kind: 'audio' as const,
          url,
          duration: Math.max(1, Math.round(elapsed)),
          fileSize: blob.size,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, newMsg]);
        broadcastMessage(id, newMsg);
        setIsRecording(false);
        setRecordSeconds(0);
      };

      mediaRecorderRef.current = mr;
      mr.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      alert("Permesso microfono negato. Abilita l'accesso al microfono per inviare messaggi vocali.");
    }
  };

  const stopAndSendRecording = () => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      recordCancelledRef.current = false;
      mr.stop();
    }
  };

  const cancelRecording = () => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      recordCancelledRef.current = true;
      mr.stop();
    } else {
      setIsRecording(false);
      setRecordSeconds(0);
    }
  };

  useEffect(() => {
    return () => {
      const mr = mediaRecorderRef.current;
      if (mr && mr.state !== 'inactive') {
        recordCancelledRef.current = true;
        try { mr.stop(); } catch {}
      }
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
      }
    };
  }, []);

  const toggleAudio = (msgId: string, url: string) => {
    let audio = audioElementsRef.current[msgId];
    if (!audio) {
      audio = new Audio(url);
      audio.onended = () => setPlayingId((p) => (p === msgId ? null : p));
      audioElementsRef.current[msgId] = audio;
    }
    if (playingId === msgId) {
      audio.pause();
      setPlayingId(null);
    } else {
      Object.entries(audioElementsRef.current).forEach(([k, a]) => {
        if (k !== msgId) a.pause();
      });
      audio.play().catch(() => {});
      setPlayingId(msgId);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'video' | 'pdf') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isChatBlocked) { e.target.value = ''; return; }

    const objectUrl = URL.createObjectURL(file);
    
    const newMsg = {
      id: crypto.randomUUID(),
      senderId: user?.id || "me",
      kind,
      url: objectUrl,
      fileName: file.name,
      fileSize: file.size,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newMsg]);
    setIsAttachmentOpen(false);
    broadcastMessage(id, newMsg);

    e.target.value = '';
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

  const renderMessageContent = (msg: any) => {
    if (msg.kind === 'image' || (!msg.kind && msg.url && msg.url.match(/\.(jpeg|jpg|gif|png)$/i))) {
      return (
        <div className="flex flex-col">
          <img 
            src={msg.url} 
            alt="Attachment" 
            className="max-h-72 object-contain rounded-lg mb-1 cursor-pointer"
            onClick={() => setFullscreenImage(msg.url)}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              e.currentTarget.parentElement!.innerHTML = '<div class="p-2 text-sm italic opacity-70">Allegato non disponibile</div>';
            }}
          />
          {msg.text && <div className="mt-1">{renderTextWithYouTube(msg.text)}</div>}
        </div>
      );
    }

    if (msg.kind === 'video') {
      return (
        <div className="flex flex-col">
          <video 
            src={msg.url} 
            controls 
            playsInline
            className="max-h-72 rounded-lg mb-1 w-full bg-black"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              e.currentTarget.parentElement!.innerHTML = '<div class="p-2 text-sm italic opacity-70">Allegato non disponibile</div>';
            }}
          />
          {msg.text && <div className="mt-1">{renderTextWithYouTube(msg.text)}</div>}
        </div>
      );
    }

    if (msg.kind === 'audio') {
      const isPlaying = playingId === msg.id;
      return (
        <div className="flex items-center gap-3 min-w-[200px] py-1">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-9 w-9 rounded-full bg-black/10 hover:bg-black/20 shrink-0"
            onClick={() => toggleAudio(msg.id, msg.url)}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </Button>
          <div className="flex-1 flex items-center gap-[2px] h-6">
            {Array.from({ length: 22 }).map((_, i) => {
              const h = 6 + ((i * 7) % 14) + (i % 3) * 2;
              return (
                <span
                  key={i}
                  className="w-[2px] rounded-full bg-current opacity-70"
                  style={{ height: `${h}px` }}
                />
              );
            })}
          </div>
          <span className="text-[12px] tabular-nums opacity-80 shrink-0">
            {formatDuration(msg.duration || 0)}
          </span>
        </div>
      );
    }

    if (msg.kind === 'pdf') {
      return (
        <div className="flex flex-col">
          <div className="flex items-center gap-3 p-3 bg-black/10 rounded-lg">
            <FileText className="w-8 h-8 opacity-80" />
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-semibold truncate">{msg.fileName || 'Documento PDF'}</p>
              <p className="text-xs opacity-70">
                {msg.fileSize ? (msg.fileSize / 1024 / 1024).toFixed(2) + ' MB' : 'PDF'}
              </p>
            </div>
            <a 
              href={msg.url} 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs font-bold px-3 py-1.5 bg-background text-foreground rounded-full"
            >
              Apri
            </a>
          </div>
          {msg.text && <div className="mt-2">{renderTextWithYouTube(msg.text)}</div>}
        </div>
      );
    }

    return <div className="text-[15px] leading-snug" style={{ wordBreak: 'break-word' }}>
      {renderTextWithYouTube(msg.text || "")}
    </div>;
  };

  const chatBgStyle = {
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.05'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
    backgroundColor: 'var(--background)'
  };

  return (
    <div className="flex flex-col h-[100dvh] bg-background">
      {/* Fullscreen Image Overlay */}
      {fullscreenImage && (
        <div className="fixed inset-0 z-50 bg-black flex items-center justify-center p-4">
          <Button 
            variant="ghost" 
            size="icon" 
            className="absolute top-4 right-4 text-white hover:bg-white/20 rounded-full"
            onClick={() => setFullscreenImage(null)}
          >
            <X className="w-6 h-6" />
          </Button>
          <img src={fullscreenImage} className="max-w-full max-h-[90vh] object-contain" alt="Fullscreen attachment" />
        </div>
      )}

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
            {otherUserId && isBlocked(otherUserId)
              ? "Bloccato"
              : chat.isGroup
              ? chat.participants.length + " membri"
              : "Online"}
          </p>
        </div>
        {!chat.isGroup && otherUserId && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full text-muted-foreground hover:text-foreground">
                <MoreVertical className="w-5 h-5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56 p-1 rounded-xl border-border bg-card">
              {isBlocked(otherUserId) ? (
                <Button
                  variant="ghost"
                  className="w-full justify-start font-normal h-11 text-foreground hover:bg-muted"
                  onClick={() => unblockUser(otherUserId)}
                >
                  <Ban className="w-4 h-4 mr-3 text-primary" /> Sblocca {chatName}
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  className="w-full justify-start font-normal h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => {
                    if (confirm(`Bloccare ${chatName}? Non riceverai più i suoi messaggi.`)) {
                      blockUser(otherUserId);
                    }
                  }}
                >
                  <Ban className="w-4 h-4 mr-3" /> Blocca {chatName}
                </Button>
              )}
              <Button
                variant="ghost"
                className="w-full justify-start font-normal h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleClearChat}
              >
                <Eraser className="w-4 h-4 mr-3" /> Cancella chat
              </Button>
            </PopoverContent>
          </Popover>
        )}
      </header>

      {/* Messages */}
      <div 
        className="flex-1 overflow-y-auto p-4 flex flex-col gap-3" 
        ref={scrollRef}
        style={chatBgStyle}
      >
        {messages.map((msg: any, i) => {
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
                  {renderMessageContent(msg)}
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
        {isChatBlocked && (
          <div className="mb-2 mx-1 px-3 py-2 rounded-xl bg-destructive/10 text-destructive text-[13px] flex items-center gap-2">
            <Ban className="w-4 h-4 shrink-0" />
            <span className="flex-1">Hai bloccato {chatName}. Sblocca dal menu in alto per inviare messaggi.</span>
            {otherUserId && (
              <Button type="button" size="sm" variant="ghost" className="h-7 text-destructive hover:bg-destructive/15" onClick={() => unblockUser(otherUserId)}>
                Sblocca
              </Button>
            )}
          </div>
        )}
        <form onSubmit={handleSendText} className={`flex items-end gap-2 ${isChatBlocked ? "opacity-50 pointer-events-none" : ""}`} aria-disabled={isChatBlocked}>
          <fieldset disabled={isChatBlocked} className="contents">

          
          <Popover open={isAttachmentOpen} onOpenChange={setIsAttachmentOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-full h-12 w-12 text-muted-foreground hover:text-primary">
                <Paperclip className="w-5 h-5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-48 p-2 rounded-2xl mb-2 flex flex-col gap-1 shadow-lg border-border bg-card" align="start">
              <Button 
                variant="ghost" 
                className="justify-start px-3 h-12 font-medium" 
                onClick={() => imageInputRef.current?.click()}
              >
                <div className="w-8 h-8 rounded-full bg-blue-500/10 text-blue-500 flex items-center justify-center mr-3">
                  <Camera className="w-4 h-4" />
                </div>
                Foto
              </Button>
              <Button 
                variant="ghost" 
                className="justify-start px-3 h-12 font-medium"
                onClick={() => videoInputRef.current?.click()}
              >
                <div className="w-8 h-8 rounded-full bg-pink-500/10 text-pink-500 flex items-center justify-center mr-3">
                  <VideoIcon className="w-4 h-4" />
                </div>
                Video
              </Button>
              <Button 
                variant="ghost" 
                className="justify-start px-3 h-12 font-medium"
                onClick={() => pdfInputRef.current?.click()}
              >
                <div className="w-8 h-8 rounded-full bg-purple-500/10 text-purple-500 flex items-center justify-center mr-3">
                  <FileText className="w-4 h-4" />
                </div>
                Documento
              </Button>
            </PopoverContent>
          </Popover>

          <input 
            type="file" 
            ref={imageInputRef} 
            accept="image/*" 
            className="hidden" 
            onChange={(e) => handleFileUpload(e, 'image')} 
          />
          <input 
            type="file" 
            ref={videoInputRef} 
            accept="video/*" 
            className="hidden" 
            onChange={(e) => handleFileUpload(e, 'video')} 
          />
          <input 
            type="file" 
            ref={pdfInputRef} 
            accept="application/pdf,.pdf" 
            className="hidden" 
            onChange={(e) => handleFileUpload(e, 'pdf')} 
          />

          {isRecording ? (
            <div className="flex-1 bg-background border border-border rounded-[24px] min-h-[48px] flex items-center px-4 gap-3">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
              <span className="text-foreground tabular-nums text-[15px] font-medium">
                {formatDuration(recordSeconds)}
              </span>
              <span className="text-muted-foreground text-[13px] flex-1">
                Registrazione…
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 rounded-full h-10 w-10 text-red-500 hover:bg-red-500/10"
                onClick={cancelRecording}
              >
                <Trash2 className="w-5 h-5" />
              </Button>
            </div>
          ) : (
            <div className="flex-1 bg-background border border-border rounded-[24px] min-h-[48px] flex items-end p-1 focus-within:ring-1 focus-within:ring-primary/50 transition-shadow">
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Messaggio"
                className="flex-1 bg-transparent border-none outline-none resize-none max-h-32 min-h-[24px] text-[15px] py-2.5 px-3 text-foreground placeholder:text-muted-foreground"
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendText(e);
                  }
                }}
              />
            </div>
          )}

          {inputText.trim() && !isRecording ? (
            <Button
              type="submit"
              size="icon"
              className="shrink-0 rounded-full h-12 w-12 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
            >
              <Send className="w-5 h-5 ml-1" />
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              onClick={isRecording ? stopAndSendRecording : startRecording}
              className={`shrink-0 rounded-full h-12 w-12 shadow-sm transition-all ${
                isRecording
                  ? "bg-red-500 hover:bg-red-600 text-white"
                  : "bg-primary hover:bg-primary/90 text-primary-foreground"
              }`}
            >
              {isRecording ? <Square className="w-5 h-5 fill-current" /> : <Mic className="w-5 h-5" />}
            </Button>
          )}
          </fieldset>
        </form>
      </div>
    </div>
  );
}
