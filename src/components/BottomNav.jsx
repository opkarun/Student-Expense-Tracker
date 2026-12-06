import { useRouter } from "../context/hooks";

export function BottomNav({ activePage, onMobileAdd }) {
  const { navigate } = useRouter();

  const handleLink = (e, target) => {
    e.preventDefault();
    navigate(target);
  };

  return (
    <nav className="bottom-nav" aria-label="Mobile navigation">
      <a
        href="index.html"
        className={`bn-item${activePage === "dashboard" ? " active" : ""}`}
        onClick={(e) => handleLink(e, "index.html")}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
        <span>Home</span>
      </a>
      <a
        href="expenses.html"
        className={`bn-item${activePage === "expenses" ? " active" : ""}`}
        onClick={(e) => handleLink(e, "expenses.html")}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3h12" />
          <path d="M6 8h12" />
          <path d="m6 13 8.5 8" />
          <path d="M6 13h3" />
          <path d="M9 13c6.667 0 6.667-10 0-10" />
        </svg>
        <span>Expenses</span>
      </a>
      {onMobileAdd ? (
        <a
          href="#"
          className="bn-item bn-add"
          id="mobileAddBtn"
          aria-label="Add expense"
          onClick={onMobileAdd}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </a>
      ) : (
        <a
          href="expenses.html#add"
          className="bn-item bn-add"
          aria-label="Add expense"
          onClick={(e) => handleLink(e, "expenses.html#add")}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </a>
      )}
      <a
        href="analytics.html"
        className={`bn-item${activePage === "analytics" ? " active" : ""}`}
        onClick={(e) => handleLink(e, "analytics.html")}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 3v18h18" />
          <path d="M18 17V9" />
          <path d="M13 17V5" />
          <path d="M8 17v-3" />
        </svg>
        <span>Analytics</span>
      </a>
      <a
        href="goals.html"
        className={`bn-item${activePage === "goals" ? " active" : ""}`}
        onClick={(e) => handleLink(e, "goals.html")}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
        <span>Goals</span>
      </a>
    </nav>
  );
}
