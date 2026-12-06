import { useState } from "react";
import { TopNav } from "../components/TopNav";
import { BottomNav } from "../components/BottomNav";
import { MeshBg } from "../components/MeshBg";
import { useStore } from "../context/hooks";
import { Insights } from "../utils/insights";

export function AnalyticsPage() {
  const { Store } = useStore();
  const [currentPeriodDays, setCurrentPeriodDays] = useState(30);

  const today = Store.todayStr();
  const todayDate = new Date();
  const [yStr, mStr] = today.split("-");
  const y = Number(yStr),
    m = Number(mStr);
  const daysInM = Store.daysInMonth(y, m);

  const startDate = Store.addDays(today, -(currentPeriodDays - 1));
  const rangeTotals = Store.totalsForRange(startDate, today);

  // ── 1. Stat Strip ────────────────────────────────────────────────────────
  const net = rangeTotals.income - rangeTotals.expenses;
  const dailyAvg = Math.round(rangeTotals.expenses / currentPeriodDays);

  const dailyExpensesPeriod = Store.dailyTotals(startDate, today);
  let noSpendCount = 0;
  let curD = startDate;
  for (let i = 0; i < currentPeriodDays; i++) {
    if ((dailyExpensesPeriod[curD] || 0) === 0) noSpendCount++;
    curD = Store.addDays(curD, 1);
  }

  const prevStart = Store.addDays(startDate, -currentPeriodDays);
  const prevEnd = Store.addDays(startDate, -1);
  const prevTotals = Store.totalsForRange(prevStart, prevEnd);

  let spentTrendClass = "stat-trend";
  let spentTrendText = "";
  let showSpentTrend = false;
  if (prevTotals.expenses > 0) {
    showSpentTrend = true;
    const diff = Math.round(((rangeTotals.expenses - prevTotals.expenses) / prevTotals.expenses) * 100);
    if (diff > 0) {
      spentTrendClass = "stat-trend trend-down";
      spentTrendText = `↑ ${diff}% vs prev ${currentPeriodDays}d`;
    } else {
      spentTrendClass = "stat-trend trend-up";
      spentTrendText = `↓ ${Math.abs(diff)}% vs prev ${currentPeriodDays}d`;
    }
  }

  const prevNet = prevTotals.income - prevTotals.expenses;
  let netTrendClass = "stat-trend";
  let netTrendText = "";
  let showNetTrend = false;
  if (prevNet > 0) {
    showNetTrend = true;
    const diff = Math.round(((net - prevNet) / prevNet) * 100);
    if (diff >= 0) {
      netTrendClass = "stat-trend trend-up";
      netTrendText = `↑ ${diff}% vs prev ${currentPeriodDays}d`;
    } else {
      netTrendClass = "stat-trend trend-down";
      netTrendText = `↓ ${Math.abs(diff)}% vs prev ${currentPeriodDays}d`;
    }
  }

  // ── 2. Daily Spending Bar Chart ──────────────────────────────────────────
  const weekStartDate = Store.addDays(today, -6);
  const days7 = [];
  let curDay = weekStartDate;
  for (let i = 0; i < 7; i++) {
    days7.push(curDay);
    curDay = Store.addDays(curDay, 1);
  }
  const recentDaily = Store.dailyTotals(weekStartDate, today);
  const weekSpendTotal = days7.reduce((s, d) => s + (recentDaily[d] || 0), 0);
  const maxDaySpend = Math.max(0, ...days7.map((d) => recentDaily[d] || 0));
  const peakDay = maxDaySpend > 0 ? days7.find((d) => recentDaily[d] === maxDaySpend) : null;
  const topGuide = maxDaySpend > 0 ? maxDaySpend : 100000;
  const peakDate = peakDay ? Store.parseDate(peakDay) : null;
  const peakDayName = peakDate ? peakDate.toLocaleDateString("en-US", { weekday: "long" }) : "";

  // ── 3. Month Comparison ──────────────────────────────────────────────────
  const monthsList = [];
  let curY = y;
  let curM = m;
  for (let i = 0; i < 5; i++) {
    monthsList.push({ year: curY, month: curM, isCurrent: i === 0 });
    curM--;
    if (curM === 0) {
      curM = 12;
      curY--;
    }
  }
  const monthData = monthsList.map((entry) => {
    const totals = Store.monthTotals(entry.year, entry.month);
    const dateObj = new Date(entry.year, entry.month - 1, 1);
    const name = dateObj.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return { name, spent: totals.expenses, isCurrent: entry.isCurrent };
  });
  const maxMonthSpend = Math.max(1, ...monthData.map((d) => d.spent));

  // ── 4. Spending Heatmap ──────────────────────────────────────────────────
  const heatmapMonthName = todayDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const mStartStr = `${yStr}-${mStr}-01`;
  const mEndStr = `${yStr}-${mStr}-${String(daysInM).padStart(2, "0")}`;
  const monthExpenses = Store.dailyTotals(mStartStr, mEndStr);
  const maxDaily = Math.max(1, ...Object.values(monthExpenses));
  const firstWeekday = new Date(y, m - 1, 1).getDay();

  const heatmapCells = [];
  for (let i = 0; i < firstWeekday; i++) {
    heatmapCells.push({ key: `pre-${i}`, empty: true });
  }
  for (let d = 1; d <= daysInM; d++) {
    const dStr = `${yStr}-${mStr}-${String(d).padStart(2, "0")}`;
    const spent = monthExpenses[dStr] || 0;
    let hClass = "h0";
    if (spent > 0) {
      const ratio = spent / maxDaily;
      if (ratio <= 0.25) hClass = "h1";
      else if (ratio <= 0.5) hClass = "h2";
      else if (ratio <= 0.75) hClass = "h3";
      else hClass = "h4";
    }
    heatmapCells.push({ key: dStr, day: d, hClass, title: `${dStr}: ${Store.fmt(spent)}`, empty: false });
  }
  const remainder = heatmapCells.length % 7;
  if (remainder !== 0) {
    for (let i = 0; i < 7 - remainder; i++) {
      heatmapCells.push({ key: `post-${i}`, empty: true });
    }
  }

  // ── 5. Category SVG Donut Breakdown & Legend ─────────────────────────────
  const catMap = Store.byCategory(startDate, today);
  const catItems = Object.keys(catMap)
    .map((id) => {
      const meta = Store.CATEGORY_MAP[id] || { id, label: id, hex: "#A78BFA" };
      return { id, label: meta.label, hex: meta.hex, amount: catMap[id] || 0 };
    })
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const totalCatSpend = catItems.reduce((s, c) => s + c.amount, 0);
  let displayCats = catItems;
  if (catItems.length > 5) {
    const top4 = catItems.slice(0, 4);
    const others = catItems.slice(4);
    const otherAmt = others.reduce((s, c) => s + c.amount, 0);
    displayCats = [...top4, { id: "other", label: "Other Categories", hex: "#A78BFA", amount: otherAmt }];
  }

  const circ = 376.99;
  const donutSegments = [];
  if (totalCatSpend > 0 && displayCats.length > 0) {
    let curOffset = 0;
    displayCats.forEach((c) => {
      const dash = (c.amount / totalCatSpend) * circ;
      const rem = circ - dash;
      donutSegments.push({
        id: c.id,
        hex: c.hex,
        strokeDasharray: `${dash.toFixed(2)} ${rem.toFixed(2)}`,
        strokeDashoffset: (-curOffset).toFixed(2),
      });
      curOffset += dash;
    });
  }

  // ── 6. Smart Insights ────────────────────────────────────────────────────
  const insights = Insights.generate();

  // ── 7. Income vs Expense ─────────────────────────────────────────────────
  const inc = rangeTotals.income;
  const exp = rangeTotals.expenses;
  const maxIncExp = Math.max(inc, exp, 1);
  const incPctBar = Math.min(100, Math.round((inc / maxIncExp) * 100));
  const expPctBar = Math.min(100, Math.round((exp / maxIncExp) * 100));
  const savedPct = inc > 0 ? Math.round((net / inc) * 100) : null;

  return (
    <>
      <MeshBg />
      <TopNav activePage="analytics" />

      <main className="page">
        {/* Page header */}
        <div className="page-header slide-up">
          <div className="page-eyebrow">
            <span></span>Spending Intelligence
          </div>
          <div className="page-title-row">
            <div>
              <h1 className="page-title">Analytics</h1>
              <p className="page-sub">Visualise patterns · spot trends · spend smarter</p>
            </div>
            <div className="filter-bar" style={{ marginBottom: 0 }}>
              <button
                className={`filter-pill${currentPeriodDays === 7 ? " active" : ""}`}
                id="period7"
                onClick={() => setCurrentPeriodDays(7)}
              >
                7D
              </button>
              <button
                className={`filter-pill${currentPeriodDays === 30 ? " active" : ""}`}
                id="period30"
                onClick={() => setCurrentPeriodDays(30)}
              >
                30D
              </button>
              <button
                className={`filter-pill${currentPeriodDays === 90 ? " active" : ""}`}
                id="period90"
                onClick={() => setCurrentPeriodDays(90)}
              >
                3M
              </button>
            </div>
          </div>
        </div>

        {/* Summary stats */}
        <div className="stat-strip slide-up delay-1">
          <div className="stat-card">
            <div className="stat-icon stat-icon-red">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12l7-7 7 7" />
              </svg>
            </div>
            <div className="stat-value" id="statTotalSpent">{Store.fmt(rangeTotals.expenses)}</div>
            <div className="stat-label">Total Spent</div>
            <div
              className={spentTrendClass}
              id="statTotalSpentTrend"
              style={{ display: showSpentTrend ? undefined : "none" }}
            >
              {spentTrendText}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-green">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7 7 7-7" />
              </svg>
            </div>
            <div className="stat-value" id="statNetSaved">{(net < 0 ? "−" : "") + Store.fmt(Math.abs(net))}</div>
            <div className="stat-label">Net Saved</div>
            <div
              className={netTrendClass}
              id="statNetSavedTrend"
              style={{ display: showNetTrend ? undefined : "none" }}
            >
              {netTrendText}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-indigo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                <polyline points="17 6 23 6 23 12" />
              </svg>
            </div>
            <div className="stat-value" id="statDailyAvg">{Store.fmt(dailyAvg)}</div>
            <div className="stat-label">Daily Average</div>
            <div className="stat-trend" id="statDailyAvgTrend" style={{ display: "none" }}></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-amber">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 14.5A2.5 2.5 0 0011 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 11-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 002.5 2.5z" />
              </svg>
            </div>
            <div className="stat-value" id="statNoSpendDays">{noSpendCount}</div>
            <div className="stat-label">No-Spend Days</div>
            <div className="stat-trend trend-up" id="statNoSpendDaysTrend">
              {`${noSpendCount} of ${currentPeriodDays} days`}
            </div>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="analytics-grid">
          {/* LEFT column */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* Daily spending bar chart */}
            <section className="card slide-up delay-2">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Daily Spending Trend</h2>
                  <p className="card-sub" id="dailyChartSub">
                    {currentPeriodDays === 7
                      ? `Last 7 days · ${Store.fmt(weekSpendTotal)} this week`
                      : `Showing last 7 days of ${currentPeriodDays}D period`}
                  </p>
                </div>
                <span
                  style={{ fontFamily: "'Outfit',sans-serif", fontSize: "20px", fontWeight: 800, color: "var(--text-primary)" }}
                  id="dailyChartTotal"
                >
                  {Store.fmt(weekSpendTotal)}
                </span>
              </div>

              <div className="chart-area">
                <div className="chart-bars" id="dailyChartBars" aria-label="Daily spending bar chart">
                  {days7.map((d) => {
                    const spent = recentDaily[d] || 0;
                    const dateObj = Store.parseDate(d);
                    const dayName =
                      d === today ? "Today" : dateObj ? dateObj.toLocaleDateString("en-US", { weekday: "short" }) : d;
                    const isPeak = peakDay === d;
                    const isToday = d === today;
                    const hPct = maxDaySpend > 0 ? Math.max(4, Math.round((spent / maxDaySpend) * 100)) : 4;
                    return (
                      <div key={d} className={`bar-col ${isPeak ? "bar-col-peak" : ""} ${isToday ? "bar-col-today" : ""}`}>
                        <div className="bar-value">{spent > 0 ? Store.fmtCompact(spent) : "0"}</div>
                        <div className="bar-wrap">
                          <div className={`bar-fill ${isPeak ? "bar-fill-peak" : ""}`} style={{ height: `${hPct}%` }}></div>
                        </div>
                        <div className="bar-day">{dayName}</div>
                      </div>
                    );
                  })}
                </div>
                <div className="chart-guidelines" id="dailyChartGuidelines">
                  <div className="guide-line"><span>{Store.fmtCompact(topGuide)}</span></div>
                  <div className="guide-line"><span>{Store.fmtCompact(Math.round(topGuide * 0.66))}</span></div>
                  <div className="guide-line"><span>{Store.fmtCompact(Math.round(topGuide * 0.33))}</span></div>
                  <div className="guide-line"><span>0</span></div>
                </div>
              </div>

              <div
                id="dailyChartInsight"
                style={{
                  marginTop: "12px",
                  padding: "10px 12px",
                  background: "rgba(255,255,255,0.03)",
                  borderRadius: "10px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--indigo-light)" strokeWidth="2.5" strokeLinecap="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                  {weekSpendTotal === 0
                    ? "No spending recorded in this period yet."
                    : `${peakDayName} was your highest spend day — ${Store.fmt(maxDaySpend)}`}
                </span>
              </div>
            </section>

            {/* Month-over-month comparison */}
            <section className="card slide-up delay-3">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Month Comparison</h2>
                  <p className="card-sub">Spending vs previous months</p>
                </div>
              </div>
              <div className="compare-bars" id="monthCompareBars">
                {monthData.map((d) => {
                  const wPct = d.spent > 0 ? Math.max(4, Math.round((d.spent / maxMonthSpend) * 100)) : 2;
                  return (
                    <div key={d.name} className="compare-row">
                      <div className="compare-row-top">
                        <span className="compare-month">
                          {d.name}{" "}
                          {d.isCurrent && (
                            <span className="chip chip-red" style={{ fontSize: "10px", padding: "1px 6px", marginLeft: "4px" }}>
                              Current
                            </span>
                          )}
                        </span>
                        <span className="compare-amt">{Store.fmt(d.spent)}</span>
                      </div>
                      <div className="compare-track">
                        <div
                          className={d.isCurrent ? "compare-fill" : "compare-fill compare-fill-prev"}
                          style={{ width: `${wPct}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ marginTop: "14px", display: "flex", alignItems: "center", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "var(--gradient-primary)", display: "inline-block" }}></span>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Current month</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "rgba(255,255,255,0.15)", display: "inline-block" }}></span>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Previous months</span>
                </div>
              </div>
            </section>

            {/* Spending heatmap */}
            <section className="card slide-up delay-4">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Spending Heatmap</h2>
                  <p className="card-sub" id="heatmapSub">{`${heatmapMonthName} — daily intensity`}</p>
                </div>
              </div>
              <div className="heatmap-grid" style={{ marginBottom: "4px" }}>
                <div className="heatmap-day-label">Sun</div>
                <div className="heatmap-day-label">Mon</div>
                <div className="heatmap-day-label">Tue</div>
                <div className="heatmap-day-label">Wed</div>
                <div className="heatmap-day-label">Thu</div>
                <div className="heatmap-day-label">Fri</div>
                <div className="heatmap-day-label">Sat</div>
              </div>
              <div className="heatmap-grid" id="heatmapGrid">
                {heatmapCells.map((cell) =>
                  cell.empty ? (
                    <div key={cell.key} className="heatmap-cell h0" style={{ opacity: 0.2 }} aria-hidden="true"></div>
                  ) : (
                    <div key={cell.key} className={`heatmap-cell ${cell.hClass}`} title={cell.title}>
                      {cell.day}
                    </div>
                  )
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "10px", justifyContent: "flex-end" }}>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Less</span>
                <span style={{ width: "12px", height: "12px", borderRadius: "3px", background: "rgba(16,185,129,0.1)", display: "inline-block" }}></span>
                <span style={{ width: "12px", height: "12px", borderRadius: "3px", background: "rgba(16,185,129,0.3)", display: "inline-block" }}></span>
                <span style={{ width: "12px", height: "12px", borderRadius: "3px", background: "rgba(16,185,129,0.55)", display: "inline-block" }}></span>
                <span style={{ width: "12px", height: "12px", borderRadius: "3px", background: "rgba(16,185,129,0.8)", display: "inline-block" }}></span>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>More</span>
              </div>
            </section>
          </div>

          {/* RIGHT column */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* Category donut breakdown */}
            <section className="card slide-up delay-2">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Category Breakdown</h2>
                  <p className="card-sub" id="donutCardSub">{`Past ${currentPeriodDays} days · ${Store.fmt(totalCatSpend)} total`}</p>
                </div>
              </div>

              <div className="donut-wrap">
                <div className="donut-svg-wrap">
                  <svg className="donut-svg" id="donutSvg" width="160" height="160" viewBox="0 0 160 160">
                    <circle className="donut-track" cx="80" cy="80" r="60" strokeWidth="20" />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.id}
                        cx="80"
                        cy="80"
                        r="60"
                        fill="none"
                        stroke={seg.hex}
                        strokeWidth="20"
                        strokeDasharray={seg.strokeDasharray}
                        strokeDashoffset={seg.strokeDashoffset}
                      />
                    ))}
                  </svg>
                  <div className="donut-center-label">
                    <span className="donut-total" id="analyticsDonutTotal">{Store.fmt(totalCatSpend)}</span>
                    <span className="donut-total-sub" id="analyticsDonutSub">spent</span>
                  </div>
                </div>
              </div>

              <div className="legend-list" id="analyticsLegendList">
                {totalCatSpend === 0 || !catItems.length ? (
                  <div style={{ textAlign: "center", padding: "16px", color: "var(--text-muted)", fontSize: "12px" }}>
                    No expenses recorded in this period.
                  </div>
                ) : (
                  displayCats.map((c) => {
                    const pct = Math.round((c.amount / totalCatSpend) * 100);
                    return (
                      <div key={c.id} className="legend-row">
                        <span className="legend-dot" style={{ background: c.hex }}></span>
                        <span className="legend-name">{c.label}</span>
                        <div className="legend-bar-wrap">
                          <div className="legend-bar-fill" style={{ width: `${pct}%`, background: c.hex }}></div>
                        </div>
                        <span className="legend-pct">{pct}%</span>
                        <span className="legend-amt">{Store.fmt(c.amount)}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* AI Insights */}
            <section className="card slide-up delay-3">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Smart Insights</h2>
                  <p className="card-sub">Powered by spending patterns</p>
                </div>
                <span className="chip chip-green">✦ AI</span>
              </div>
              <div className="insight-list" id="analyticsInsightList">
                {!insights.length ? (
                  <div style={{ textAlign: "center", padding: "16px", color: "var(--text-muted)", fontSize: "12px" }}>
                    Log more transactions to reveal tailored AI spending patterns and recommendations! ✦
                  </div>
                ) : (
                  insights.map((item) => {
                    const iconBg =
                      item.severity === "warn"
                        ? "rgba(248,113,113,0.15)"
                        : item.severity === "good"
                        ? "rgba(16,185,129,0.15)"
                        : "rgba(99,102,241,0.15)";
                    return (
                      <div key={item.id} className="insight-item">
                        <div className="insight-icon" style={{ background: iconBg }}>
                          {item.icon || "💡"}
                        </div>
                        <div className="insight-body">
                          <div className="insight-title">{item.title}</div>
                          <div className="insight-desc">{item.desc}</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Income vs Expense */}
            <section className="card slide-up delay-4">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Income vs Expense</h2>
                  <p className="card-sub" id="incExpCardSub">{`Past ${currentPeriodDays} Days`}</p>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                    <span style={{ fontSize: "13px", color: "var(--emerald-light)", fontWeight: 600 }}>Income</span>
                    <span style={{ fontSize: "14px", fontWeight: 800, color: "var(--emerald-light)" }} id="incVal">
                      {Store.fmt(inc)}
                    </span>
                  </div>
                  <div className="budget-track" style={{ height: "8px" }}>
                    <div
                      className="budget-fill"
                      id="incBar"
                      style={{
                        width: `${incPctBar}%`,
                        background: "linear-gradient(90deg,var(--emerald),var(--emerald-light))",
                      }}
                    ></div>
                  </div>
                </div>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                    <span style={{ fontSize: "13px", color: "var(--red)", fontWeight: 600 }}>Expenses</span>
                    <span style={{ fontSize: "14px", fontWeight: 800, color: "var(--red)" }} id="expVal">
                      {Store.fmt(exp)}
                    </span>
                  </div>
                  <div className="budget-track" style={{ height: "8px" }}>
                    <div
                      className="budget-fill"
                      id="expBar"
                      style={{
                        width: `${expPctBar}%`,
                        background: "linear-gradient(90deg,#F87171,#EF4444)",
                      }}
                    ></div>
                  </div>
                </div>
                <div style={{ height: "1px", background: "rgba(255,255,255,0.07)" }}></div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "13px", color: "var(--text-secondary)" }}>Net Savings</span>
                  <span
                    style={{
                      fontFamily: "'Outfit',sans-serif",
                      fontSize: "18px",
                      fontWeight: 800,
                      background: "var(--gradient-primary)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                      backgroundClip: "text",
                    }}
                    id="netSavingsVal"
                  >
                    {(net < 0 ? "−" : "") + Store.fmt(Math.abs(net))}
                  </span>
                </div>
                <div
                  id="netSavingsFooter"
                  style={{
                    fontSize: "12px",
                    color: "var(--text-muted)",
                    textAlign: "center",
                    padding: "8px",
                    background: "rgba(255,255,255,0.03)",
                    borderRadius: "10px",
                  }}
                >
                  {inc > 0 ? (
                    savedPct >= 0 ? (
                      <>
                        💰 You saved <strong style={{ color: "var(--emerald-light)" }}>{`${savedPct}%`}</strong> of your total income this period
                      </>
                    ) : (
                      <>
                        ⚠️ Spending exceeded income by <strong style={{ color: "var(--red)" }}>{Store.fmt(Math.abs(net))}</strong> this period
                      </>
                    )
                  ) : (
                    <>
                      Total expenses logged: <strong>{Store.fmt(exp)}</strong>
                    </>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      <BottomNav activePage="analytics" />
    </>
  );
}
