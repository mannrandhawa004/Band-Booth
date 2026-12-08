import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { HERO_IMAGE } from "../data";

export default function Hero({
  ready,
  onBook,
}: {
  ready: boolean;
  onBook: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const reveal = (delay: number) => ({
    initial: { opacity: 0, y: reducedMotion ? 0 : 18 },
    animate: ready
      ? { opacity: 1, y: 0 }
      : { opacity: 0, y: reducedMotion ? 0 : 18 },
    transition: {
      duration: reducedMotion ? 0.1 : 0.8,
      delay: reducedMotion ? 0 : delay,
    },
  });

  return (
    <section className="hero" aria-labelledby="hero-title">
      <motion.img
        className="hero-image"
        src={HERO_IMAGE}
        alt="Musicians finding their sound together, surrounded by guitars, drums and warm studio light"
        fetchPriority="high"
        initial={{ scale: reducedMotion ? 1 : 1.035 }}
        animate={{ scale: ready ? 1 : reducedMotion ? 1 : 1.035 }}
        transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
      />
      <div className="hero-shade" aria-hidden="true" />
      <div className="page-width hero-inner">
        <motion.p {...reveal(0.05)} className="hero-eyebrow">
          INDEPENDENT REHEARSAL SPACES / MELBOURNE
        </motion.p>
        <motion.h1 {...reveal(0.15)} id="hero-title" className="hero-title">
          <span>THE BAND</span>{" "}
          <span>
            BOOTH<span className="hero-period">.</span>
          </span>
        </motion.h1>
        <motion.div {...reveal(0.3)} className="hero-bottom">
          <h2>Room for your sound.</h2>
          <button className="button button-paper" onClick={onBook}>
            Book your next session <ArrowUpRight size={19} />
          </button>
        </motion.div>
      </div>
    </section>
  );
}
