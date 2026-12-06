import { useState, useEffect } from "react";
import { BgScene } from "../components/BgScene";
import { useAuth, useRouter } from "../context/hooks";

export function GuestLoadingPage() {
  const { loginAsGuest } = useAuth();
  const { navigate } = useRouter();
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let redirectTimer = null;
    const initTimer = window.setTimeout(() => {
      const guestResult = loginAsGuest();
      if (!guestResult.ok) {
        setErrorMsg(guestResult.message);
        return;
      }
      redirectTimer = window.setTimeout(() => {
        navigate("index.html", { replace: true });
      }, 2000);
    }, 0);
    return () => {
      window.clearTimeout(initTimer);
      if (redirectTimer) window.clearTimeout(redirectTimer);
    };
  }, [loginAsGuest, navigate]);

  return (
    <>
      <BgScene />
      <main className="login-wrapper">
        <section className="login-card fade-in loading-card">
          <div className="loading-spinner" aria-hidden="true"></div>
          <p className="loading-text" id="guestStatus" role={errorMsg ? "alert" : "status"}>
            {errorMsg || "Setting up your guest session…"}
          </p>
          <a
            className="btn btn-ghost"
            id="guestReturn"
            href="login.html"
            hidden={!errorMsg}
            onClick={(e) => {
              e.preventDefault();
              navigate("login.html", { replace: true });
            }}
          >
            Back to sign in
          </a>
        </section>
      </main>
    </>
  );
}
