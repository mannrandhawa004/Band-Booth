import type { ReactNode } from "react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { AnimatePresence, MotionConfig } from "motion/react";
import {
  BrowserRouter,
  MemoryRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import Nav from "./components/Nav";
import { Contact } from "./components/Closing";
const FuzzyCritterFooter = lazy(() => import("./footer/FuzzyCritterFooter"));
import { createDefaultFooterConfig } from "../shared/footer-data.js";
import { useAccountUser } from "./utils/auth";
const BookingPage = lazy(() => import("./pages/LiveBookings").then((module) => ({ default: module.BookingPage })));
const MyBookings = lazy(() => import("./pages/LiveBookings").then((module) => ({ default: module.MyBookings })));
import LoadingScreen from "./components/LoadingScreen";
const PhotoViewer = lazy(() => import("./components/PhotoViewer"));
import Home from "./pages/Home";
const RoomsPage = lazy(() => import("./pages/Rooms"));
const StudioPage = lazy(() => import("./pages/Studio"));
const ServicesPage = lazy(() => import("./pages/Services"));
const BandsForHirePage = lazy(() => import("./pages/BandsForHire"));
const BandProfilePage = lazy(() => import("./pages/BandProfile"));
import { BAND_PROFILES } from "./bands";
const AboutPage = lazy(() => import("./pages/About"));
const ContactPage = lazy(() => import("./pages/Contact"));
const AuthPage = lazy(() => import("./pages/Auth"));
const AdminPage = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));

