import { useLayoutEffect, useEffect } from "react";
import { RouterProvider } from "./context/RouterContext";
import { AuthProvider } from "./context/AuthContext";
import { StoreProvider } from "./context/StoreContext";
import { UIProvider } from "./context/UIContext";
import { useRouter, useAuth, useStore } from "./context/hooks";

import { LoginPage } from "./pages/LoginPage";
import { GuestLoadingPage } from "./pages/GuestLoadingPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ExpensesPage } from "./pages/ExpensesPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { GoalsPage } from "./pages/GoalsPage";

import loginCss from "./css/login.css?raw";
import onboardingCss from "./css/onboarding.css?raw";
import styleCss from "./css/style.css?raw";
import pagesCss from "./css/pages.css?raw";

const GOALS_HERO_INLINE_CSS = `
/* ── Goals-specific micro tweaks ─────────────────────── */
.goals-hero {
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-xl);
  padding: 24px 20px;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.goals-hero::after {
  content: '';
  position: absolute;
  top: -80px; right: -80px;
  width: 220px; height: 220px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(16,185,129,0.15), transparent 70%);
  pointer-events: none;
}
.goals-hero-emoji { font-size: 36px; margin-bottom: 4px; }
.goals-hero-title {
  font-family: 'Outfit', sans-serif;
  font-size: 22px;
  font-weight: 800;
  color: var(--text-primary);
}
.goals-hero-sub { font-size: 13px; color: var(--text-secondary); }
.goals-hero-overall {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 10px;
}
.goals-hero-overall-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.goals-hero-overall-label { font-size: 12px; color: var(--text-muted); }
.goals-hero-overall-val {
  font-family: 'Outfit', sans-serif;
  font-size: 16px;
  font-weight: 800;
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.goals-hero-track {
  height: 6px;
  background: rgba(255,255,255,0.07);
  border-radius: 10px;
  overflow: hidden;
}
.goals-hero-fill {
  height: 100%;
  border-radius: 10px;
  background: var(--gradient-primary);
}
`;

const PAGE_META = {
  login: {
    title: "Login · Student Expense Tracker",
    css: loginCss,
  },
  "guest-loading": {
    title: "Signing you in · Student Expense Tracker",
    css: loginCss,
  },
  onboarding: {
    title: "Setup Your Profile · SpendSmart",
    css: `${loginCss}\n${onboardingCss}`,
  },
  dashboard: {
    title: "Dashboard · SpendSmart",
    css: styleCss,
  },
  expenses: {
    title: "Expenses · SpendSmart",
    css: pagesCss,
  },
  analytics: {
    title: "Analytics · SpendSmart",
    css: pagesCss,
  },
  goals: {
    title: "Goals · SpendSmart",
    css: `${pagesCss}\n${GOALS_HERO_INLINE_CSS}`,
  },
};

function AppRoutes() {
  const { page, navigate } = useRouter();
  const { isLoggedIn } = useAuth();
  const { profile } = useStore();

  // Apply exact page title and page-specific CSS rules (after base.css)
  useLayoutEffect(() => {
    const meta = PAGE_META[page] || PAGE_META.dashboard;
    document.title = meta.title;

    let styleEl = document.getElementById("ss-page-stylesheet");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "ss-page-stylesheet";
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = meta.css;
  }, [page]);

  // Auth & Onboarding route guards matching Auth.requireAuth() & Store.requireOnboarded()
  const isProtected = page === "dashboard" || page === "expenses" || page === "analytics" || page === "goals";
  const needsAuth = isProtected || page === "onboarding";
  const needsOnboarding = isProtected && isLoggedIn && (!profile || !profile.onboarded);

  useEffect(() => {
    if (needsAuth && !isLoggedIn) {
      navigate("login.html", { replace: true });
    } else if (needsOnboarding) {
      navigate("onboarding.html", { replace: true });
    }
  }, [needsAuth, isLoggedIn, needsOnboarding, navigate]);

  if (needsAuth && !isLoggedIn) return null;
  if (needsOnboarding) return null;

  switch (page) {
    case "login":
      return <LoginPage />;
    case "guest-loading":
      return <GuestLoadingPage />;
    case "onboarding":
      return <OnboardingPage />;
    case "expenses":
      return <ExpensesPage />;
    case "analytics":
      return <AnalyticsPage />;
    case "goals":
      return <GoalsPage />;
    case "dashboard":
    default:
      return <DashboardPage />;
  }
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <StoreProvider>
          <UIProvider>
            <AppRoutes />
          </UIProvider>
        </StoreProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
