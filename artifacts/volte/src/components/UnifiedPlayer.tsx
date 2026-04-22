import React, { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";

export type MediaSource = 
  | { kind: "youtube"; value: string }
  | { kind: "vimeo"; value: string }
  | { kind: "twitch"; value: string }
  | { kind: "video"; value: string }
  | { kind: "camera"; value: MediaStream };

interface UnifiedPlayerProps {
  source: MediaSource;
  className?: string;
  autoPlay?: boolean;
}

export function UnifiedPlayer({ source, className = "", autoPlay = true }: UnifiedPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(autoPlay);

  useEffect(() => {
    if (source.kind === "camera" && videoRef.current) {
      videoRef.current.srcObject = source.value;
      if (autoPlay) {
        videoRef.current.play().catch(console.error);
      }
    }
  }, [source, autoPlay]);

  if (source.kind === "youtube") {
    let videoId = "";
    const ytRegex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
    const match = source.value.match(ytRegex);
    if (match && match[1]) {
      videoId = match[1];
    }
    if (!videoId) return <div className={`bg-black flex items-center justify-center text-white ${className}`}>Invalid YouTube URL</div>;
    
    return (
      <iframe
        className={`w-full h-full object-cover ${className}`}
        src={`https://www.youtube.com/embed/${videoId}?autoplay=${autoPlay ? 1 : 0}`}
        title="YouTube video player"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      ></iframe>
    );
  }

  if (source.kind === "vimeo") {
    let videoId = "";
    const vimeoRegex = /(?:https?:\/\/)?(?:www\.)?vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)(?:$|\/|\?)/;
    const match = source.value.match(vimeoRegex);
    if (match && match[3]) {
      videoId = match[3];
    }
    if (!videoId) return <div className={`bg-black flex items-center justify-center text-white ${className}`}>Invalid Vimeo URL</div>;

    return (
      <iframe
        className={`w-full h-full object-cover ${className}`}
        src={`https://player.vimeo.com/video/${videoId}?autoplay=${autoPlay ? 1 : 0}`}
        title="Vimeo video player"
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
      ></iframe>
    );
  }

  if (source.kind === "twitch") {
    let channel = "";
    const twitchRegex = /(?:https?:\/\/)?(?:www\.)?twitch\.tv\/([a-zA-Z0-9_]+)/;
    const match = source.value.match(twitchRegex);
    if (match && match[1]) {
      channel = match[1];
    }
    if (!channel) return <div className={`bg-black flex items-center justify-center text-white ${className}`}>Invalid Twitch URL</div>;

    const hostname = window.location.hostname;
    return (
      <iframe
        className={`w-full h-full object-cover ${className}`}
        src={`https://player.twitch.tv/?channel=${channel}&parent=${hostname}&autoplay=${autoPlay}`}
        allowFullScreen
      ></iframe>
    );
  }

  if (source.kind === "camera") {
    return (
      <video
        ref={videoRef}
        className={`w-full h-full object-cover ${className}`}
        autoPlay={autoPlay}
        muted
        playsInline
      />
    );
  }

  // Fallback: Direct video
  return (
    <video
      ref={videoRef}
      className={`w-full h-full object-cover ${className}`}
      src={source.value}
      autoPlay={autoPlay}
      controls
      playsInline
    />
  );
}
