import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { CONTACT_EMAIL, FAQS } from "../data";
import { Reveal, SectionLabel } from "./shared";

export default function Questions() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section
      id="faq"
      className="faq-section section-space"
      aria-labelledby="faq-heading"
    >
      <div className="page-width faq-grid">
        <Reveal className="faq-heading">
          <SectionLabel>THE SMALL DETAILS</SectionLabel>
          <h2 id="faq-heading" className="display-heading">
            Before you plug in.
          </h2>
          <a className="text-link" href={`mailto:${CONTACT_EMAIL}`}>
            Ask the booth <ArrowUpRight size={17} />
          </a>
        </Reveal>
        <Reveal delay={0.1} className="faq-list">
          {FAQS.map((faq, index) => (
            <div
              className={`faq-item ${open === index ? "is-open" : ""}`}
              key={faq.q}
            >
              <h3>
                <button
                  id={`faq-question-${index}`}
                  aria-expanded={open === index}
                  aria-controls={`faq-answer-${index}`}
                  onClick={() => setOpen(open === index ? null : index)}
                >
                  {faq.q}
                  {open === index ? <Minus size={19} /> : <Plus size={19} />}
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {open === index && (
                  <motion.div
                    id={`faq-answer-${index}`}
                    role="region"
                    aria-labelledby={`faq-question-${index}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="faq-answer"
                  >
                    <p>{faq.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
