import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, User, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuthSession } from "../utils/auth";
const ProfilePopup = lazy(() => import("../pages/BookingWorkspace").then((module) => ({ default: module.ProfilePopup })));
import { Brand } from "./shared";

const links = [
  { label: "Rooms", to: "/rooms" },
  { label: "Studio", to: "/studio" },
  { label: "Hire", to: "/hire" },
  { label: "Bands for Hire", to: "/bands-for-hire" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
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
      {session && profileOpen && <Suspense fallback={null}><ProfilePopup close={() => { setProfileOpen(false); requestAnimationFrame(() => profileTrigger.current?.focus()); }} /></Suspense>}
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
          {session && (
            <button
              ref={profileTrigger}
              className="account-link profile-trigger"
              aria-label={`View profile for ${session.user.email}`}
              aria-haspopup="dialog"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen(true)}
            >
              <span className="profile-initial" aria-hidden="true">{session.user.email.trim().slice(0, 2).toUpperCase() || "?"}</span>
            </button>
          )}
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
              {links.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setOpen(false)}
                  aria-current={pathname === link.to ? "page" : undefined}
                >
                  {link.label}
                  <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              ))}
              {session ? (
                <button
                  type="button"
                  className="mobile-nav-btn"
                  onClick={() => {
                    setOpen(false);
                    setProfileOpen(true);
                  }}
                >
                  <span className="mobile-profile-avatar" aria-hidden="true">{session.user.email.trim().slice(0, 2).toUpperCase() || "?"}</span>
                  <span className="mobile-profile-details">
                    <span>Profile</span>
                    <span className="mobile-profile-email">{session.user.email}</span>
                  </span>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </button>
              ) : (
                <Link
                  to="/account"
                  onClick={() => setOpen(false)}
                  aria-current={pathname === "/account" ? "page" : undefined}
                >
                  {accountLabel}
                  <User size={17} aria-hidden="true" />
                </Link>
              )}
              <button type="button" className="button button-coral mobile-nav-book" onClick={book}>
                Book a room <ArrowUpRight size={18} aria-hidden="true" />
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
