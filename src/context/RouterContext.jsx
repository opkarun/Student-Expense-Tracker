import { useState, useEffect, useCallback } from "react";
import { RouterContext } from "./contexts";

function pathToPage(pathname) {
  const clean = (pathname || "/").toLowerCase().replace(/\/+$/, "") || "/";
  if (clean === "/" || clean === "/index.html") return "dashboard";
  if (clean === "/login" || clean === "/login.html") return "login";
  if (clean === "/guest-loading" || clean === "/guest-loading.html") return "guest-loading";
  if (clean === "/onboarding" || clean === "/onboarding.html") return "onboarding";
  if (clean === "/expenses" || clean === "/expenses.html") return "expenses";
  if (clean === "/analytics" || clean === "/analytics.html") return "analytics";
  if (clean === "/goals" || clean === "/goals.html") return "goals";
  return "dashboard";
}

function normalizeTargetUrl(target) {
  const raw = String(target || "index.html");
  const hashIdx = raw.indexOf("#");
  const hash = hashIdx !== -1 ? raw.slice(hashIdx) : "";
  const beforeHash = hashIdx !== -1 ? raw.slice(0, hashIdx) : raw;

  const qIdx = beforeHash.indexOf("?");
  const search = qIdx !== -1 ? beforeHash.slice(qIdx) : "";
  const file = (qIdx !== -1 ? beforeHash.slice(0, qIdx) : beforeHash).replace(/^\//, "").toLowerCase();

  let pathname;
  if (file === "" || file === "index.html") pathname = "/";
  else if (file === "login" || file === "login.html") pathname = "/login";
  else if (file === "guest-loading" || file === "guest-loading.html") pathname = "/guest-loading";
  else if (file === "onboarding" || file === "onboarding.html") pathname = "/onboarding";
  else if (file === "expenses" || file === "expenses.html") pathname = "/expenses";
  else if (file === "analytics" || file === "analytics.html") pathname = "/analytics";
  else if (file === "goals" || file === "goals.html") pathname = "/goals";
  else pathname = "/" + file;

  return `${pathname}${search}${hash}`;
}

function readCurrentLocation() {
  return {
    page: pathToPage(window.location.pathname),
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
  };
}

export function RouterProvider({ children }) {
  const [route, setRoute] = useState(readCurrentLocation);

  const navigate = useCallback((target, options = {}) => {
    const url = normalizeTargetUrl(target);
    if (options.replace) {
      window.history.replaceState(null, "", url);
    } else {
      window.history.pushState(null, "", url);
    }
    setRoute(readCurrentLocation());
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const sync = () => setRoute(readCurrentLocation());
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  return (
    <RouterContext.Provider value={{ ...route, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}
