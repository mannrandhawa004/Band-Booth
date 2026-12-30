import {
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CircleX,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  KeyRound,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Reveal, SectionLabel } from "../components/shared";
import { asset } from "../utils/asset";
import {
  AuthError,
  createSignupPassword,
  resetAccountPassword,
  sendResetOtp,
  sendSignupOtp,
  signInAuth,
  verifyResetOtp,
  verifySignupOtp,
  type AuthMode,
} from "../utils/auth";

type Field = "email" | "otp" | "password" | "confirmPassword";
type Step = "email" | "otp" | "password";
type FormValues = Record<Field, string>;
type Notice = { message: string; error?: boolean };

const EMPTY_VALUES: FormValues = { email: "", otp: "", password: "", confirmPassword: "" };
const MODES: Array<"signin" | "signup"> = ["signin", "signup"];
const MODE_LABELS = { signin: "Sign in", signup: "Create account" };
const SIGNUP_COPY = {
  email: { heading: "Join the booth.", submit: "Send verification code", pending: "Sending code" },
  otp: { heading: "Verify your email.", submit: "Verify code", pending: "Verifying code" },
  password: { heading: "Create your password.", submit: "Create account", pending: "Creating account" },
};
const RESET_COPY = {
  email: { heading: "Reset your password.", submit: "Send reset code", pending: "Sending code" },
  otp: { heading: "Verify reset code.", submit: "Verify code", pending: "Verifying code" },
  password: { heading: "Choose a new password.", submit: "Reset password", pending: "Resetting password" },
};
const FIELD_DETAILS = {
  email: { label: "Email address", type: "email", inputMode: "email", maxLength: 254, autoComplete: "email", placeholder: "you@band.com", icon: Mail },
  otp: { label: "Verification code", type: "text", inputMode: "numeric", maxLength: 6, autoComplete: "one-time-code", placeholder: "6-digit code", icon: KeyRound },
  password: { label: "Password", type: "password", maxLength: 256, autoComplete: "current-password", placeholder: "Your password", icon: LockKeyhole },
  confirmPassword: { label: "Confirm password", type: "password", maxLength: 256, autoComplete: "new-password", placeholder: "Repeat your password", icon: LockKeyhole },
} as const;

