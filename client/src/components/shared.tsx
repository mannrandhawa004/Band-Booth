import type { ReactNode, SVGProps } from "react";
import { motion, useReducedMotion } from "motion/react";
import { asset } from "../utils/asset";

export function SoundMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 42 40" fill="none" aria-hidden="true" {...props}>
      <path
        d="M4 17v6M11 10v20M18 3v34M25 9v22M32 13v14M39 18v4"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Brand() {
  return (
    <span className="brand">
      <img
        src={asset("/images/tbb-logo-ink.png")}
        alt="The Band Booth"
        className="brand-logo"
        width={432}
        height={271}
        decoding="async"
      />
    </span>
  );
}

export function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reducedMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reducedMotion ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="section-label">{children}</p>;
}
