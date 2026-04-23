import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { fetchStories, subscribeStories, type StoryRow } from "@/lib/stories";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Adesso";
  if (m < 60) return `${m} min fa`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h fa`;
  return `${Math.floor(h / 24)} g fa`;
}

export default function StoryView({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const reload = async () => {
      const rows = await fetchStories();
      if (cancelled) return;
      setStories(rows);
      const idx = rows.findIndex((s) => s.id === id);
      if (idx >= 0) setActiveIdx(idx);
      setLoaded(true);
    };
    reload();
    const unsub = subscribeStories(reload);
    return () => {
      cancelled = true;
      unsub();
    };
  }, [id]);

  const activeStory = stories[activeIdx];
  const isVideo = activeStory?.media_kind === "video";

  const handleNext = () => {
    if (activeIdx < stories.length - 1) {
      setActiveIdx((i) => i + 1);
    } else {
      setLocation("/");
    }
  };

  const handlePrev = () => {
    if (activeIdx > 0) {
      setActiveIdx((i) => i - 1);
    } else {
      setProgress(0);
    }
  };

  useEffect(() => {
    if (!activeStory) return;
    setProgress(0);
    if (isVideo) return;
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          handleNext();
          return 100;
        }
        return p + 2;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [activeIdx, activeStory?.id, isVideo]);

  if (loaded && stories.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center text-white">
        <p className="mb-4">Nessuna storia disponibile.</p>
        <button onClick={() => setLocation("/")} className="px-4 py-2 rounded-full bg-white/10">Torna indietro</button>
      </div>
    );
  }

  if (!activeStory) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center touch-none">
      <div className="w-full max-w-md h-full relative overflow-hidden sm:rounded-xl">
        {isVideo ? (
          <video
            src={activeStory.media_url}
            className="absolute inset-0 w-full h-full object-cover"
            autoPlay
            playsInline
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              setProgress((el.currentTime / el.duration) * 100);
            }}
            onEnded={handleNext}
          />
        ) : (
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${activeStory.media_url})` }}
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/40 pointer-events-none" />

        <div className="absolute top-4 left-0 right-0 flex gap-1 px-4 z-20">
          {stories.map((story, i) => (
            <div key={story.id} className="h-1 flex-1 bg-white/30 rounded-full overflow-hidden backdrop-blur-sm">
              <motion.div
                className="h-full bg-white"
                initial={{ width: i < activeIdx ? "100%" : "0%" }}
                animate={{ width: i === activeIdx ? `${progress}%` : i < activeIdx ? "100%" : "0%" }}
                transition={{ ease: "linear", duration: 0.1 }}
              />
            </div>
          ))}
        </div>

        <div className="absolute top-8 left-0 right-0 flex items-center justify-between px-4 z-20">
          <div className="flex items-center gap-3">
            <Avatar className="w-10 h-10 border-2 border-primary">
              <AvatarImage src={activeStory.user_avatar || undefined} />
              <AvatarFallback>{activeStory.user_name[0]}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold text-white drop-shadow-md">{activeStory.user_name}</p>
              <p className="text-xs text-white/80 drop-shadow-md">{timeAgo(activeStory.created_at)}</p>
            </div>
          </div>
          <button
            onClick={() => setLocation("/")}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-black/20 backdrop-blur-md text-white"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="absolute inset-0 z-10 flex">
          <div className="w-1/3 h-full" onClick={handlePrev} />
          <div className="w-2/3 h-full" onClick={handleNext} />
        </div>
      </div>
    </div>
  );
}
