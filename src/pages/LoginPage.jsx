import { useState, useEffect, useRef, useCallback } from "react";
import { BgScene } from "../components/BgScene";
import { useAuth, useRouter } from "../context/hooks";
import { getImageById } from "../data/images";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const { isLoggedIn, login, signup, loginAsGuest } = useAuth();
  const { hash, navigate } = useRouter();

  const initialMode = hash.toLowerCase() === "#signup" ? "signup" : "login";
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [touched, setTouched] = useState(() => new Set());
  const [fieldErrors, setFieldErrors] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [duplicateAccount, setDuplicateAccount] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [formNotice, setFormNotice] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);

  const brandLogo = getImageById("brand-logo");

  const clearMessages = useCallback(() => {
    setFormMessage("");
    setFormNotice("");
  }, []);

  const switchMode = useCallback((nextMode) => {
    const isSignup = nextMode === "signup";
    setMode(isSignup ? "signup" : "login");
    setFieldErrors({ name: "", email: "", password: "", confirmPassword: "" });
    setDuplicateAccount(false);
    setTouched(new Set());
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    clearMessages();
    window.setTimeout(() => {
      if (isSignup && nameRef.current) nameRef.current.focus();
      else if (!isSignup && emailRef.current) emailRef.current.focus();
    }, 0);
  }, [clearMessages]);

  useEffect(() => {
    if (isLoggedIn) {
      navigate("index.html", { replace: true });
    }
  }, [isLoggedIn, navigate]);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash.toLowerCase() === "#signup") {
        switchMode("signup");
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [switchMode]);

  const validateFieldValue = (fieldName, val, activeMode = mode, pwdVal = password) => {
    if (fieldName === "name" && activeMode === "signup") {
      const clean = val.trim();
      return clean.length >= 2 && clean.length <= 50 ? "" : "Enter a name between 2 and 50 characters.";
    }
    if (fieldName === "email") {
      return EMAIL_PATTERN.test(val.trim()) ? "" : "Please enter a valid email address.";
    }
    if (fieldName === "password") {
      if (activeMode === "login") return val.length ? "" : "Please enter your password.";
      return val.length >= 8 && /[A-Za-z]/.test(val) && /[0-9]/.test(val)
        ? ""
        : "Use at least 8 characters, including a letter and a number.";
    }
    if (fieldName === "confirmPassword" && activeMode === "signup") {
      return val && val === pwdVal ? "" : "Passwords don't match.";
    }
    return "";
  };

  const handleFieldChange = (fieldName, nextVal) => {
    if (fieldName === "name") setName(nextVal);
    else if (fieldName === "email") {
      setEmail(nextVal);
      setDuplicateAccount(false);
    } else if (fieldName === "password") setPassword(nextVal);
    else if (fieldName === "confirmPassword") setConfirmPassword(nextVal);

    if (touched.has(fieldName)) {
      const msg = validateFieldValue(fieldName, nextVal, mode, fieldName === "password" ? nextVal : password);
      setFieldErrors((prev) => {
        const next = { ...prev, [fieldName]: msg };
        if (fieldName === "password" && touched.has("confirmPassword") && mode === "signup") {
          next.confirmPassword = validateFieldValue("confirmPassword", confirmPassword, mode, nextVal);
        }
        return next;
      });
    }
  };

  const handleFieldBlur = (fieldName, val) => {
    setTouched((prev) => new Set(prev).add(fieldName));
    if (fieldName === "name" && mode !== "signup") return;
    if (fieldName === "confirmPassword" && mode !== "signup") return;
    const msg = validateFieldValue(fieldName, val);
    setFieldErrors((prev) => ({ ...prev, [fieldName]: msg }));
  };

  const validateForm = () => {
    const order = mode === "signup" ? ["name", "email", "password", "confirmPassword"] : ["email", "password"];
    const values = { name, email, password, confirmPassword };
    const nextTouched = new Set(touched);
    const nextErrors = { ...fieldErrors };
    const invalid = [];

    order.forEach((fieldName) => {
      nextTouched.add(fieldName);
      const message = validateFieldValue(fieldName, values[fieldName]);
      nextErrors[fieldName] = message;
      if (message) invalid.push(fieldName);
    });

    setTouched(nextTouched);
    setFieldErrors(nextErrors);
    setDuplicateAccount(false);
    return invalid;
  };

  const triggerRipple = (e) => {
    const button = e.currentTarget;
    const bounds = button.getBoundingClientRect();
    button.style.setProperty("--ripple-x", `${e.clientX - bounds.left}px`);
    button.style.setProperty("--ripple-y", `${e.clientY - bounds.top}px`);
    button.classList.remove("rippling");
    void button.offsetWidth;
    button.classList.add("rippling");
  };

  const handleRippleAnimationEnd = (e) => {
    if (e.animationName === "ripple") e.currentTarget.classList.remove("rippling");
  };

  const handleGuestStart = (e) => {
    e.preventDefault();
    const result = loginAsGuest();
    if (!result.ok) {
      setFormMessage(result.message);
      return;
    }
    navigate("guest-loading.html", { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearMessages();
    const invalid = validateForm();
    const refMap = { name: nameRef, email: emailRef, password: passwordRef, confirmPassword: confirmPasswordRef };

    if (invalid.length) {
      const firstRef = refMap[invalid[0]];
      if (firstRef && firstRef.current) firstRef.current.focus();
      return;
    }

    const payload = {
      name: name.trim(),
      email: email.trim(),
      password,
    };

    setIsLoading(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      const result = mode === "signup" ? await signup(payload) : await login(payload);
      if (result.ok) {
        navigate(mode === "signup" ? "onboarding.html" : "index.html", { replace: true });
        return;
      }
      if (result.field === "email" && result.message === "An account with this email already exists.") {
        setDuplicateAccount(true);
        setFieldErrors((prev) => ({ ...prev, email: result.message }));
        if (emailRef.current) emailRef.current.focus();
      } else if (result.field && Object.prototype.hasOwnProperty.call(fieldErrors, result.field)) {
        setFieldErrors((prev) => ({ ...prev, [result.field]: result.message }));
        const targetRef = refMap[result.field];
        if (targetRef && targetRef.current) targetRef.current.focus();
      } else {
        setFormMessage(result.message || "Unable to sign in. Please try again.");
      }
    } catch {
      setFormMessage("Unable to complete sign in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const isSignup = mode === "signup";

  return (
    <>
      <BgScene />

      <main className="login-wrapper">
        <section className="login-card fade-in">
          <div className="brand slide-up">
            <img src={brandLogo.src} alt={brandLogo.alt} className="brand-logo" />
            <h1 className="brand-name">Student Expense Tracker</h1>
          </div>

          <div className="welcome-text slide-up delay-1">
            <h2 id="formHeading">{isSignup ? "Create your account" : "Welcome back"}</h2>
            <p id="formSubtext">
              {isSignup
                ? "Start tracking your spending in minutes."
                : "Log in to keep track of your spending, effortlessly."}
            </p>
          </div>

          <form
            className="login-form slide-up delay-2"
            id="loginForm"
            data-mode={mode}
            aria-busy={isLoading ? "true" : undefined}
            onSubmit={handleSubmit}
            noValidate
          >
            <div className={`input-group${fieldErrors.name ? " error" : ""}`} data-signup-only>
              <label htmlFor="fullName">Full name</label>
              <div className="input-field">
                <input
                  ref={nameRef}
                  type="text"
                  id="fullName"
                  name="name"
                  placeholder="Your full name"
                  autoComplete="name"
                  aria-invalid={fieldErrors.name ? "true" : "false"}
                  aria-describedby="nameError"
                  value={name}
                  disabled={isLoading}
                  onChange={(e) => handleFieldChange("name", e.target.value)}
                  onBlur={(e) => handleFieldBlur("name", e.target.value)}
                />
              </div>
              <span className="input-error" id="nameError">{fieldErrors.name}</span>
            </div>

            <div className={`input-group${fieldErrors.email ? " error" : ""}`}>
              <label htmlFor="email">Email</label>
              <div className="input-field">
                <svg className="input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16v16H4z" stroke="none" />
                  <path d="M22 6l-10 7L2 6" />
                  <path d="M2 6h20v12H2z" />
                </svg>
                <input
                  ref={emailRef}
                  type="email"
                  id="email"
                  name="email"
                  placeholder="you@university.edu"
                  autoComplete="email"
                  aria-invalid={fieldErrors.email ? "true" : "false"}
                  aria-describedby="emailError"
                  value={email}
                  disabled={isLoading}
                  onChange={(e) => handleFieldChange("email", e.target.value)}
                  onBlur={(e) => handleFieldBlur("email", e.target.value)}
                />
              </div>
              <span className="input-error" id="emailError">
                {duplicateAccount ? (
                  <>
                    An account with this email already exists.{" "}
                    <a
                      href="#login"
                      data-login-instead
                      onClick={(e) => {
                        e.preventDefault();
                        switchMode("login");
                      }}
                    >
                      Log in instead
                    </a>
                  </>
                ) : (
                  fieldErrors.email || "Please enter a valid email address."
                )}
              </span>
            </div>

            <div className={`input-group${fieldErrors.password ? " error" : ""}`}>
              <label htmlFor="password">Password</label>
              <div className="input-field">
                <svg className="input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V7a4 4 0 118 0v4" />
                </svg>
                <input
                  ref={passwordRef}
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  placeholder="••••••••"
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  aria-invalid={fieldErrors.password ? "true" : "false"}
                  aria-describedby="passwordError"
                  value={password}
                  disabled={isLoading}
                  onChange={(e) => handleFieldChange("password", e.target.value)}
                  onBlur={(e) => handleFieldBlur("password", e.target.value)}
                />
                <button
                  type="button"
                  className="toggle-password"
                  id="togglePassword"
                  aria-label={`${showPassword ? "Hide" : "Show"} password`}
                  aria-pressed={String(showPassword)}
                  disabled={isLoading}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
              <span className="input-error" id="passwordError">
                {fieldErrors.password ||
                  (isSignup
                    ? "Use at least 8 characters, including a letter and a number."
                    : "Please enter your password.")}
              </span>
            </div>

            <div className={`input-group${fieldErrors.confirmPassword ? " error" : ""}`} data-signup-only>
              <label htmlFor="confirmPassword">Confirm password</label>
              <div className="input-field">
                <input
                  ref={confirmPasswordRef}
                  type={showConfirmPassword ? "text" : "password"}
                  id="confirmPassword"
                  name="confirmPassword"
                  placeholder="Confirm your password"
                  autoComplete="new-password"
                  aria-invalid={fieldErrors.confirmPassword ? "true" : "false"}
                  aria-describedby="confirmPasswordError"
                  value={confirmPassword}
                  disabled={isLoading}
                  onChange={(e) => handleFieldChange("confirmPassword", e.target.value)}
                  onBlur={(e) => handleFieldBlur("confirmPassword", e.target.value)}
                />
                <button
                  type="button"
                  className="toggle-password"
                  id="toggleConfirmPassword"
                  aria-label={`${showConfirmPassword ? "Hide" : "Show"} confirm password`}
                  aria-pressed={String(showConfirmPassword)}
                  disabled={isLoading}
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
              <span className="input-error" id="confirmPasswordError">{fieldErrors.confirmPassword}</span>
            </div>

            <div className="form-row" data-login-only>
              <a
                href="#"
                className="forgot-link"
                onClick={(e) => {
                  e.preventDefault();
                  setFormNotice("Password reset isn't available in this offline version. Create a new account or contact support.");
                }}
              >
                Forgot password?
              </a>
            </div>

            <div className="form-message" id="formMessage" role="alert" aria-live="assertive" hidden={!formMessage}>
              {formMessage}
            </div>
            <div className="form-notice" id="formNotice" role="status" aria-live="polite" hidden={!formNotice}>
              {formNotice}
            </div>

            <button
              type="submit"
              className={`btn btn-primary${isLoading ? " is-loading" : ""}`}
              id="loginBtn"
              disabled={isLoading}
              onPointerDown={triggerRipple}
              onAnimationEnd={handleRippleAnimationEnd}
            >
              <span className="btn-label" id="btnLabel">{isSignup ? "Create Account" : "Log In"}</span>
              <span className="btn-spinner" aria-hidden="true"></span>
            </button>

            <div className="divider"><span>or</span></div>

            <a
              href="guest-loading.html"
              className="btn btn-ghost"
              id="guestBtn"
              onPointerDown={triggerRipple}
              onAnimationEnd={handleRippleAnimationEnd}
              onClick={handleGuestStart}
            >
              <span className="btn-label">Continue as Guest</span>
              <span className="btn-spinner" aria-hidden="true"></span>
            </a>
          </form>

          <p className="register-text slide-up delay-3">
            <span id="registerPrompt">{isSignup ? "Already have an account? " : "Don't have an account? "}</span>
            <a
              href={isSignup ? "#login" : "#signup"}
              className="register-link"
              id="registerLink"
              onClick={(e) => {
                e.preventDefault();
                switchMode(isSignup ? "login" : "signup");
              }}
            >
              {isSignup ? "Log in" : "Register"}
            </a>
          </p>
        </section>
      </main>
    </>
  );
}
