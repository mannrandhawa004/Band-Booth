import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { GALLERY } from "../data";

export default function PhotoViewer({
  index,
  onChange,
  onClose,
}: {
  index: number | null;
  onChange: (index: number) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  const open = index !== null;
  const photo = GALLERY[index ?? 0];

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const focused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    element?.showModal();
    closeButton.current?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
      focused?.focus({ preventScroll: true });
    };
  }, [open]);

  function move(direction: number) {
    onChange(((index ?? 0) + direction + GALLERY.length) % GALLERY.length);
  }

  function keyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
    if (event.key === "Tab") {
      const controls = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>(
          "button:not([disabled])",
        ),
      );
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  function clickBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={dialog}
      className="photo-viewer"
      aria-label="Studio photo gallery"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={keyDown}
      onClick={clickBackdrop}
    >
      <div className="photo-viewer-header">
        <span>THE BAND BOOTH / IN PICTURES</span>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label="Close photo gallery"
        >
          <X size={24} />
        </button>
      </div>
      <div
        className="photo-viewer-stage"
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStart.current === null) return;
          const delta =
            (event.changedTouches[0]?.clientX ?? touchStart.current) -
            touchStart.current;
          if (Math.abs(delta) > 60) move(delta < 0 ? 1 : -1);
          touchStart.current = null;
        }}
      >
        <button
          className="photo-arrow photo-previous"
          type="button"
          aria-label="Previous photo"
          onClick={() => move(-1)}
        >
          <ArrowLeft size={23} />
        </button>
        {open && (
          <motion.img
            key={photo.src}
            src={photo.src}
            alt={photo.alt}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
          />
        )}
        <button
          className="photo-arrow photo-next"
          type="button"
          aria-label="Next photo"
          onClick={() => move(1)}
        >
          <ArrowRight size={23} />
        </button>
      </div>
      <div className="photo-viewer-caption">
        <div>
          <h2>{photo.title}</h2>
          <p>{photo.credit}</p>
        </div>
        <span role="status" aria-live="polite">
          {String((index ?? 0) + 1).padStart(2, "0")} /{" "}
          {String(GALLERY.length).padStart(2, "0")}
        </span>
      </div>
    </dialog>
  );
}
