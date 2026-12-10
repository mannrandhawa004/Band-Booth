import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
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
import FuzzyCritterFooter from "./footer/FuzzyCritterFooter";
import { createDefaultFooterConfig } from "../shared/footer-data.js";
import { fetchFooterConfig } from "./utils/footerApi";
import { BookingPage, MyBookings } from "./pages/BookingWorkspace";
import LoadingScreen from "./components/LoadingScreen";
import PhotoViewer from "./components/PhotoViewer";
import Home from "./pages/Home";
import RoomsPage from "./pages/Rooms";
import StudioPage from "./pages/Studio";
import ServicesPage from "./pages/Services";
import BandsForHirePage from "./pages/BandsForHire";
import BandProfilePage from "./pages/BandProfile";
import { BAND_PROFILES } from "./bands";
import AboutPage from "./pages/About";
import ContactPage from "./pages/Contact";
import AuthPage from "./pages/Auth";
import AdminPage from "./pages/Admin";
import NotFound from "./pages/NotFound";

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

function AppShell() {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();
  const standaloneAccount = ["/account", "/account/"].includes(location.pathname.toLowerCase());
  const standaloneAdmin = /^\/admin(?:\/|$)/i.test(location.pathname);
  const standaloneFooter = location.pathname === "/footer";
  const standalone = standaloneAccount || standaloneAdmin || standaloneFooter;
  const [footerConfig, setFooterConfig] = useState(() => createDefaultFooterConfig());
  const [welcome, setWelcome] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchFooterConfig()
      .then((next) => {
        if (!cancelled) setFooterConfig(next);
      })
      .catch(() => {
        // Keep the bundled defaults when the API is unavailable (e.g. static preview).
      });
    return () => {
      cancelled = true;
    };
  }, []);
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
                  wordmark={footerConfig.wordmark}
                  name={footerConfig.name}
                  tagline={footerConfig.tagline}
                  dropLabel={footerConfig.dropLabel}
                  critters={footerConfig.critters}
                  gravity={footerConfig.gravity}
                  bounce={footerConfig.bounce}
                  wind={footerConfig.wind}
                  density={footerConfig.density}
                  sound={footerConfig.sound}
                  curve={footerConfig.curve}
                  idleHops={footerConfig.idleHops}
                  autoDrop
                />
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
          {!standalone && <Contact onBook={() => openBooking()} />}
        </main>
        {!standalone && (
          <FuzzyCritterFooter
            wordmark={footerConfig.wordmark}
            name={footerConfig.name}
            tagline={footerConfig.tagline}
            dropLabel={footerConfig.dropLabel}
            critters={footerConfig.critters}
            gravity={footerConfig.gravity}
            bounce={footerConfig.bounce}
            wind={footerConfig.wind}
            density={footerConfig.density}
            sound={footerConfig.sound}
            curve={footerConfig.curve}
            idleHops={footerConfig.idleHops}
          />
        )}
      </div>

      <div className="welcome-region" role="status">{ready && (location.pathname === "/" || standaloneAdmin) && welcome && <div className="welcome-toast">Welcome back, {welcome}!</div>}</div>
      <PhotoViewer
        index={activePhoto}
        onChange={setActivePhoto}
        onClose={() => setActivePhoto(null)}
      />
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
