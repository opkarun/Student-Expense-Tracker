import { useState, useEffect, useRef } from "react";
import { useAuth, useRouter, useStore, useUI } from "../context/hooks";
import { Insights } from "../utils/insights";
import { getAvatarFromImages } from "../data/images";

export function TopNav({ activePage }) {
  const { session, logout } = useAuth();
  const { navigate } = useRouter();
  const { version } = useStore();
  const { openNotificationsModal } = useUI();

  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);

  const displayName = session?.name || (session?.guest ? "Guest" : "Student");
  const role = session?.guest ? "Guest" : "Student";
  const avatarUrl = getAvatarFromImages(displayName);

  // Recompute insights whenever store version changes
  const insights = Insights.generate(version);
  const warns = insights.filter((i) => i.severity === "warn");
  const notifCount = warns.length > 0 ? warns.length : insights.length;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        if (triggerRef.current) triggerRef.current.focus();
      }
    };
    document.addEventListener("click", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("click", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleLink = (e, target) => {
    e.preventDefault();
    navigate(target);
  };

  return (
    <header className="topnav">
      <div className="topnav-inner">
        <div className="nav-brand">
          <div className="brand-mark">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3h12" />
              <path d="M6 8h12" />
              <path d="m6 13 8.5 8" />
              <path d="M6 13h3" />
              <path d="M9 13c6.667 0 6.667-10 0-10" />
            </svg>
          </div>
          <span className="brand-name">SpendSmart</span>
          <span className="brand-tag">BETA</span>
        </div>

        <nav className="nav-links" aria-label="Main navigation">
          <a href="index.html" className={`nav-link${activePage === "dashboard" ? " active" : ""}`} onClick={(e) => handleLink(e, "index.html")}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
            Dashboard
          </a>
          <a href="expenses.html" className={`nav-link${activePage === "expenses" ? " active" : ""}`} onClick={(e) => handleLink(e, "expenses.html")}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3h12" />
              <path d="M6 8h12" />
              <path d="m6 13 8.5 8" />
              <path d="M6 13h3" />
              <path d="M9 13c6.667 0 6.667-10 0-10" />
            </svg>
            Expenses
          </a>
          <a href="analytics.html" className={`nav-link${activePage === "analytics" ? " active" : ""}`} onClick={(e) => handleLink(e, "analytics.html")}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v18h18" />
              <path d="M18 17V9" />
              <path d="M13 17V5" />
              <path d="M8 17v-3" />
            </svg>
            Analytics
          </a>
          <a href="goals.html" className={`nav-link${activePage === "goals" ? " active" : ""}`} onClick={(e) => handleLink(e, "goals.html")}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            Goals
          </a>
        </nav>

        <div className="nav-actions">
          <button
            className="nav-icon-btn"
            id="notificationBtn"
            aria-label="Notifications"
            onClick={() => openNotificationsModal(insights)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 01-3.46 0" />
            </svg>
            <span
              className="notif-badge"
              id={activePage === "dashboard" ? "notifBadge" : undefined}
              style={{ display: notifCount > 0 ? "flex" : "none" }}
            >
              {notifCount > 0 ? notifCount : ""}
            </span>
          </button>
          <div className="nav-divider"></div>
          <div className="profile-menu-wrap" ref={wrapRef}>
            <button
              type="button"
              className="user-chip"
              id="profileBtn"
              ref={triggerRef}
              aria-haspopup="true"
              aria-expanded={String(menuOpen)}
              aria-controls="profileMenu"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <img src={avatarUrl} alt={displayName} className="user-avatar" data-user-avatar />
              <span className="user-info">
                <span className="user-name" data-user-name>{displayName}</span>
                <span className="user-role" data-user-role>{role}</span>
              </span>
              <span className="online-dot"></span>
            </button>
            <div className="profile-menu" id="profileMenu" aria-label="Account menu" hidden={!menuOpen}>
              <div className="profile-menu-summary">
                <span className="profile-menu-name" data-profile-menu-name>{session?.name || displayName}</span>
                <span className="profile-menu-email" data-profile-menu-email>
                  {session?.guest ? "Guest session" : session?.email || ""}
                </span>
              </div>
              <a
                className="profile-menu-action"
                href="onboarding.html?edit=1"
                onClick={(e) => {
                  setMenuOpen(false);
                  handleLink(e, "onboarding.html?edit=1");
                }}
              >
                Edit profile &amp; budget
              </a>
              <a
                className="profile-menu-action"
                href="login.html#signup"
                data-profile-signup
                hidden={!session?.guest}
                onClick={(e) => {
                  e.preventDefault();
                  setMenuOpen(false);
                  logout("login.html#signup");
                }}
              >
                Sign up to save your data
              </a>
              <button
                type="button"
                className="profile-menu-action profile-menu-logout"
                data-profile-logout
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
