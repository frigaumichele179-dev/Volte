import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/lib/auth-theme-context";
import { MOCK_STORIES, MOCK_USERS } from "@/lib/mock-data";
import { X, ChevronLeft, ChevronRight } from "lucide-react";

export default function StoryView({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const { user } = useApp();
  
  // Combine MOCK_STORIES with potential local state or just fallback to MOCK_STORIES.
  // Real app would fetch stories from context/store.
  // Since we pushed a story to Home's state, it's not here unless we pass it. 
  // For demo simplicity, we will just lookup in a global mutable store or pass state via context.
  // Wait, to keep it simple and within the constraints without full refactor, we can look at the Home state if we could.
  // Actually, MOCK_STORIES is imported. Home modifies its own state. The new story isn't in MOCK_STORIES.
  // Let's modify MOCK_STORIES directly in home.tsx so it's shared, or just accept the limitation.
  // Wait! The user says "New stories appear immediately and are viewable".
  // If we mutate MOCK_STORIES in home.tsx, it'll work. I'll modify home.tsx to mutate MOCK_STORIES.
  // For now, let's just use MOCK_STORIES here.
  const currentIndex = MOCK_STORIES.findIndex((s: any) => s.id === id);
  const [activeIdx, setActiveIdx] = useState(currentIndex >= 0 ? currentIndex : 0);
  const [progress, setProgress] = useState(0);

  const activeStory: any = MOCK_STORIES[activeIdx];
  const storyUser = MOCK_USERS.find(u => u.id === activeStory?.userId) || user;

  const isVideo = activeStory?.type === 'video' || activeStory?.imageUrl?.match(/\.(mp4|webm|ogg)$/i);

  useEffect(() => {
    if (!activeStory) return;
    
    setProgress(0);
    // If it's a video, progress is handled by timeupdate, but we'll just do a fallback 5s if image
    if (!isVideo) {
      const interval = setInterval(() => {
        setProgress(p => {
          if (p >= 100) {
            handleNext();
            return 100;
          }
          return p + 2; // 5 seconds per story
        });
      }, 100);
      return () => clearInterval(interval);
    }
  }, [activeIdx, activeStory, isVideo]);

  const handleNext = () => {
    if (activeIdx < MOCK_STORIES.length - 1) {
      setActiveIdx(activeIdx + 1);
    } else {
      setLocation("/");
    }
  };

  const handlePrev = () => {
    if (activeIdx > 0) {
      setActiveIdx(activeIdx - 1);
    } else {
      setProgress(0);
    }
  };

  if (!activeStory) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center touch-none">
      <div className="w-full max-w-md h-full relative overflow-hidden sm:rounded-xl">
        {/* Background */}
        {isVideo ? (
          <video 
            src={activeStory.imageUrl} 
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
            style={{ backgroundImage: `url(${activeStory.imageUrl})` }}
          />
        )}
        
        {/* Gradient overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/40 pointer-events-none" />

        {/* Progress bars */}
        <div className="absolute top-4 left-0 right-0 flex gap-1 px-4 z-20">
          {MOCK_STORIES.map((story, i) => (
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

        {/* Header */}
        <div className="absolute top-8 left-0 right-0 flex items-center justify-between px-4 z-20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-primary neon-glow-sm bg-black">
              <img src={storyUser?.avatar} alt={storyUser?.name} className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="font-semibold text-white drop-shadow-md">{storyUser?.name}</p>
              <p className="text-xs text-white/80 drop-shadow-md">{activeStory.timeAgo}</p>
            </div>
          </div>
          <button 
            onClick={() => setLocation("/")}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-black/20 backdrop-blur-md text-white"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Tap areas */}
        <div className="absolute inset-0 z-10 flex">
          <div className="w-1/3 h-full" onClick={handlePrev} />
          <div className="w-2/3 h-full" onClick={handleNext} />
        </div>
      </div>
    </div>
  );
}
