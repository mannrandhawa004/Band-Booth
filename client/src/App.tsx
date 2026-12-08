import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
import {
  BrowserRouter,
  MemoryRouter,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import Nav from "./components/Nav";
import { Contact, Footer } from "./components/Closing";
import BookingDialog from "./components/BookingDialog";
import LoadingScreen from "./components/LoadingScreen";
import PhotoViewer from "./components/PhotoViewer";
import Home from "./pages/Home";
import RoomsPage from "./pages/Rooms";
import ToursPage from "./pages/Tours";
import StudioPage from "./pages/Studio";
import PricingPage from "./pages/Pricing";
import ServicesPage from "./pages/Services";
import BandsForHirePage from "./pages/BandsForHire";
import BandProfilePage from "./pages/BandProfile";
import { BAND_PROFILES } from "./bands";
import AboutPage from "./pages/About";
import ContactPage from "./pages/Contact";
import NotFound from "./pages/NotFound";

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      requestAnimationFrame(() => {
        const target = document.getElementById(id);
        if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
      });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
}

function AppShell() {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<string | undefined>();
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

  const openBooking = useCallback((roomId?: string) => {
    setSelectedRoom(roomId);
    setBookingOpen(true);
  }, []);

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
        <Nav onBook={() => openBooking()} />
        <main
          id="main"
          className={location.pathname === "/" ? undefined : "inner-page"}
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
                <RoomsPage onBook={openBooking} onPhoto={setActivePhoto} />
              }
            />
            <Route
              path="/general-6"
              element={<ToursPage onBook={openBooking} />}
            />
            <Route
              path="/studio"
              element={<StudioPage onPhoto={setActivePhoto} />}
            />
            <Route
              path="/pricing"
              element={<PricingPage onBook={openBooking} />}
            />
            <Route path="/services-4" element={<ServicesPage />} />
            <Route path="/services-4-1" element={<BandsForHirePage />} />
            {BAND_PROFILES.map((band) => (
              <Route key={band.path} path={band.path} element={<BandProfilePage band={band} />} />
            ))}
            <Route path="/about-3" element={<AboutPage />} />
            <Route path="/contact-3" element={<ContactPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <Contact onBook={() => openBooking()} />
        </main>
        <Footer />
      </div>
      <BookingDialog
        open={bookingOpen}
        initialRoom={selectedRoom}
        onClose={() => setBookingOpen(false)}
      />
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