function validate(mode: AuthMode, step: Step, values: FormValues) {
  const errors: Partial<Record<Field, string>> = {};
  const isMultiStep = mode === "signup" || mode === "reset";
  if ((!isMultiStep || step === "email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (!isMultiStep && !values.password) errors.password = "Enter your password.";
  if (isMultiStep && step === "otp" && !/^\d{6}$/.test(values.otp)) {
    errors.otp = "Enter the 6-digit code.";
  }
  if (isMultiStep && step === "password") {
    if (values.password.length < 6) errors.password = "Use at least 6 characters.";
    if (!values.confirmPassword) errors.confirmPassword = "Confirm your password.";
    else if (values.confirmPassword !== values.password) errors.confirmPassword = "Passwords do not match.";
  }
  return errors;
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
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = typeof location.state?.returnTo === "string" && /^\/(book(?:\?|$)|account\/bookings(?:\?|$))/.test(location.state.returnTo) ? location.state.returnTo : null;
  const [mode, setMode] = useState<AuthMode>("signin");
  const [step, setStep] = useState<Step>("email");
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [visiblePassword, setVisiblePassword] = useState<Field | null>(null);
  const [pending, setPending] = useState<"submit" | "resend" | null>(null);
  const [notice, setNotice] = useState<Notice | null>(() => location.state?.loginRequired ? { message: "Please sign in to continue your booking." } : null);

  const isSignup = mode === "signup";
  const isReset = mode === "reset";
  const isMultiStep = isSignup || isReset;
  const copy = isReset ? RESET_COPY[step] : isSignup ? SIGNUP_COPY[step] : {
    heading: "Welcome back.",
    submit: "Sign in",
    pending: "Signing in",
  };
  const fields: Field[] = !isMultiStep ? ["email", "password"]
    : step === "password" ? ["password", "confirmPassword"] : [step];

  function focusField(field: Field) {
    requestAnimationFrame(() => document.getElementById("auth-" + field)?.focus());
  }

  function resetForm() {
    setStep("email");
    setValues((previous) => ({ ...EMPTY_VALUES, email: previous.email }));
    setErrors({});
    setNotice(null);
    setVisiblePassword(null);
  }

  function switchMode(next: AuthMode) {
    if (pending || next === mode) return;
    setMode(next);
    resetForm();
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const activeTab = mode === "signup" ? "signup" : "signin";
    const index = MODES.indexOf(activeTab);
    if (index < 0) return;
    const destinations: Record<string, "signin" | "signup"> = {
      ArrowLeft: MODES[(index + MODES.length - 1) % MODES.length],
      ArrowRight: MODES[(index + 1) % MODES.length],
      Home: MODES[0],
      End: MODES[MODES.length - 1],
    };
    if (!Object.prototype.hasOwnProperty.call(destinations, event.key)) return;
    event.preventDefault();
    if (pending) return;
    switchMode(destinations[event.key]);
    document.getElementById("auth-tab-" + destinations[event.key])?.focus();
  }

  function update(field: Field, value: string) {
    setValues((previous) => ({ ...previous, [field]: field === "otp" ? value.replace(/\D/g, "") : value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    if (notice?.error) setNotice(null);
  }

  function showError(error: unknown, fallback = "Something went wrong. Please try again.") {
    setNotice({ message: error instanceof AuthError ? error.message : fallback, error: true });
  }

  async function sendCode() {
    const { message } = isReset
      ? await sendResetOtp(values.email)
      : await sendSignupOtp(values.email);
    setValues((previous) => ({ ...previous, otp: "" }));
    setErrors({});
    setStep("otp");
    setNotice({ message });
    focusField("otp");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const nextErrors = validate(mode, step, values);
    setErrors(nextErrors);
    const firstError = fields.find((field) => nextErrors[field]);
    if (firstError) {
      focusField(firstError);
      return;
    }

    setPending("submit");
    setNotice(null);
    try {
      if (mode === "signin") {
        const signedIn = await signInAuth(values.email, values.password);
        resetForm();
        navigate(signedIn.role === "admin" ? "/admin" : returnTo || "/", { replace: true, state: { welcomeName: signedIn.name } });
      } else if (step === "email") {
        await sendCode();
      } else if (step === "otp") {
        if (isReset) await verifyResetOtp(values.email, values.otp);
        else await verifySignupOtp(values.email, values.otp);
        setStep("password");
        focusField("password");
      } else {
        if (isReset) {
          await resetAccountPassword(values.email, values.password, values.confirmPassword);
          setMode("signin");
          resetForm();
          setNotice({ message: "Your password has been reset. Sign in with your new password." });
          focusField("password");
        } else {
          await createSignupPassword(values.email, values.password, values.confirmPassword);
          setMode("signin");
          resetForm();
          setNotice({ message: "Your account is ready. Sign in with your new password." });
          focusField("password");
        }
      }
    } catch (error) {
      showError(error);
    } finally {
      setPending(null);
    }
  }

  async function resendCode() {
    if (pending) return;
    setPending("resend");
    setNotice(null);
    try {
      await sendCode();
    } catch (error) {
      showError(error);
    } finally {
      setPending(null);
    }
  }

  const message = notice && (
    <div className={"auth-notice " + (notice.error ? "auth-notice-error" : "auth-notice-success")} role={notice.error ? "alert" : "status"}>
      {notice.error && <CircleX size={17} aria-hidden="true" />}
      <span>{notice.message}</span>
    </div>
  );

  return (
    <AuthLayout>
      <div className="auth-card">
        {isReset ? (
          <button
            type="button"
            className="auth-back-link"
            disabled={!!pending}
            onClick={() => switchMode("signin")}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Back to sign in
          </button>
        ) : (
          <div className="auth-tabs" role="tablist" aria-label="Account access">
            {MODES.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                id={"auth-tab-" + tab}
                aria-selected={mode === tab}
                aria-controls="auth-panel"
                tabIndex={mode === tab ? 0 : -1}
                aria-disabled={!!pending || undefined}
                onClick={() => switchMode(tab)}
                onKeyDown={onTabKeyDown}
              >
                {MODE_LABELS[tab]}
              </button>
            ))}
          </div>
        )}

        <div id="auth-panel" role="tabpanel" aria-labelledby={"auth-tab-" + (mode === "signup" ? "signup" : "signin")} className="auth-panel-body">
          <h2>{copy.heading}</h2>
          <p className="auth-lead">
            {mode === "signin" && "Sign in with the email you use for The Band Booth."}
            {isSignup && step === "email" && "We'll email you a verification code to get started."}
            {isReset && step === "email" && "Enter your registered email and we'll send you a reset code."}
            {isMultiStep && step === "otp" && <>Enter the 6-digit code sent to <strong>{values.email.trim()}</strong>.</>}
            {isSignup && step === "password" && "Choose a password with at least 6 characters."}
            {isReset && step === "password" && "Choose a new password with at least 6 characters."}
          </p>
          {message}

          <form className="auth-form" onSubmit={handleSubmit} aria-busy={!!pending} noValidate>
            {fields.map((field) => {
              const detail = FIELD_DETAILS[field];
              const isPassword = detail.type === "password";
              const isVisible = visiblePassword === field;
              const Icon = detail.icon;
              const id = "auth-" + field;
              return (
                <div className={"auth-field" + (errors[field] ? " has-error" : "")} key={field}>
                  <label htmlFor={id}>{detail.label}</label>
                  <div className={"auth-input" + (isPassword ? " auth-input-password" : "")}>
                    <Icon size={17} aria-hidden="true" />
                    <input
                      id={id}
                      name={field}
                      type={isVisible ? "text" : detail.type}
                      inputMode={"inputMode" in detail ? detail.inputMode : undefined}
                      value={values[field]}
                      onChange={(event) => update(field, event.target.value)}
                      autoComplete={isMultiStep && isPassword ? "new-password" : detail.autoComplete}
                      maxLength={detail.maxLength}
                      placeholder={detail.placeholder}
                      required
                      disabled={!!pending}
                      aria-invalid={!!errors[field] || undefined}
                      aria-describedby={errors[field] ? id + "-error" : undefined}
                    />
                    {isPassword && (
                      <button
                        type="button"
                        className="auth-password-toggle"
                        aria-label={(isVisible ? "Hide " : "Show ") + detail.label.toLowerCase()}
                        aria-pressed={isVisible}
                        disabled={!!pending}
                        onClick={() => setVisiblePassword(isVisible ? null : field)}
                      >
                        {isVisible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      </button>
                    )}
                  </div>
                  {errors[field] && <p id={id + "-error"} className="auth-field-error">{errors[field]}</p>}
                </div>
              );
            })}

            <button type="submit" className="button button-coral auth-submit" disabled={!!pending}>
              <span>{pending === "submit" ? copy.pending + "?" : copy.submit}</span>
              {pending === "submit" ? <LoaderCircle className="auth-spinner" size={18} aria-hidden="true" /> : <ArrowUpRight size={18} aria-hidden="true" />}
            </button>
          </form>

          {mode === "signin" && (
            <p className="auth-switch auth-forgot-row">
              <button type="button" disabled={!!pending} onClick={() => switchMode("reset")}>
                Forgot your password?
              </button>
            </p>
          )}

          {isMultiStep && step !== "email" && (
            <p className="auth-switch">
              {step === "otp" && (
                <>
                  <button type="button" disabled={!!pending} onClick={resendCode}>
                    {pending === "resend" ? "Sending code?" : "Resend code"}
                  </button>{" ? "}
                </>
              )}
              <button type="button" disabled={!!pending} onClick={() => { resetForm(); focusField("email"); }}>Change email</button>
            </p>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}
