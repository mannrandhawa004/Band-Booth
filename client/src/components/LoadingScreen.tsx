import { useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import { HERO_IMAGE } from "../data";

export default function LoadingScreen({ onReady }: { onReady: () => void }) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timers.push(setTimeout(resolve, ms));
      });
    const image = new Image();
    const imageReady = new Promise<void>((resolve) => {
      image.onload = () => resolve();
      image.onerror = () => resolve();
    });
    image.src = HERO_IMAGE;
    if (image.complete) image.onload?.(new Event("load"));

    // A failed image or slow font must never leave the page behind a loader.
    Promise.race([
      Promise.all([
        imageReady,
        document.fonts.ready,
        wait(reducedMotion ? 0 : 1100),
      ]),
      wait(reducedMotion ? 500 : 2500),
    ]).then(() => {
      if (!cancelled) onReady();
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      image.onload = null;
      image.onerror = null;
    };
  }, [onReady, reducedMotion]);

  return (
    <motion.div
      className="loading-screen"
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: { duration: reducedMotion ? 0.1 : 0.45 },
      }}
      data-testid="loading-screen"
    >
      <div className="loader-top">
        <span>INDEPENDENT SPACES. ORIGINAL SOUNDS.</span>
      </div>
      <div className="loader-center" role="status" aria-live="polite">
        <div className="loader-sound" aria-hidden="true">
          {[18, 30, 46, 24, 38, 56, 32, 42, 22].map((height, index) => (
            <span
              key={index}
              style={{ height, animationDelay: `${index * -0.11}s` }}
            />
          ))}
        </div>
        <p>A little soundcheck.</p>
        <span className="loader-subtitle">Getting your space ready</span>
        <span className="sr-only">Loading The Band Booth website.</span>
      </div>
      <div className="loader-bottom">
        <span>DANDENONG, MELBOURNE</span>
        <button onClick={onReady} type="button">
          Skip intro <span aria-hidden="true">&rarr;</span>
        </button>
      </div>
    </motion.div>
  );
}
