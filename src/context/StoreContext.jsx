import { useState, useEffect, useCallback } from "react";
import { Store, EVENT_CHANGE } from "../utils/store";
import { StoreContext } from "./contexts";
import { useAuth } from "./hooks";

export function StoreProvider({ children }) {
  const { session } = useAuth();
  const [version, setVersion] = useState(0);

  const bump = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    const onDataChanged = () => bump();
    const onStorage = (e) => {
      if (!session) return;
      const prefix = `spendsmart.data.${session.userId || "guest"}.`;
      if (e.key && e.key.startsWith(prefix)) {
        bump();
      }
    };

    window.addEventListener(EVENT_CHANGE, onDataChanged);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT_CHANGE, onDataChanged);
      window.removeEventListener("storage", onStorage);
    };
  }, [session, bump]);

  const profile = Store.getProfile();
  const goals = Store.getGoals();
  const transactions = Store.list();

  return (
    <StoreContext.Provider
      value={{
        version,
        profile,
        goals,
        transactions,
        Store,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}
