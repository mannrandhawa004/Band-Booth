import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  X,
} from "lucide-react";
import {
  EXTRAS,
  getMelbourneDate,
  getSessionRate,
  ROOMS,
  SESSION_OPTIONS,
  type Session,
} from "../data";
import { SoundMark } from "./shared";

type Draft = {
  roomId: string;
  date: string;
  session: Session;
  extras: string[];
};
const STORAGE_KEY = "band-booth-session-plan";

function readDraft(): Draft {
  const fallback: Draft = {
    roomId: "aqua",
    date: "",
    session: "day",
    extras: [],
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return fallback;
    const roomId = ROOMS.some((room) => room.id === saved.roomId)
      ? saved.roomId
      : "aqua";
    const validDate =
      typeof saved.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(saved.date) &&
      saved.date >= getMelbourneDate() &&
      !Number.isNaN(new Date(`${saved.date}T12:00:00`).getTime());
    const extras: string[] = Array.isArray(saved.extras)
      ? saved.extras.filter(
          (id: unknown) =>
            typeof id === "string" &&
            EXTRAS.some((extra) => extra.id === id) &&
            (id !== "lighting" || roomId === "green"),
        )
      : [];
    return {
      roomId,
      date: validDate ? saved.date : "",
      session: saved.session === "night" ? "night" : "day",
      extras: [...new Set(extras)].filter(
        (id) => id !== "shells" || !extras.includes("full-kit"),
      ),
    };
  } catch {
    return fallback;
  }
}

