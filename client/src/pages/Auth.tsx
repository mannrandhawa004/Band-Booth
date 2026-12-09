import {
  useEffect,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  CircleX,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  UserRound,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Reveal, SectionLabel } from "../components/shared";
import { asset } from "../utils/asset";
import {
  AuthError,
  signOutAuth,
  submitAuth,
  useAuthSession,
  type AuthMode,
} from "../utils/auth";

type Field = "name" | "email" | "password";

type FormValues = {
  name: string;
  email: string;
  password: string;
};

const GOOGLE_MESSAGES: Partial<Record<string, string>> = {
  unavailable: "Google sign-in is currently unavailable. You can continue with email.",
  cancelled: "Google sign-in was cancelled. You can try again.",
  existing: "This email already has an account. Sign in with your existing method.",
  failed: "Google sign-in couldn't be completed. Please try again.",
};

const EMPTY_VALUES: FormValues = { name: "", email: "", password: "" };

const MODE_COPY: Record<
  AuthMode,
  {
    tab: string;
    heading: string;
    description: string;
    submit: string;
    pending: string;
  }
> = {
  signin: {
    tab: "Sign in",
    heading: "Welcome back.",
    description: "Sign in with the email you use for The Band Booth.",
    submit: "Sign in",
    pending: "Signing in",
  },
  signup: {
    tab: "Create account",
    heading: "Join the booth.",
    description: "Enter your name, email and a password to create an account.",
    submit: "Create account",
    pending: "Creating account",
  },
};

function validate(mode: AuthMode, values: FormValues) {
  const errors: Partial<Record<Field, string>> = {};
  if (mode === "signup" && values.name.trim().length < 2) {
    errors.name = "Please enter your name.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (!values.password) {
    errors.password = "Enter your password.";
  } else if (mode === "signup" && values.password.length < 8) {
    errors.password = "Use at least 8 characters.";
  }
  return errors;
}

