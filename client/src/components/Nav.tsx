import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, User, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuthSession } from "../utils/auth";
import { ProfilePopup } from "../pages/BookingWorkspace";
import { Brand } from "./shared";

const links = [
  { label: "Rooms", to: "/rooms" },
  { label: "Tours", to: "/general-6" },
  { label: "Studio", to: "/studio" },
  { label: "Rates", to: "/pricing" },
  { label: "Hire", to: "/services-4" },
  { label: "Bands for Hire", to: "/services-4-1" },
  { label: "About", to: "/about-3" },
  { label: "Contact", to: "/contact-3" },
];

export default function Nav({ onBook }: { onBook: () => void }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const session = useAuthSession();
  const accountLabel = session ? "Account" : "Sign in";
  const accountAriaLabel = session
    ? `Your account${session.user.name ? `, signed in as ${session.user.name}` : ""}`
    : "Sign in or create an account";

  useEffect(() => { setOpen(false); setProfileOpen(false); }, [pathname]);
  useEffect(() => { if (!session) setProfileOpen(false); }, [session]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const desktop = window.matchMedia("(min-width: 1000px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function book() {
    setOpen(false);
    onBook();
  }

  return (
    <header className="site-header header-solid">
      {session && profileOpen && <ProfilePopup close={() => { setProfileOpen(false); requestAnimationFrame(() => profileTrigger.current?.focus()); }} />}
      <div className="page-width nav-inner">
        <Link
          className="brand-link"
          to="/"
          aria-label="The Band Booth home"
          onClick={() => setOpen(false)}
        >
          <Brand />
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={pathname === link.to ? "is-current" : undefined}
              aria-current={pathname === link.to ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="nav-actions">
          {session && <button ref={profileTrigger} className="account-link profile-trigger" aria-label="View profile" aria-haspopup="dialog" onClick={() => setProfileOpen(true)}><User size={18} aria-hidden="true" /><span>Profile</span></button>}
          {!session && <Link
            to="/account"
            className={
              pathname === "/account"
                ? "account-link is-current"
                : "account-link"
            }
            aria-label={accountAriaLabel}
            aria-current={pathname === "/account" ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            <User size={16} aria-hidden="true" />
            <span>{accountLabel}</span>
          </Link>}
          <button className="button button-coral nav-book" onClick={book}>
            Book a room <ArrowUpRight size={18} />
          </button>
          <button
            ref={trigger}
            className="menu-toggle"
            type="button"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-navigation"
            className="mobile-nav"
            aria-label="Mobile navigation"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="page-width mobile-nav-inner">
              {links.map((link, index) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setOpen(false)}
                  aria-current={pathname === link.to ? "page" : undefined}
                >
                  <span className="mobile-link-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {link.label}
                  <ArrowUpRight size={21} />
                </Link>
              ))}
              <Link
                to="/account"
                onClick={() => setOpen(false)}
                aria-current={pathname === "/account" ? "page" : undefined}
              >
                <span className="mobile-link-index">
                  {String(links.length + 1).padStart(2, "0")}
                </span>
                {session ? "Your account" : "Sign in"}
                <ArrowUpRight size={21} />
              </Link>
              <a href="#contact" onClick={() => setOpen(false)}>
                <span className="mobile-link-index">
                  {String(links.length + 2).padStart(2, "0")}
                </span>
                Find us
                <ArrowUpRight size={21} />
              </a>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