export default function BookingDialog({
  open,
  initialRoom,
  onClose,
}: {
  open: boolean;
  initialRoom?: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [draft, setDraft] = useState<Draft>(readDraft);
  const [review, setReview] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const room = ROOMS.find((item) => item.id === draft.roomId) || ROOMS[0];
  const session = SESSION_OPTIONS.find((item) => item.id === draft.session)!;
  const selectedExtras = EXTRAS.filter((extra) =>
    draft.extras.includes(extra.id),
  );
  const roomRate = getSessionRate(room, draft.date, draft.session);
  const total =
    roomRate + selectedExtras.reduce((sum, extra) => sum + extra.price, 0);
  const formattedDate = draft.date
    ? new Date(`${draft.date}T12:00:00`).toLocaleDateString("en-AU", {
        weekday: "short",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "Choose your date";

  useEffect(() => {
    if (!open) return;
    setReview(false);
    setDownloaded(false);
    setDraft((previous) => ({
      ...previous,
      date: previous.date >= getMelbourneDate() ? previous.date : "",
      roomId: initialRoom || previous.roomId,
      extras:
        initialRoom && initialRoom !== "green"
          ? previous.extras.filter((id) => id !== "lighting")
          : previous.extras,
    }));
    const element = dialog.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [open, initialRoom]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      /* Storage is optional in private browsing. */
    }
  }, [draft]);

  useEffect(() => {
    if (review) heading.current?.focus();
  }, [review]);

  function setRoom(roomId: string) {
    setDraft((previous) => ({
      ...previous,
      roomId,
      extras: previous.extras.filter(
        (id) => roomId === "green" || id !== "lighting",
      ),
    }));
  }

  function toggleExtra(id: string) {
    setDraft((previous) => {
      let extras = previous.extras.includes(id)
        ? previous.extras.filter((extra) => extra !== id)
        : [...previous.extras, id];
      if (id === "full-kit")
        extras = extras.filter((extra) => extra !== "shells");
      if (id === "shells")
        extras = extras.filter((extra) => extra !== "full-kit");
      return { ...previous, extras };
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (event.currentTarget.reportValidity()) setReview(true);
  }

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
      onClose();
  }

  function containFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const controls = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]',
      ),
    ).filter((element) => element.getClientRects().length > 0);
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

  function downloadPlan() {
    const text = [
      "THE BAND BOOTH - SESSION PLAN",
      "",
      room.name,
      formattedDate,
      `${session.name}: ${session.time}`,
      "",
      `Room session: AUD $${roomRate}`,
      ...selectedExtras.map((extra) => `${extra.name}: AUD $${extra.price}`),
      `Estimated total: AUD $${total}`,
      "",
      "This is a plan, not a confirmed booking.",
      "Continue to the booking page to check availability and complete payment.",
      "36 Hutton Street, Dandenong VIC 3175",
      "0489 289 109",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `band-booth-${draft.date}-session.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloaded(true);
  }

  return (
    <dialog
      ref={dialog}
      className="booking-dialog"
      aria-labelledby="booking-heading"
      aria-describedby="booking-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={closeOnBackdrop}
      onKeyDown={containFocus}
    >
      <div className="booking-content">
        <div className="booking-topline">
          <SoundMark />
          <span>
            {review ? "02 / YOUR SESSION PLAN" : "01 / MAKE IT YOUR SESSION"}
          </span>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close session planner"
          >
            <X size={23} />
          </button>
        </div>
        <h2 id="booking-heading" ref={heading} tabIndex={-1}>
          {review ? "A good session starts here." : "Make some room for music."}
        </h2>
        <p id="booking-description" className="booking-description">
          {review
            ? "Your plan is ready. Live availability and payment are one step away."
            : "Pick a room, find your time, and make it yours. We'll open the live booking board so you can confirm availability and pay."}
        </p>

        {review ? (
          <div className="booking-review">
            <div className="review-room">
              <span className="room-dot" style={{ background: room.color }} />
              <h3>{room.name}</h3>
              <span>
                {room.width}m &times; {room.depth}m
              </span>
            </div>
            <dl className="review-details">
              <div>
                <dt>Your date</dt>
                <dd>{formattedDate}</dd>
              </div>
              <div>
                <dt>Your session</dt>
                <dd>
                  {session.name}
                  <span>{session.time}</span>
                </dd>
              </div>
              <div>
                <dt>Room rate</dt>
                <dd>${roomRate}</dd>
              </div>
              {selectedExtras.map((extra) => (
                <div key={extra.id}>
                  <dt>{extra.name}</dt>
                  <dd>${extra.price}</dd>
                </div>
              ))}
            </dl>
            <div className="booking-total">
              <span>
                Estimated total <small>AUD / per session</small>
              </span>
              <strong>${total}</strong>
            </div>
            <p className="booking-disclaimer">
              Nothing is reserved yet. Continue to the booking board to check
              live availability, add any extras and pay to confirm. Your plan is
              carried across and saved on this device.
            </p>
            <a
              className="button button-coral booking-submit"
              href={`/book?room=${room.id}&date=${encodeURIComponent(draft.date)}&session=${session.id}`}
              onClick={onClose}
            >
              Continue to live booking <ArrowUpRight size={19} />
            </a>
            <div className="review-actions">
              <button className="text-link" onClick={() => setReview(false)}>
                <ArrowLeft size={16} />
                Edit session
              </button>
              <button className="text-link" onClick={downloadPlan}>
                {downloaded ? <Check size={16} /> : <Download size={16} />}
                {downloaded ? "Plan downloaded" : "Save a copy"}
              </button>
            </div>
            <span className="sr-only" role="status">
              {downloaded ? "Your session plan has been downloaded." : ""}
            </span>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="booking-fields">
              <div>
                <label htmlFor="booking-room">Your room</label>
                <select
                  id="booking-room"
                  value={draft.roomId}
                  onChange={(event) => setRoom(event.target.value)}
                  autoFocus
                >
                  {ROOMS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="booking-date">Your date</label>
                <input
                  type="date"
                  id="booking-date"
                  required
                  min={getMelbourneDate()}
                  value={draft.date}
                  onChange={(event) =>
                    setDraft({ ...draft, date: event.target.value })
                  }
                />
              </div>
            </div>
            <fieldset className="booking-sessions">
              <legend>
                Your time <span>Melbourne local time</span>
              </legend>
              <div>
                {SESSION_OPTIONS.map((option) => (
                  <label
                    key={option.id}
                    className={
                      draft.session === option.id
                        ? "session-option selected"
                        : "session-option"
                    }
                  >
                    <input
                      type="radio"
                      name="session"
                      value={option.id}
                      checked={draft.session === option.id}
                      onChange={() =>
                        setDraft({ ...draft, session: option.id })
                      }
                    />
                    <span>
                      {option.name}
                      <small>{option.time}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="booking-extras">
              <legend>
                A little extra gear <span>Optional</span>
              </legend>
              <div>
                {EXTRAS.map((extra) => (
                  <label
                    key={extra.id}
                    className={
                      extra.id === "lighting" && draft.roomId !== "green"
                        ? "extra-option disabled"
                        : "extra-option"
                    }
                  >
                    <input
                      type="checkbox"
                      checked={draft.extras.includes(extra.id)}
                      disabled={
                        extra.id === "lighting" && draft.roomId !== "green"
                      }
                      onChange={() => toggleExtra(extra.id)}
                    />
                    <span>
                      {extra.name}
                      <small>{extra.detail}</small>
                    </span>
                    <strong>+${extra.price}</strong>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="booking-total" aria-live="polite">
              <span>
                Estimated total{" "}
                <small>
                  AUD / per session{!draft.date && " / weekday rate"}
                </small>
              </span>
              <strong>${total}</strong>
            </div>
            <button
              className="button button-coral booking-submit"
              type="submit"
            >
              Review your session <ArrowRight size={18} />
            </button>
            <p className="booking-footnote">
              Planning only. Live availability and final prices are confirmed on
              the booking page.
            </p>
          </form>
        )}
      </div>
    </dialog>
  );
}
