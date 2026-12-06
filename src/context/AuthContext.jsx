import { useState, useEffect, useCallback } from "react";
import { Auth, LOGOUT_KEY, SESSION_KEY } from "../utils/auth";
import { AuthContext } from "./contexts";
import { useRouter } from "./hooks";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => Auth.getSession());
  const { navigate } = useRouter();

  const refreshSession = useCallback(() => {
    setSession(Auth.getSession());
  }, []);

  const signup = useCallback(async (payload) => {
    const res = Auth.signup(payload);
    if (res.ok) {
      setSession(Auth.getSession());
    }
    return res;
  }, []);

  const login = useCallback(async (payload) => {
    const res = Auth.login(payload);
    if (res.ok) {
      setSession(Auth.getSession());
    }
    return res;
  }, []);

  const loginAsGuest = useCallback(() => {
    const res = Auth.loginAsGuest();
    if (res.ok) {
      setSession(Auth.getSession());
    }
    return res;
  }, []);

  const logout = useCallback(
    (redirectTarget) => {
      Auth.clearSessionStorage();
      setSession(null);
      navigate(redirectTarget || "login.html", { replace: true });
    },
    [navigate]
  );

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === LOGOUT_KEY && event.newValue) {
        Auth.clearSessionStorage();
        setSession(null);
        navigate("login.html", { replace: true });
        return;
      }
      if (event.key === SESSION_KEY) {
        const nextSession = Auth.getSession();
        setSession(nextSession);
        if (event.newValue === null && !nextSession) {
          navigate("login.html", { replace: true });
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [navigate]);

  return (
    <AuthContext.Provider
      value={{
        session,
        isLoggedIn: Boolean(session),
        signup,
        login,
        loginAsGuest,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
