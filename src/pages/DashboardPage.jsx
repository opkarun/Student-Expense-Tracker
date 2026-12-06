import { useState, useEffect, useRef } from "react";
import { TopNav } from "../components/TopNav";
import { BottomNav } from "../components/BottomNav";
import { MeshBg } from "../components/MeshBg";
import { CategoryIcon } from "../components/CategoryIcon";
import { EmptyState } from "../components/EmptyState";
import { useAuth, useRouter, useStore, useUI } from "../context/hooks";
import { Insights } from "../utils/insights";

export function DashboardPage() {
  const { logout } = useAuth();
  const { navigate } = useRouter();
  const { Store, profile: rawProfile, version } = useStore();
  const { toast, promptAmount, relativeDate } = useUI();

  const [tipDismissed, setTipDismissed] = useState(
    () => sessionStorage.getItem("ss_dash_tip_dismissed") === "1"
  );
  const [sliderState, setSliderState] = useState({ version: 0, contrib: 0, previewPct: null });
  const [isSliding, setIsSliding] = useState(false);

  const sliderPendingContrib = sliderState.version === version ? sliderState.contrib : 0;
  const sliderPreviewPct = sliderState.version === version ? sliderState.previewPct : null;

  const trackRef = useRef(null);

  useEffect(() => {
    const welcome = sessionStorage.getItem("ss_welcome_toast");
    if (welcome) {
      toast(welcome, { type: "success" });
      sessionStorage.removeItem("ss_welcome_toast");
    }
  }, [toast]);

  const profile = rawProfile || {};
  const today = Store.todayStr();
  const todayDate = new Date();
  const [yStr, mStr] = today.split("-");
  const y = Number(yStr),
    m = Number(mStr);
  const daysInM = Store.daysInMonth(y, m);
  const monthStart = `${yStr}-${mStr}-01`;
  const monthEnd = `${yStr}-${mStr}-${String(daysInM).padStart(2, "0")}`;

  // ── 1. Greeting & Hero ───────────────────────────────────────────────────
  const hour = todayDate.getHours();
  const period = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const firstName = profile.name ? profile.name.trim().split(" ")[0] : "there";
  const monthName = todayDate.toLocaleDateString("en-US", { month: "long" });
  const weekNum = Math.min(5, Math.ceil(todayDate.getDate() / 7));

  // ── 2. Budget Dial ───────────────────────────────────────────────────────
  const usage = Store.budgetUsage();
  const pct = usage.pct || 0;
  const arcCircumference = 515.22;
  const clampedPct = Math.min(100, Math.max(0, pct));
  const targetOffset = arcCircumference - (clampedPct / 100) * arcCircumference;
  const dialStroke = pct > 100 ? "#F87171" : pct >= 85 ? "url(#dialWarnGrad)" : "url(#dialGrad)";
  const dialPctColor = pct > 100 ? "#F87171" : pct >= 85 ? "#FBBF24" : undefined;

  let heroDescText =
    "Welcome to your dashboard. Start logging expenses to track your spending against your monthly limit.";
  if (pct > 100) {
    heroDescText = `You've exceeded your monthly budget by ${Store.fmt(usage.spent - usage.total)}. Review recent expenses to balance back out.`;
  } else if (pct >= 85) {
    heroDescText = `You've used ${pct}% of your budget with ${daysInM - todayDate.getDate()} days remaining this month. Pace your spending carefully.`;
  } else if (pct > 0) {
    heroDescText = `You're on track this month! ${Store.fmt(usage.total - usage.spent)} remaining across your allocated categories.`;
  }

  // ── 3. KPI Cards ─────────────────────────────────────────────────────────
  const streakCount = Store.streak();
  const curTotals = Store.monthTotals(y, m);
  const curSaved = curTotals.income - curTotals.expenses;
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  const prevTotals = Store.monthTotals(prevY, prevM);
  const prevSaved = prevTotals.income - prevTotals.expenses;
  const savedDiff = prevSaved > 0 ? Math.round(((curSaved - prevSaved) / prevSaved) * 100) : null;

  const weekStartDate = Store.addDays(today, -6);
  const weekTxns = Store.list({ startDate: weekStartDate, endDate: today });
  const weekDaily = Store.dailyTotals(weekStartDate, today);
  const days7 = [];
  let curDayIter = weekStartDate;
  for (let i = 0; i < 7; i++) {
    days7.push(curDayIter);
    curDayIter = Store.addDays(curDayIter, 1);
  }
  const maxMiniSpend = Math.max(1, ...days7.map((d) => weekDaily[d] || 0));

  const goals = Store.getGoals();
  const activeGoal = goals.find((g) => !g.completedAt && g.saved < g.target);
  const activeGoalPct = activeGoal
    ? Math.min(100, Math.max(0, Math.round((activeGoal.saved / (activeGoal.target || 1)) * 100)))
    : 0;

  // ── 4. 7-Day Trend Chart ─────────────────────────────────────────────────
  const dailyExpenses = weekDaily;
  const weekTotalSpent = days7.reduce((s, d) => s + (dailyExpenses[d] || 0), 0);
  const maxDaySpend = Math.max(0, ...days7.map((d) => dailyExpenses[d] || 0));
  const peakDay = maxDaySpend > 0 ? days7.find((d) => dailyExpenses[d] === maxDaySpend) : null;
  const topGuide = maxDaySpend > 0 ? maxDaySpend : 100000;
  const peakDate = peakDay ? Store.parseDate(peakDay) : null;
  const peakDayName = peakDate ? peakDate.toLocaleDateString("en-US", { weekday: "long" }) : "";
  const dailyAvg = Math.round(weekTotalSpent / 7);

  // ── 5. Recent Transactions ───────────────────────────────────────────────
  const recentTxns = Store.list({ limit: 6 });

  // ── 6. Category Breakdown ────────────────────────────────────────────────
  const catMap = Store.byCategory(monthStart, monthEnd);
  const catItems = Object.keys(catMap)
    .map((id) => {
      const meta = Store.CATEGORY_MAP[id] || { id, label: id, hex: "#A78BFA" };
      return { id, label: meta.label, hex: meta.hex, amount: catMap[id] || 0 };
    })
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const totalCatSpend = catItems.reduce((s, c) => s + c.amount, 0);
  const monthShort = todayDate.toLocaleDateString("en-US", { month: "short" });

  let displayCats = catItems;
  if (catItems.length > 5) {
    const top4 = catItems.slice(0, 4);
    const others = catItems.slice(4);
    const otherAmt = others.reduce((s, c) => s + c.amount, 0);
    displayCats = [...top4, { id: "other", label: "Other Categories", hex: "#A78BFA", amount: otherAmt }];
  }

  let conicGradient = "rgba(255, 255, 255, 0.05)";
  if (totalCatSpend > 0 && displayCats.length > 0) {
    let curPct = 0;
    const stops = displayCats.map((c) => {
      const start = curPct;
      curPct += (c.amount / totalCatSpend) * 100;
      return `${c.hex} ${start.toFixed(1)}% ${curPct.toFixed(1)}%`;
    });
    conicGradient = `conic-gradient(${stops.join(", ")})`;
  }

  // ── 7. Goal Spotlight & Interactive Slider ───────────────────────────────
  const baseGoalPct = activeGoal
    ? Math.min(100, Math.max(0, Math.round((activeGoal.saved / (activeGoal.target || 1)) * 100)))
    : 0;

  let spotlightTimelineText = "Create a goal to start tracking savings";
  if (activeGoal) {
    if (activeGoal.deadline) {
      const dObj = Store.parseDate(activeGoal.deadline);
      const daysLeft = Math.ceil((dObj - todayDate) / (1000 * 60 * 60 * 24));
      if (daysLeft < 0) spotlightTimelineText = `⚠️ Target passed (${activeGoal.deadline})`;
      else if (daysLeft === 0) spotlightTimelineText = "🗓 Due today!";
      else spotlightTimelineText = `🗓 ${daysLeft} days left (${activeGoal.deadline})`;
    } else {
      spotlightTimelineText = "🗓 Ongoing target";
    }
  }

  const handleSliderMove = (e) => {
    if (!activeGoal || activeGoal.target <= 0 || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const clientX = e.clientX != null ? e.clientX : e.touches && e.touches[0] ? e.touches[0].clientX : 0;
    const rawPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const potentialSaved = Math.round(activeGoal.target * (rawPct / 100));

    const nextContrib = potentialSaved > activeGoal.saved ? potentialSaved - activeGoal.saved : 0;
    setSliderState({ version, contrib: nextContrib, previewPct: rawPct });
  };

  const potentialSavedAmt =
    activeGoal && sliderPreviewPct !== null ? Math.round(activeGoal.target * (sliderPreviewPct / 100)) : 0;
  const dispSaved = activeGoal
    ? sliderPreviewPct !== null
      ? Math.max(activeGoal.saved, potentialSavedAmt)
      : activeGoal.saved
    : 0;
  const dispPct = activeGoal
    ? sliderPreviewPct !== null
      ? Math.min(100, Math.round((dispSaved / activeGoal.target) * 100))
      : baseGoalPct
    : 0;
  const markerLeft = sliderPreviewPct !== null ? sliderPreviewPct : baseGoalPct;
  const tipLabelText = activeGoal
    ? sliderPendingContrib > 0
      ? `+${Store.fmt(sliderPendingContrib)}`
      : sliderPreviewPct !== null
      ? Store.fmt(potentialSavedAmt)
      : Store.fmt(activeGoal.saved)
    : Store.fmt(0);

  const handleSpotlightAddClick = async () => {
    if (!activeGoal) {
      navigate("goals.html#add");
      return;
    }
    if (sliderPendingContrib > 0) {
      const contrib = sliderPendingContrib;
      setSliderState({ version, contrib: 0, previewPct: null });
      const result = Store.addGoalContribution(activeGoal.id, contrib);
      if (!result.ok) {
        toast(result.message || "Could not update this goal. Please try again.", { type: "error" });
        return;
      }
      toast(`Added ${Store.fmt(contrib)} to ${activeGoal.name}! 🎯`, { type: "success" });
      return;
    }

    const minor = await promptAmount({
      title: `Add to ${activeGoal.name}`,
      label: "Contribution amount",
      hint: `Current target: ${Store.fmt(activeGoal.target)} · Saved: ${Store.fmt(activeGoal.saved)}`,
      btnLabel: "Contribute",
    });
    if (minor && minor > 0) {
      const result = Store.addGoalContribution(activeGoal.id, minor);
      if (!result.ok) {
        toast(result.message || "Could not update this goal. Please try again.", { type: "error" });
        return;
      }
      toast(`Added ${Store.fmt(minor)} to ${activeGoal.name}! 🎯`, { type: "success" });
    }
  };

  // ── 8. Smart Tip Strip ───────────────────────────────────────────────────
  const insightsList = Insights.generate();
  const topInsight = insightsList.length > 0 ? insightsList[0] : null;

  // ── 9. Export CSV ────────────────────────────────────────────────────────
  const handleExportCsv = () => {
    const txns = Store.list({ limit: 10000 });
    if (!txns.length) {
      toast("No transactions to export", { type: "info" });
      return;
    }
    const header = ["ID", "Date", "Type", "Category", "Title", "Amount"];
    const rows = txns.map((t) => [
      t.id,
      t.date ? `="${t.date}"` : '""',
      t.type,
      `"${(t.category || "").replace(/"/g, '""')}"`,
      `"${(t.title || "").replace(/"/g, '""')}"`,
      Store.fromMinor(t.amount).toFixed(2),
    ]);
    const csvContent = [header.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `spendsmart-transactions-${Store.todayStr()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast(`Exported ${txns.length} transactions as CSV`, { type: "success" });
  };

  // ── Profile summary ──────────────────────────────────────────────────────
  const livingText = { hostel: "Hostel", pg: "PG / Rent", home: "With family" }[profile.living] || "Not set";
  const configuredCategories = Store.CATEGORIES.filter(
    (cat) => profile.categoryBudgets && profile.categoryBudgets[cat.id] > 0
  );

  return (
    <>
      <MeshBg />
      <TopNav activePage="dashboard" />

      <main className="page">
        {/* HERO */}
        <section className="hero slide-up">
          <div className="hero-content">
            <div className="hero-text">
              <div className="hero-eyebrow">
                <span className="eyebrow-dot"></span>
                <span id="heroEyebrow">{`${monthName} ${y} · Week ${weekNum}`}</span>
              </div>
              <h1 className="hero-heading">
                <span data-time-greeting>{`Good ${period},`}</span> <br />
                <span className="hero-name-gradient" data-user-firstname>{firstName}</span>{" "}
                <span className="wave">👋</span>
              </h1>
              <p className="hero-desc" id="heroDesc">{heroDescText}</p>
              <div className="hero-cta-row">
                <button className="btn-hero-primary" onClick={() => navigate("expenses.html#add")}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Log Expense
                </button>
                <button className="btn-hero-ghost" onClick={() => navigate("analytics.html")}>
                  View Full Report →
                </button>
              </div>
            </div>

            <div className="budget-dial-wrap">
              <div className="dial-outer-ring"></div>
              <div className="dial-inner">
                <svg className="dial-svg" viewBox="0 0 200 200" width="200" height="200">
                  <defs>
                    <linearGradient id="dialGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#10B981" />
                      <stop offset="50%" stopColor="#6366F1" />
                      <stop offset="100%" stopColor="#A78BFA" />
                    </linearGradient>
                    <linearGradient id="dialWarnGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#EF4444" />
                    </linearGradient>
                  </defs>
                  <circle className="dial-track" cx="100" cy="100" r="82" />
                  <circle
                    className="dial-arc dial-arc-spent"
                    id="dialArc"
                    cx="100"
                    cy="100"
                    r="82"
                    stroke={dialStroke}
                    style={{ strokeDashoffset: targetOffset.toFixed(2) }}
                  />
                  <circle cx="100" cy="100" r="66" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
                  <circle cx="100" cy="100" r="52" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                </svg>
                <div className="dial-label">
                  <span className="dial-pct" id="dialPct" style={dialPctColor ? { color: dialPctColor } : undefined}>
                    {pct}
                    <small>%</small>
                  </span>
                  <span className="dial-caption" id="dialCaption">
                    {pct > 100 ? "over budget" : "budget used"}
                  </span>
                  <span
                    className="dial-warn"
                    id="dialWarn"
                    style={{ display: pct > 100 || pct >= 85 ? "block" : "none" }}
                  >
                    {pct > 100
                      ? `⚠️ Over budget by ${Store.fmt(usage.spent - usage.total)}`
                      : pct >= 85
                      ? `⚠️ Approaching limit (${100 - pct}% left)`
                      : "⚠ High spending"}
                  </span>
                </div>
              </div>

              <div className="dial-float dial-float-top">
                <span className="df-val" id="dialTotal">{Store.fmt(usage.total)}</span>
                <span className="df-lbl">Total Budget</span>
              </div>
              <div className="dial-float dial-float-left">
                <span className="df-val text-red" id="dialSpent">{Store.fmt(usage.spent)}</span>
                <span className="df-lbl">Spent</span>
              </div>
              <div className="dial-float dial-float-right">
                <span className={`df-val ${pct > 100 ? "text-red" : "text-green"}`} id="dialLeft">
                  {pct > 100 ? `−${Store.fmt(usage.spent - usage.total)}` : Store.fmt(usage.total - usage.spent)}
                </span>
                <span className="df-lbl">Left</span>
              </div>
            </div>
          </div>

          <div className="hero-stripe hero-stripe-1"></div>
          <div className="hero-stripe hero-stripe-2"></div>
        </section>

        {/* KPI STRIP */}
        <div className="kpi-strip slide-up delay-1">
          <div className="kpi-card kpi-streak">
            <div className="kpi-icon-wrap">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 14.5A2.5 2.5 0 0011 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 11-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 002.5 2.5z" />
              </svg>
            </div>
            <div className="kpi-body">
              <span className="kpi-value" id="kpiStreakVal">{streakCount}</span>
              <span className="kpi-label">Day Streak 🔥</span>
            </div>
            <div className="kpi-flame-bg"></div>
          </div>

          <div className="kpi-card kpi-saved">
            <div className="kpi-icon-wrap">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="7 17 17 7" />
                <polyline points="7 7 17 7 17 17" />
              </svg>
            </div>
            <div className="kpi-body">
              <span className="kpi-value" id="kpiSavedVal">
                {(curSaved < 0 ? "−" : "") + Store.fmt(Math.abs(curSaved))}
              </span>
              <span className="kpi-label">Saved this month</span>
            </div>
            <div
              className={`kpi-trend ${savedDiff !== null ? (savedDiff >= 0 ? "text-green" : "text-red") : ""}`}
              id="kpiSavedTrend"
              style={{ display: savedDiff !== null ? "inline-flex" : "none" }}
            >
              {savedDiff !== null &&
                (savedDiff >= 0 ? (
                  <>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="18 15 12 9 6 15" />
                    </svg>{" "}
                    +{savedDiff}% vs last mo
                  </>
                ) : (
                  <>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>{" "}
                    {savedDiff}% vs last mo
                  </>
                ))}
            </div>
          </div>

          <div className="kpi-card kpi-txn">
            <div className="kpi-icon-wrap">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <div className="kpi-body">
              <span className="kpi-value" id="kpiTxnVal">{weekTxns.length}</span>
              <span className="kpi-label">Transactions this week</span>
            </div>
            <div className="kpi-mini-bars" id="kpiMiniBars" aria-hidden="true">
              {days7.map((d) => {
                const val = weekDaily[d] || 0;
                const h = Math.max(4, Math.round((val / maxMiniSpend) * 28));
                return <span key={d} style={{ height: `${h}px` }} title={`${d}: ${Store.fmt(val)}`}></span>;
              })}
            </div>
          </div>

          <div
            className="kpi-card kpi-goal"
            id="kpiGoalCard"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("goals.html")}
          >
            <div className="kpi-icon-wrap">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <circle cx="12" cy="12" r="6" />
                <circle cx="12" cy="12" r="2" />
              </svg>
            </div>
            <div className="kpi-body">
              <span className="kpi-value" id="kpiGoalPct">{`${activeGoal ? activeGoalPct : 0}%`}</span>
              <span className="kpi-label" id="kpiGoalLabel">{activeGoal ? activeGoal.name : "No active goal"}</span>
            </div>
            <div className="kpi-goal-track">
              <div
                className="kpi-goal-fill"
                id="kpiGoalFill"
                style={{ "--kpi-goal-fill-w": `${activeGoal ? activeGoalPct : 0}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* MAIN GRID */}
        <div className="main-grid">
          <div className="col-left">
            {/* Spending Trend */}
            <section className="card trend-card slide-up delay-2">
              <div className="trend-header">
                <div>
                  <h2 className="card-title">Spending Trend</h2>
                  <p className="card-sub">Daily spend · last 7 days</p>
                </div>
                <div className="trend-total-wrap">
                  <span className="trend-total" id="trendTotal">
                    {Store.fmt(weekTotalSpent)} <span className="trend-total-lbl">past 7 days</span>
                  </span>
                </div>
              </div>

              <div className="chart-area">
                <div className="chart-bars" id="trendBars" aria-label="Spending bar chart">
                  {days7.map((d) => {
                    const spent = dailyExpenses[d] || 0;
                    const dateObj = Store.parseDate(d);
                    const dayName = dateObj ? dateObj.toLocaleDateString("en-US", { weekday: "short" }) : d;
                    const isPeak = peakDay === d;
                    const isToday = d === today;
                    const hPct = maxDaySpend > 0 ? Math.max(4, Math.round((spent / maxDaySpend) * 100)) : 4;
                    return (
                      <div key={d} className={`bar-col ${isPeak ? "bar-col-peak" : ""} ${isToday ? "bar-col-today" : ""}`}>
                        <span className="bar-value">{spent > 0 ? Store.fmtCompact(spent) : "0"}</span>
                        <div className="bar-wrap">
                          <div className={`bar-fill ${isPeak ? "bar-fill-peak" : ""}`} style={{ height: `${hPct}%` }}></div>
                        </div>
                        <span className="bar-day">{dayName}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="chart-guidelines" id="trendGuidelines">
                  <div className="guide-line"><span>{Store.fmtCompact(topGuide)}</span></div>
                  <div className="guide-line"><span>{Store.fmtCompact(Math.round(topGuide * 0.66))}</span></div>
                  <div className="guide-line"><span>{Store.fmtCompact(Math.round(topGuide * 0.33))}</span></div>
                  <div className="guide-line"><span>0</span></div>
                </div>
              </div>

              <div className="trend-footer">
                <span className="trend-insight" id="trendInsight">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  {weekTotalSpent === 0 ? (
                    <>No spending recorded in the past 7 days. Tap <strong>Log Expense</strong> to begin.</>
                  ) : (
                    <>Peak spend was on <strong>{peakDayName}</strong> ({Store.fmt(maxDaySpend)}). Daily average is <strong>{Store.fmt(dailyAvg)}</strong>.</>
                  )}
                </span>
              </div>
            </section>

            {/* Recent Transactions */}
            <section className="card txn-card slide-up delay-3">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Recent Transactions</h2>
                  <p className="card-sub" id="recentTxnSub">
                    {recentTxns.length ? `${recentTxns.length} most recent` : "No activity yet"}
                  </p>
                </div>
                <a
                  href="expenses.html"
                  className="link-btn"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("expenses.html");
                  }}
                >
                  View all →
                </a>
              </div>

              <div className="txn-list" id="recentTxnList">
                {!recentTxns.length ? (
                  <EmptyState
                    icon="💳"
                    title="No transactions yet"
                    desc="Expenses and income you log will show up here."
                    actionText="Add your first expense"
                    onAction={() => navigate("expenses.html#add")}
                  />
                ) : (
                  recentTxns.map((t, idx) => {
                    const isInc = t.type === "income";
                    const cat = isInc
                      ? Store.INCOME_CATEGORY_MAP[t.category] || { label: t.category || "Income", hex: "#10B981", icon: "💰" }
                      : Store.CATEGORY_MAP[t.category] || { label: t.category || "Other", hex: "#A78BFA" };

                    return (
                      <div key={t.id}>
                        <div
                          className={`txn-row ${isInc ? "income-row" : ""}`}
                          onClick={() => navigate("expenses.html")}
                          title="View in Expenses"
                        >
                          <div className="txn-icon" style={{ background: `${cat.hex}22`, color: cat.hex }}>
                            {isInc ? <span>{cat.icon}</span> : <CategoryIcon categoryId={t.category} size={16} strokeWidth={1.8} />}
                          </div>
                          <div className="txn-meta">
                            <span className="txn-name">{t.title}</span>
                            <span
                              className="txn-chip"
                              style={{
                                background: `${cat.hex}18`,
                                color: cat.hex,
                                border: `1px solid ${cat.hex}33`,
                              }}
                            >
                              {cat.label}
                            </span>
                          </div>
                          <div className="txn-right">
                            <span className={`txn-amt ${isInc ? "txn-credit" : "txn-debit"}`}>
                              {isInc ? "+" : "−"} {Store.fmt(t.amount)}
                            </span>
                            {isInc ? (
                              <span className="txn-badge-income">Income</span>
                            ) : (
                              <span className="txn-date" style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                                {relativeDate(t.date)}
                              </span>
                            )}
                          </div>
                        </div>
                        {idx < recentTxns.length - 1 && <div className="txn-divider"></div>}
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Savings Goal Spotlight */}
            <section className="card goal-card slide-up delay-4" id="spotlightCard">
              <div className="goal-spotlight"></div>
              <div className="goal-header-row">
                <div className="goal-icon-wrap" id="spotlightIcon">
                  {activeGoal ? activeGoal.emoji || "🎯" : "🎯"}
                </div>
                <div className="goal-text">
                  <p className="goal-title" id="spotlightTitle">
                    {activeGoal ? activeGoal.name : "No active goal yet"}
                  </p>
                  <p className="goal-timeline" id="spotlightTimeline">
                    {spotlightTimelineText}
                  </p>
                </div>
                <span className="goal-badge" id="spotlightBadge">
                  {activeGoal ? `${dispPct}%` : "—"}
                </span>
              </div>

              <div className="goal-amounts-row" id="spotlightAmountsRow" hidden={!activeGoal}>
                <div className="goal-amt-item">
                  <span className="goal-amt-val" id="spotlightSaved">
                    {activeGoal ? Store.fmt(dispSaved) : Store.fmt(0)}
                  </span>
                  <span className="goal-amt-lbl">saved</span>
                </div>
                <div className="goal-amt-divider"></div>
                <div className="goal-amt-item">
                  <span className="goal-amt-val text-muted" id="spotlightRemaining">
                    {activeGoal ? Store.fmt(Math.max(0, activeGoal.target - dispSaved)) : "—"}
                  </span>
                  <span className="goal-amt-lbl">remaining</span>
                </div>
                <div className="goal-amt-divider"></div>
                <div className="goal-amt-item">
                  <span className="goal-amt-val" id="spotlightTarget">
                    {activeGoal ? Store.fmt(activeGoal.target) : "—"}
                  </span>
                  <span className="goal-amt-lbl">target</span>
                </div>
              </div>

              <div
                ref={trackRef}
                className={`goal-seg-track${isSliding ? " is-sliding" : ""}`}
                id="spotlightTrack"
                hidden={!activeGoal}
                onPointerDown={(e) => {
                  setIsSliding(true);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    /* ignore */
                  }
                  handleSliderMove(e);
                }}
                onPointerMove={(e) => {
                  if (!isSliding) return;
                  handleSliderMove(e);
                }}
                onPointerUp={(e) => {
                  if (!isSliding) return;
                  setIsSliding(false);
                  try {
                    if (e.pointerId) e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    /* ignore */
                  }
                }}
                onPointerCancel={(e) => {
                  if (!isSliding) return;
                  setIsSliding(false);
                  try {
                    if (e.pointerId) e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    /* ignore */
                  }
                }}
              >
                <div
                  className="goal-seg-fill"
                  id="spotlightFill"
                  style={{ width: `${activeGoal ? dispPct : 0}%`, "--goal-fill-w": `${activeGoal ? dispPct : 0}%` }}
                ></div>
                <div
                  className={`goal-seg-marker${isSliding ? " is-dragging" : ""}`}
                  id="spotlightMarker"
                  style={{
                    left: `${markerLeft}%`,
                    display: activeGoal && (markerLeft > 0 || isSliding || sliderPreviewPct !== null) ? "block" : "none",
                  }}
                >
                  <span className="goal-seg-tip" id="spotlightTip">{tipLabelText}</span>
                </div>
              </div>

              <button className="btn-goal-add" id="spotlightAddBtn" onClick={handleSpotlightAddClick}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span id="spotlightBtnText">
                  {activeGoal
                    ? sliderPendingContrib > 0
                      ? `Save +${Store.fmt(sliderPendingContrib)}`
                      : "Add to Savings"
                    : "Create a Goal"}
                </span>
              </button>
            </section>
          </div>

          <div className="col-right">
            {/* Quick Actions */}
            <section className="card actions-card slide-up delay-2">
              <h2 className="card-title" style={{ marginBottom: "16px" }}>Quick Actions</h2>
              <div className="action-list">
                <button className="action-row action-add-expense" onClick={() => navigate("expenses.html#add")}>
                  <div className="action-row-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </div>
                  <div className="action-row-body">
                    <span className="action-row-title">Add Expense</span>
                    <span className="action-row-sub">Log a new transaction</span>
                  </div>
                  <svg className="action-row-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>

                <button className="action-row action-add-income" onClick={() => navigate("expenses.html#income")}>
                  <div className="action-row-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <polyline points="7 17 17 7" />
                      <polyline points="7 7 17 7 17 17" />
                    </svg>
                  </div>
                  <div className="action-row-body">
                    <span className="action-row-title">Log Income</span>
                    <span className="action-row-sub">Salary, stipend, gifts…</span>
                  </div>
                  <svg className="action-row-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>

                <button className="action-row action-budget" onClick={() => navigate("onboarding.html?edit=1#budget")}>
                  <div className="action-row-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="1" y="4" width="22" height="16" rx="2" />
                      <line x1="1" y1="10" x2="23" y2="10" />
                    </svg>
                  </div>
                  <div className="action-row-body">
                    <span className="action-row-title">Set Budget</span>
                    <span className="action-row-sub">Adjust monthly limits</span>
                  </div>
                  <svg className="action-row-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>

                <button className="action-row action-export" id="actionExportBtn" onClick={handleExportCsv}>
                  <div className="action-row-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </div>
                  <div className="action-row-body">
                    <span className="action-row-title">Export Report</span>
                    <span className="action-row-sub">Download as CSV</span>
                  </div>
                  <svg className="action-row-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            </section>

            {/* Your Setup */}
            <section className="card profile-summary-card slide-up delay-3" aria-labelledby="profileSummaryTitle">
              <div className="card-head">
                <div>
                  <h2 className="card-title" id="profileSummaryTitle">Your Setup</h2>
                  <p className="card-sub">Personal details and monthly plan</p>
                </div>
                <a
                  href="onboarding.html?edit=1"
                  className="link-btn"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("onboarding.html?edit=1");
                  }}
                >
                  Edit →
                </a>
              </div>
              <dl className="profile-summary-details">
                <div><dt>College</dt><dd id="profileCollege">{profile.college || "Not added"}</dd></div>
                <div><dt>Course</dt><dd id="profileCourse">{profile.course || "Not added"}</dd></div>
                <div><dt>Living</dt><dd id="profileLiving">{livingText}</dd></div>
                <div>
                  <dt>Monthly income</dt>
                  <dd id="profileIncome">{profile.monthlyIncome > 0 ? Store.fmt(profile.monthlyIncome) : "Not added"}</dd>
                </div>
                <div>
                  <dt>Income sources</dt>
                  <dd id="profileIncomeSources">
                    {Array.isArray(profile.incomeSources) && profile.incomeSources.length
                      ? profile.incomeSources.join(", ")
                      : "Not added"}
                  </dd>
                </div>
                <div>
                  <dt>Monthly budget</dt>
                  <dd id="profileMonthlyBudget">{profile.monthlyBudget > 0 ? Store.fmt(profile.monthlyBudget) : "Not set"}</dd>
                </div>
              </dl>
              <div className="profile-category-section">
                <h3>Category budgets</h3>
                <ul className="profile-category-list" id="profileCategoryBudgets">
                  {configuredCategories.length ? (
                    configuredCategories.map((cat) => (
                      <li key={cat.id}>
                        <span>{cat.label}</span>
                        <strong>{Store.fmt(profile.categoryBudgets[cat.id])}</strong>
                      </li>
                    ))
                  ) : (
                    <li>No category budgets configured</li>
                  )}
                </ul>
              </div>
            </section>

            {/* Category Breakdown */}
            <section className="card breakdown-card slide-up delay-3">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Category Breakdown</h2>
                  <p className="card-sub" id="catBreakdownSub">{`${monthShort} ${y} · ${Store.fmt(totalCatSpend)} total`}</p>
                </div>
              </div>

              <div className="donut-wrap">
                <div
                  className="donut-ring"
                  id="donutRing"
                  aria-hidden="true"
                  style={{
                    background: conicGradient,
                    boxShadow: totalCatSpend === 0 || !catItems.length ? "none" : undefined,
                  }}
                ></div>
                <div className="donut-center">
                  <span className="donut-label" id="donutLabel">{Store.fmt(totalCatSpend)}</span>
                  <span className="donut-sub" id="donutSub">spent</span>
                </div>
              </div>

              <ul className="cat-list" id="donutCatList">
                {totalCatSpend === 0 || !catItems.length ? (
                  <li className="cat-row text-muted" style={{ justifyContent: "center", padding: "16px 0" }}>
                    No spending this month yet
                  </li>
                ) : (
                  displayCats.map((c) => {
                    const exactPct = (c.amount / totalCatSpend) * 100;
                    const p = Math.round(exactPct);
                    const pctLabel = exactPct > 0 && exactPct < 1 ? "<1%" : `${p}%`;
                    return (
                      <li key={c.id} className="cat-row">
                        <span className="cat-color" style={{ background: c.hex }}></span>
                        <span className="cat-name">{c.label}</span>
                        <div className="cat-bar-wrap">
                          <div
                            className="cat-bar"
                            style={{ width: `${Math.max(1, p)}%`, background: c.hex, opacity: 0.85 }}
                          ></div>
                        </div>
                        <span className="cat-pct">{pctLabel}</span>
                        <span className="cat-amt">{Store.fmt(c.amount)}</span>
                      </li>
                    );
                  })
                )}
              </ul>
            </section>
          </div>
        </div>

        {/* Footer Strip */}
        <div className="footer-strip slide-up delay-4">
          <div className="tip-strip" id="dashTipStrip" style={{ display: tipDismissed ? "none" : "flex" }}>
            <div className="tip-icon-wrap" id="dashTipIcon">{topInsight ? topInsight.icon || "💡" : "💡"}</div>
            <div className="tip-content">
              <span className="tip-label" id="dashTipLabel">{topInsight ? topInsight.title || "Smart Tip" : "Smart Tip"}</span>
              <p className="tip-msg" id="dashTipMsg">
                {topInsight
                  ? topInsight.desc
                  : "Track every expense as soon as it happens to keep your budget dial accurate!"}
              </p>
            </div>
            <button
              className="tip-dismiss"
              id="dashTipDismiss"
              onClick={() => {
                sessionStorage.setItem("ss_dash_tip_dismissed", "1");
                setTipDismissed(true);
              }}
            >
              Dismiss
            </button>
          </div>
          <button className="btn-logout" id="logoutBtn" onClick={() => logout()}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Log out
          </button>
        </div>
      </main>

      <BottomNav activePage="dashboard" />
    </>
  );
}
