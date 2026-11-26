import { useState, useRef, useEffect } from "react";
import { Pause, Play, Maximize, VideoOff } from "lucide-react";

const formatTime = (s = 0) => {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

const Editorial = ({ secureUrl, thumbnailUrl, duration }) => {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [total, setTotal] = useState(duration || 0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onTime = () => setCurrentTime(v.currentTime);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onMeta = () => Number.isFinite(v.duration) && setTotal(v.duration);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("ended", onPause);
    v.addEventListener("loadedmetadata", onMeta);
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("ended", onPause);
      v.removeEventListener("loadedmetadata", onMeta);
    };
  }, [secureUrl]);

  if (!secureUrl || failed) {
    return (
      <div className="surface px-6 py-14 text-center max-w-xl">
        <VideoOff className="mx-auto text-faint" />
        <p className="font-display text-lg font-semibold mt-3">{failed ? "The video didn't load" : "No video editorial yet"}</p>
        <p className="text-sm text-muted mt-1.5">
          {failed ? "Try reloading the page in a moment." : "Check the Solutions tab, or ask the tutor to walk you through an approach."}
        </p>
      </div>
    );
  }

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play(); else v.pause();
  };

  // Only use the poster if it's a real URL (old records stored an <img> tag here)
  const poster = thumbnailUrl?.startsWith("http") ? thumbnailUrl : undefined;

  return (
    <div className="max-w-3xl">
      <div className="group relative rounded-xl overflow-hidden border border-line bg-black">
        <video ref={videoRef} src={secureUrl} poster={poster} onClick={toggle} onError={() => setFailed(true)}
          className="w-full aspect-video cursor-pointer" preload="metadata" />
        {!isPlaying && (
          <button onClick={toggle} aria-label="Play"
            className="absolute inset-0 m-auto size-16 grid place-items-center rounded-full bg-accent text-accent-ink shadow-xl">
            <Play size={26} className="ml-1" />
          </button>
        )}
        <div className={`absolute inset-x-0 bottom-0 flex items-center gap-3 px-4 py-3 bg-gradient-to-t from-black/80 to-transparent transition-opacity ${
          isPlaying ? "opacity-0 group-hover:opacity-100 focus-within:opacity-100" : "opacity-100"}`}>
          <button onClick={toggle} aria-label={isPlaying ? "Pause" : "Play"} className="text-white">
            {isPlaying ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <span className="font-mono text-xs text-white/90 w-10">{formatTime(currentTime)}</span>
          <input type="range" min="0" max={total || 0} step="0.1" value={currentTime} aria-label="Seek"
            onChange={(e) => { if (videoRef.current) videoRef.current.currentTime = Number(e.target.value); }}
            className="flex-1 accent-[var(--color-accent)] h-1" />
          <span className="font-mono text-xs text-white/70 w-10 text-right">{formatTime(total)}</span>
          <button onClick={() => videoRef.current?.requestFullscreen?.()} aria-label="Full screen" className="text-white">
            <Maximize size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Editorial;
