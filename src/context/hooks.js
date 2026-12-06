import { useContext } from "react";
import { RouterContext, AuthContext, StoreContext, UIContext } from "./contexts";
import { Store } from "../utils/store";

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error("useRouter must be used inside RouterProvider");
  return ctx;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used inside UIProvider");
  return ctx;
}

export function relativeDate(dateStr) {
  if (!dateStr) return "";
  const today = Store.todayStr();
  const yest = Store.addDays(today, -1);
  if (dateStr === today) return "Today";
  if (dateStr === yest) return "Yesterday";
  const d = Store.parseDate(dateStr);
  if (!d) return dateStr;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function dateSectionLabel(dateStr) {
  if (!dateStr) return "";
  const today = Store.todayStr();
  const yest = Store.addDays(today, -1);
  const d = Store.parseDate(dateStr);
  const short = d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : dateStr;
  if (dateStr === today) return `Today · ${short}`;
  if (dateStr === yest) return `Yesterday · ${short}`;
  return short;
}