function initialsFor(name: string, email: string) {
  const source = name.trim() || email.split("@")[0] || "You";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters =
    parts.length > 1
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`
      : source.slice(0, 2);
  return letters.toUpperCase();
}

function AuthAside() {
  return (
    <>
      <SectionLabel>ACCOUNT / THE BAND BOOTH</SectionLabel>
      <h1 id="auth-heading" className="display-heading">
        Come back{" "}
        <br />
        to the room.
      </h1>
      <p className="auth-aside-lead">
        Sign in or create a Band Booth account.
      </p>
      <div className="auth-aside-photo">
        <img
          src={asset("/images/amp-warm.jpg")}
          alt="Warm light falling on an amplifier and microphone, ready for a session"
          loading="lazy"
        />
        <div className="auth-aside-quote">
          <span>36 HUTTON STREET / DANDENONG</span>
          <strong>
            Less setting up.
            <br />
            More turning up.
          </strong>
        </div>
      </div>
    </>
  );
}

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <section className="auth-section section-space standalone-account" aria-labelledby="auth-heading">
      <div className="page-width auth-layout">
        <Reveal className="auth-aside">
          <Link className="text-link auth-home-link" to="/">Back to home</Link>
          <AuthAside />
        </Reveal>
        <Reveal delay={0.1} className="auth-panel">
          {children}
        </Reveal>
      </div>
    </section>
  );
}

export default function AuthPage() {
  const session = useAuthSession();
  const navigate = useNavigate();
  const welcomeName = session?.user.name || session?.user.email.split('@')[0];
  const [mode, setMode] = useState<AuthMode>("signin");
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const googleStatus = searchParams.get("google");
  const [notice, setNotice] = useState<string | null>(() =>
    googleStatus && Object.prototype.hasOwnProperty.call(GOOGLE_MESSAGES, googleStatus)
      ? GOOGLE_MESSAGES[googleStatus] ?? null
      : null,
  );

  useEffect(() => {
    if (googleStatus === "success") {
      if (welcomeName) navigate(session?.user.role === "admin" ? "/admin" : "/", { replace: true, state: { welcomeName } });
      return;
    }
    if (!searchParams.has("google")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("google");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, googleStatus, welcomeName, navigate, session?.user.role]);

  const copy = MODE_COPY[mode];

  function switchMode(next: AuthMode) {
    if (pending || next === mode) return;
    setMode(next);
    setErrors({});
    setNotice(null);
    setShowPassword(false);
    setValues((previous) => ({
      name: previous.name,
      email: previous.email,
      password: "",
    }));
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    if (pending) return;
    const next =
      event.key === "Home"
        ? "signin"
        : event.key === "End"
          ? "signup"
          : mode === "signin"
            ? "signup"
            : "signin";
    switchMode(next);
    requestAnimationFrame(() => {
      document.getElementById(`auth-tab-${next}`)?.focus();
    });
  }

  function update(field: Field, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const nextErrors = validate(mode, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice(null);
      const first = (["name", "email", "password"] as Field[]).find(
        (field) => nextErrors[field],
      );
      if (first) document.getElementById(`auth-${first}`)?.focus();
      return;
    }

    setPending(true);
    setNotice(null);
    try {
      const user = await submitAuth(mode, values);
      navigate(user.role === "admin" ? "/admin" : "/", { replace: true, state: { welcomeName: user.name || user.email.split('@')[0] } });
      setValues(EMPTY_VALUES);
      setShowPassword(false);
    } catch (error) {
      setNotice(error instanceof AuthError ? error.message : "Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setPending(true);
    setNotice(null);
    try {
      await signOutAuth();
      setMode("signin");
    } catch (error) {
      setNotice(error instanceof AuthError ? error.message : "Couldn't sign out. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout>
      {session && (
        <section className="auth-account-summary" aria-label="Signed-in account">
          <span className="auth-avatar" aria-hidden="true">{initialsFor(session.user.name, session.user.email)}</span>
          <div><strong>{session.user.name}</strong><p>{session.user.email}</p>{session.user.role === "admin" && <Link className="text-link" to="/admin">Admin dashboard</Link>}</div>
          <button type="button" className="auth-signout" disabled={pending} onClick={signOut}><LogOut size={16} aria-hidden="true" /> Sign out</button>
        </section>
      )}
      <div className="auth-card">
        <div className="auth-tabs" role="tablist" aria-label="Account access">
          {(["signin", "signup"] as AuthMode[]).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`auth-tab-${tab}`}
              aria-selected={mode === tab}
              aria-controls="auth-panel"
              tabIndex={mode === tab ? 0 : -1}
              aria-disabled={pending || undefined}
              onClick={() => switchMode(tab)}
              onKeyDown={onTabKeyDown}
            >
              {MODE_COPY[tab].tab}
            </button>
          ))}
        </div>

        <div
          id="auth-panel"
          role="tabpanel"
          aria-labelledby={`auth-tab-${mode}`}
          className="auth-panel-body"
        >
          <h2>{copy.heading}</h2>
          <p className="auth-lead">{copy.description}</p>

          {notice && (
            <div className="auth-notice auth-notice-error" role="alert">
              <CircleX size={17} aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="button"
            className="auth-google"
            disabled={pending}
            onClick={() => window.location.assign("/api/auth/google")}
          >
            <img src={asset("/images/google-g.png")} width="18" height="18" alt="" />
            Continue with Google
          </button>
          <p className="auth-provider-divider">or continue with email</p>

          <form
            className="auth-form"
            onSubmit={handleSubmit}
            aria-busy={pending}
            noValidate
          >
            {mode === "signup" && (
              <div className={`auth-field${errors.name ? " has-error" : ""}`}>
                <label htmlFor="auth-name">Name</label>
                <div className="auth-input">
                  <UserRound size={17} aria-hidden="true" />
                  <input
                    id="auth-name"
                    name="name"
                    type="text"
                    value={values.name}
                    onChange={(event) => update("name", event.target.value)}
                    autoComplete="name"
                    maxLength={100}
                    required
                    placeholder="Maurice"
                    disabled={pending}
                    aria-invalid={errors.name ? true : undefined}
                    aria-describedby={
                      errors.name ? "auth-name-error" : undefined
                    }
                  />
                </div>
                {errors.name && (
                  <p id="auth-name-error" className="auth-field-error">
                    {errors.name}
                  </p>
                )}
              </div>
            )}

            <div className={`auth-field${errors.email ? " has-error" : ""}`}>
              <label htmlFor="auth-email">Email address</label>
              <div className="auth-input">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  value={values.email}
                  onChange={(event) => update("email", event.target.value)}
                  autoComplete="email"
                  maxLength={254}
                  required
                  placeholder="you@band.com"
                  disabled={pending}
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={
                    errors.email ? "auth-email-error" : undefined
                  }
                />
              </div>
              {errors.email && (
                <p id="auth-email-error" className="auth-field-error">
                  {errors.email}
                </p>
              )}
            </div>

            <div className={`auth-field${errors.password ? " has-error" : ""}`}>
              <label htmlFor="auth-password">Password</label>
              <div className="auth-input auth-input-password">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="auth-password"
                  name="password"
                  maxLength={256}
                  required
                  type={showPassword ? "text" : "password"}
                  value={values.password}
                  onChange={(event) => update("password", event.target.value)}
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                  placeholder={
                    mode === "signup"
                      ? "At least 8 characters"
                      : "Your password"
                  }
                  disabled={pending}
                  aria-invalid={errors.password ? true : undefined}
                  aria-describedby={
                    errors.password
                      ? "auth-password-error"
                      : mode === "signup"
                        ? "auth-password-hint"
                        : undefined
                  }
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  disabled={pending}
                >
                  {showPassword ? (
                    <EyeOff size={16} aria-hidden="true" />
                  ) : (
                    <Eye size={16} aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password ? (
                <p id="auth-password-error" className="auth-field-error">
                  {errors.password}
                </p>
              ) : mode === "signup" ? (
                <p id="auth-password-hint" className="auth-hint">
                  At least 8 characters.
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="button button-coral auth-submit"
              disabled={pending}
            >
              <span>
                {pending ? `${copy.pending}\u2026` : copy.submit}
              </span>
              {pending ? (
                <LoaderCircle
                  className="auth-spinner"
                  size={18}
                  aria-hidden="true"
                />
              ) : (
                <ArrowUpRight size={18} aria-hidden="true" />
              )}
            </button>
          </form>

          <p className="auth-switch">
            {mode === "signin" ? (
              <>
                New to the booth?{" "}
                <button type="button" onClick={() => switchMode("signup")}>
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button type="button" onClick={() => switchMode("signin")}>
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
