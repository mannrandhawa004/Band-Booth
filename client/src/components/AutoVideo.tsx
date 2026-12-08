import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";

export default function AutoVideo({
  src,
  label,
  poster,
  className = "",
  control = true,
}: {
  src: string;
  label: string;
  poster?: string;
  className?: string;
  control?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const reducedMotion = useReducedMotion();
  const [playing, setPlaying] = useState(!reducedMotion);

  useEffect(() => {
    const element = ref.current;
    if (!element || reducedMotion) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (playing) void element.play().catch(() => {});
        } else {
          element.pause();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [playing, reducedMotion]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (playing && !reducedMotion) void element.play().catch(() => {});
    else element.pause();
  }, [playing, reducedMotion]);

  return (
    <div className={`auto-video ${className}`}>
      <video
        ref={ref}
        src={src}
        poster={poster}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
      />
      {control && (
        <button
          type="button"
          className="video-toggle"
          aria-label={playing ? `Pause ${label}` : `Play ${label}`}
          onClick={() => setPlaying((current) => !current)}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
      )}
    </div>
  );
}