function ScrollToTop() {
  const { pathname, search, hash, state } = useLocation();
  useEffect(() => {
    if ((state as { keepScroll?: boolean } | null)?.keepScroll) return;
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      requestAnimationFrame(() => {
        const target = document.getElementById(id);
        if (target) target.scrollIntoView();
        else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [pathname, search, hash, state]);
  return null;
}

function DeferredFooter({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "500px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);
  return (
    <div ref={ref} style={{ minHeight: visible ? undefined : 240 }}>
      {visible ? <Suspense fallback={null}>{children}</Suspense> : null}
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();
  const standaloneAccount = ["/account", "/account/"].includes(location.pathname.toLowerCase());
  const standaloneAdmin = /^\/admin(?:\/|$)/i.test(location.pathname);
  const standaloneFooter = location.pathname === "/footer";
  const standalone = standaloneAccount || standaloneAdmin || standaloneFooter;
  const footerDefaults = useMemo(() => createDefaultFooterConfig(), []);
  const footerCritters = footerDefaults.critters;
  const [welcome, setWelcome] = useState<string | null>(null);
  const [signedOutToast, setSignedOutToast] = useState(false);
  const user = useAccountUser();
  const prevUser = useRef(user);

  useEffect(() => {
    if (prevUser.current && user === null) {
      setWelcome(null);
      setSignedOutToast(true);
    }
    prevUser.current = user;
  }, [user]);

  useEffect(() => {
    if (!signedOutToast || !ready) return;
    const timer = window.setTimeout(() => setSignedOutToast(false), 4500);
    return () => window.clearTimeout(timer);
  }, [signedOutToast, ready]);

  const welcomeName = location.state?.welcomeName;
  useEffect(() => {
    if ((!standaloneAdmin && location.pathname !== "/") || typeof welcomeName !== "string") return;
    setWelcome(welcomeName);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, welcomeName, navigate, standaloneAdmin]);
  useEffect(() => {
    if (!welcome || !ready) return;
    const timer = window.setTimeout(() => setWelcome(null), 5000);
    return () => window.clearTimeout(timer);
  }, [welcome, ready]);

  const [activePhoto, setActivePhoto] = useState<number | null>(null);
  const finishLoading = useCallback(() => setLoading(false), []);

  useEffect(() => {
    if (ready) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [ready]);

  const openBooking = useCallback((roomId?: string) => { navigate("/book" + (roomId ? "?room=" + roomId : "")); }, [navigate]);

  return (
    <>
      <ScrollToTop />
      <AnimatePresence onExitComplete={() => setReady(true)}>
        {loading && <LoadingScreen key="loading" onReady={finishLoading} />}
      </AnimatePresence>
      <div
        id="top"
        className="site"
        inert={!ready}
        aria-hidden={!ready || undefined}
      >
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {!standalone && <Nav onBook={() => openBooking()} />}
        <main
          id="main"
          className={location.pathname === "/" || standalone ? undefined : "inner-page"}
        >
          <Suspense fallback={<p className="page-width" role="status">Loading page...</p>}>
          <Routes>
            <Route
              path="/"
              element={
                <Home
                  ready={ready}
                  onBook={openBooking}
                  onPhoto={setActivePhoto}
                />
              }
            />
            <Route
              path="/rooms"
              element={
                <RoomsPage onBook={openBooking} />
              }
            />
            <Route
              path="/general-6"
              element={<Navigate to="/rooms" replace />}
            />
            <Route
              path="/studio"
              element={<StudioPage onPhoto={setActivePhoto} />}
            />
            <Route path="/hire" element={<ServicesPage />} />
            <Route path="/services-4" element={<Navigate to="/hire" replace />} />
            <Route path="/bands-for-hire" element={<BandsForHirePage />} />
            <Route path="/services-4-1" element={<Navigate to="/bands-for-hire" replace />} />
            {BAND_PROFILES.map((band) => (
              <Route key={band.path} path={band.path} element={<BandProfilePage band={band} />} />
            ))}
            <Route path="/about" element={<AboutPage />} />
            <Route path="/about-3" element={<Navigate to="/about" replace />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/contact-3" element={<Navigate to="/contact" replace />} />
            <Route path="/account" element={<AuthPage />} />
            <Route path="/book" element={<BookingPage />} />
            <Route path="/account/bookings" element={<MyBookings />} />
            <Route path="/admin/*" element={<AdminPage />} />
            <Route
              path="/footer"
              element={
                <FuzzyCritterFooter
                  wordmark={footerDefaults.wordmark}
                  name={footerDefaults.name}
                  tagline={footerDefaults.tagline}
                  dropLabel={footerDefaults.dropLabel}
                  critters={footerCritters}
                  gravity={footerDefaults.gravity}
                  bounce={footerDefaults.bounce}
                  wind={footerDefaults.wind}
                  density={footerDefaults.density}
                  sound={footerDefaults.sound}
                  curve={footerDefaults.curve}
                  idleHops={footerDefaults.idleHops}
                  autoDrop
                />
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <ScrollToTop />
          </Suspense>
          {!standalone && <Contact onBook={() => openBooking()} />}
        </main>
        {!standalone && (
          <DeferredFooter>
            <FuzzyCritterFooter
              wordmark={footerDefaults.wordmark}
              name={footerDefaults.name}
              tagline={footerDefaults.tagline}
              dropLabel={footerDefaults.dropLabel}
              critters={footerCritters}
              gravity={footerDefaults.gravity}
              bounce={footerDefaults.bounce}
              wind={footerDefaults.wind}
              density={footerDefaults.density}
              sound={footerDefaults.sound}
              curve={footerDefaults.curve}
              idleHops={footerDefaults.idleHops}
            />
          </DeferredFooter>
        )}
      </div>

      <div className="welcome-region" role="status" aria-live="polite">
        {ready && (location.pathname === "/" || standaloneAdmin) && welcome && (
          <div className="welcome-toast">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>Welcome back, {welcome}!</span>
          </div>
        )}
        {ready && signedOutToast && (
          <div className="welcome-toast">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>You have been logged out successfully.</span>
          </div>
        )}
      </div>
      {activePhoto !== null && (
        <Suspense fallback={null}>
          <PhotoViewer
            index={activePhoto}
            onChange={setActivePhoto}
            onClose={() => setActivePhoto(null)}
          />
        </Suspense>
      )}
    </>
  );
}

const isFilePreview =
  typeof window !== "undefined" && window.location.protocol === "file:";

function AppRouter({ children }: { children: ReactNode }) {
  // BrowserRouter needs a server: when index.html is opened from disk the
  // file path becomes the route and every URL falls through to NotFound.
  // Fall back to an in-memory router so the built file previews at home.
  if (isFilePreview) {
    return <MemoryRouter initialEntries={["/"]}>{children}</MemoryRouter>;
  }
  return <BrowserRouter>{children}</BrowserRouter>;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppRouter>
        <AppShell />
      </AppRouter>
    </MotionConfig>
  );
}
