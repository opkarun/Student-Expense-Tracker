import { useState, useEffect, useRef } from "react";
import { TopNav } from "../components/TopNav";
import { BottomNav } from "../components/BottomNav";
import { MeshBg } from "../components/MeshBg";
import { useRouter, useStore, useUI } from "../context/hooks";

const COLOR_PALETTE = [
  {
    glow: "rgba(16,185,129,0.2)",
    iconClass: "goal-icon-green",
    fillGrad: "linear-gradient(90deg,var(--emerald),var(--indigo-light))",
    badgeColor: "var(--emerald-light)",
  },
  {
    glow: "rgba(99,102,241,0.2)",
    iconClass: "goal-icon-indigo",
    fillGrad: "linear-gradient(90deg,var(--indigo),var(--purple))",
    badgeColor: "var(--indigo-light)",
  },
  {
    glow: "rgba(245,158,11,0.18)",
    iconClass: "goal-icon-amber",
    fillGrad: "linear-gradient(90deg,#F59E0B,#FCD34D)",
    badgeColor: "#FCD34D",
  },
  {
    glow: "rgba(167,139,250,0.18)",
    iconClass: "goal-icon-purple",
    fillGrad: "linear-gradient(90deg,var(--purple),var(--indigo-light))",
    badgeColor: "var(--purple)",
  },
];

export function GoalsPage() {
  const { hash } = useRouter();
  const { Store, goals } = useStore();
  const { toast, promptAmount, confirm } = useUI();

  const [selectedGoalId, setSelectedGoalId] = useState(null);
  const [formOpen, setFormOpen] = useState(() => hash === "#add");
  const [editingGoalId, setEditingGoalId] = useState("");
  const [editingGoalName, setEditingGoalName] = useState("");

  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalSaved, setGoalSaved] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalIcon, setGoalIcon] = useState("🎯");

  const formCardRef = useRef(null);
  const nameInputRef = useRef(null);

  const activeGoals = goals.filter((g) => !g.completedAt && g.saved < g.target);
  const completedGoals = goals.filter((g) => g.completedAt || g.saved >= g.target);

  const resolvedSelectedId =
    selectedGoalId && goals.some((g) => g.id === selectedGoalId)
      ? selectedGoalId
      : activeGoals.length
      ? activeGoals[0].id
      : completedGoals.length
      ? completedGoals[0].id
      : null;

  const resetGoalForm = () => {
    setEditingGoalId("");
    setEditingGoalName("");
    setGoalName("");
    setGoalTarget("");
    setGoalSaved("");
    setGoalDeadline("");
    setGoalIcon("🎯");
  };

  const openNewGoalForm = (e) => {
    if (e) e.preventDefault();
    resetGoalForm();
    setFormOpen(true);
    window.setTimeout(() => {
      if (formCardRef.current) formCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      if (nameInputRef.current) nameInputRef.current.focus();
    }, 30);
  };

  const openEditGoalForm = (goal) => {
    setEditingGoalId(goal.id);
    setEditingGoalName(goal.name || "");
    setGoalName(goal.name || "");
    setGoalTarget(Store.fromMinor(goal.target).toFixed(2));
    setGoalSaved(Store.fromMinor(goal.saved).toFixed(2));
    setGoalDeadline(goal.deadline || "");
    setGoalIcon(goal.emoji || "🎯");
    setFormOpen(true);
    window.setTimeout(() => {
      if (formCardRef.current) formCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      if (nameInputRef.current) nameInputRef.current.focus();
    }, 30);
  };

  useEffect(() => {
    if (hash === "#add") {
      const t = window.setTimeout(() => {
        if (formCardRef.current) formCardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
        if (nameInputRef.current) nameInputRef.current.focus();
      }, 30);
      return () => window.clearTimeout(t);
    }
  }, [hash]);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === "#add") {
        openNewGoalForm();
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Calculations ─────────────────────────────────────────────────────────
  const totalSavedMinor = goals.reduce((s, g) => s + (g.saved || 0), 0);
  const totalTargetMinor = goals.reduce((s, g) => s + (g.target || 0), 0);
  const overallPct = totalTargetMinor > 0 ? Math.min(100, Math.round((totalSavedMinor / totalTargetMinor) * 100)) : 0;

  const now = new Date();
  const onTrackCount = activeGoals.filter((g) => {
    if (!g.deadline) return true;
    const dObj = Store.parseDate(g.deadline);
    return dObj && dObj - now >= 0;
  }).length;

  const today = Store.todayStr();
  const [ty, tm] = today.split("-");
  const monthPrefix = `${ty}-${tm}`;
  let thisMonthSaved = 0;
  for (const g of goals) {
    if (Array.isArray(g.contributions)) {
      for (const c of g.contributions) {
        if (c.date && c.date.startsWith(monthPrefix)) {
          thisMonthSaved += c.amount || 0;
        }
      }
    }
  }

  const goalsWithDeadline = activeGoals
    .filter((g) => g.deadline)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const nextDeadlineGoal = goalsWithDeadline[0] || null;
  const nextDeadlineShort = nextDeadlineGoal
    ? Store.parseDate(nextDeadlineGoal.deadline)?.toLocaleDateString("en-US", { month: "short", year: "2-digit" }) ||
      nextDeadlineGoal.deadline
    : "—";

  let totalMonthlyNeeded = 0;
  for (const g of activeGoals) {
    const rem = Math.max(0, g.target - g.saved);
    if (rem > 0 && g.deadline) {
      const d = Store.parseDate(g.deadline);
      if (d && d > now) {
        const monthsLeft = Math.max(1, (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth()));
        totalMonthlyNeeded += Math.round(rem / monthsLeft);
      } else {
        totalMonthlyNeeded += rem;
      }
    }
  }

  const heroEmoji = overallPct >= 100 ? "🎉" : overallPct >= 75 ? "🚀" : overallPct >= 50 ? "🏆" : "🎯";
  const sym = Store.currencySymbol();

  // Selected goal milestones
  const selectedGoal = goals.find((g) => g.id === resolvedSelectedId) || goals[0] || null;
  const milestones = selectedGoal
    ? (() => {
        const m25 = Math.round(selectedGoal.target * 0.25);
        const m50 = Math.round(selectedGoal.target * 0.5);
        const m75 = Math.round(selectedGoal.target * 0.75);
        const m100 = selectedGoal.target;
        const raw = [
          { label: `25% milestone — ${Store.fmt(m25)}`, target: m25 },
          { label: `50% milestone — ${Store.fmt(m50)}`, target: m50 },
          { label: `75% milestone — ${Store.fmt(m75)}`, target: m75 },
          { label: `Goal complete! — ${Store.fmt(m100)} 🎉`, target: m100 },
        ];
        let firstFutureFound = false;
        return raw.map((m) => {
          if (selectedGoal.saved >= m.target) {
            return { ...m, dotClass: "milestone-dot-done", symbol: "✓", dateText: "Achieved!" };
          }
          if (!firstFutureFound) {
            firstFutureFound = true;
            return {
              ...m,
              dotClass: "milestone-dot-active",
              symbol: "→",
              dateText: `Needs ${Store.fmt(m.target - selectedGoal.saved)} more`,
            };
          }
          return { ...m, dotClass: "milestone-dot-future", symbol: "○", dateText: "Pending target" };
        });
      })()
    : [];

  // Smart Saving Tips
  const tips = [];
  const closeGoal = activeGoals.find((g) => {
    const p = (g.saved / (g.target || 1)) * 100;
    return p >= 75 && p < 100;
  });
  if (closeGoal) {
    const rem = Store.fmt(closeGoal.target - closeGoal.saved);
    tips.push({
      key: "close",
      icon: "🚀",
      title: `Almost there on ${closeGoal.name}!`,
      msg: (
        <>
          Only <strong>{rem}</strong> left to hit your goal. Skip one takeout or movie this week to finish it!
        </>
      ),
      style: undefined,
    });
  }
  const deadlineTipGoal = activeGoals.find((g) => g.deadline);
  if (deadlineTipGoal) {
    const d = Store.parseDate(deadlineTipGoal.deadline);
    if (d && d > now) {
      const months = Math.max(1, (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth()));
      const rem = Math.max(0, deadlineTipGoal.target - deadlineTipGoal.saved);
      const monthly = Store.fmt(Math.round(rem / months));
      tips.push({
        key: "deadline",
        icon: "📅",
        title: "Automate your savings",
        msg: (
          <>
            Set aside <strong>{monthly}/month</strong> to hit your {deadlineTipGoal.name} deadline by{" "}
            {deadlineTipGoal.deadline}.
          </>
        ),
        style: { background: "rgba(99,102,241,0.08)", borderColor: "rgba(99,102,241,0.2)" },
      });
    }
  }
  tips.push({
    key: "default",
    icon: "⚡",
    title: "Pay yourself first",
    msg: "Transfer your monthly goal savings as soon as you receive your monthly allowance/income before spending.",
    style: { background: "rgba(245,158,11,0.08)", borderColor: "rgba(245,158,11,0.2)" },
  });

  // Save / Delete handlers
  const handleSaveGoal = () => {
    const name = goalName.trim();
    const targetClean = goalTarget.replace(/,/g, "").trim();
    const targetMajor = parseFloat(targetClean);
    if (!name || isNaN(targetMajor) || targetMajor <= 0) return;

    const targetMinor = Store.toMinor(targetClean);
    const savedClean = goalSaved.replace(/,/g, "").trim();
    const savedMajor = parseFloat(savedClean) || 0;
    const savedMinor = Store.toMinor(Math.max(0, savedMajor));
    const deadline = goalDeadline || null;
    const emoji = goalIcon.trim() || "🎯";

    if (editingGoalId) {
      const res = Store.updateGoal(editingGoalId, {
        name,
        target: targetMinor,
        saved: savedMinor,
        deadline,
        emoji,
      });
      if (res.ok) {
        toast(`Updated "${name}"!`, { type: "success" });
        resetGoalForm();
        setFormOpen(false);
      } else {
        toast(res.message || "Failed to update goal", { type: "error" });
      }
    } else {
      const res = Store.addGoal({
        name,
        target: targetMinor,
        saved: savedMinor,
        deadline,
        emoji,
      });
      if (res.ok) {
        toast(`Goal "${name}" created! 🎯`, { type: "success" });
        setSelectedGoalId(res.goal.id);
        resetGoalForm();
        setFormOpen(false);
      } else {
        toast(res.message || "Failed to create goal", { type: "error" });
      }
    }
  };

  const handleDeleteGoal = async () => {
    if (!editingGoalId) return;
    const goal = Store.getGoalById(editingGoalId);
    const name = goal ? goal.name : "this goal";

    const confirmed = await confirm({
      title: "Delete Goal?",
      message: `Are you sure you want to delete "${name}"? This action cannot be undone.`,
      confirmText: "Delete",
      danger: true,
    });

    if (confirmed) {
      Store.removeGoal(editingGoalId);
      toast(`Goal "${name}" deleted`, { type: "info" });
      resetGoalForm();
      setFormOpen(false);
    }
  };

  return (
    <>
      <MeshBg />
      <TopNav activePage="goals" />

      <main className="page">
        {/* Page header */}
        <div className="page-header slide-up">
          <div className="page-eyebrow">
            <span></span>Savings Tracker
          </div>
          <div className="page-title-row">
            <div>
              <h1 className="page-title">Goals</h1>
              <p className="page-sub" id="goalsPageSub">
                {`${activeGoals.length} active goal${activeGoals.length === 1 ? "" : "s"} · ${Store.fmt(totalSavedMinor)} total saved across all`}
              </p>
            </div>
            <button
              className="btn-primary-sm"
              id="addGoalBtn"
              style={{ flex: 0, whiteSpace: "nowrap", padding: "10px 16px" }}
              onClick={openNewGoalForm}
            >
              + New Goal
            </button>
          </div>
        </div>

        {/* Goals summary strip */}
        <div className="goals-summary slide-up delay-1">
          <div className="stat-card">
            <div className="stat-icon stat-icon-green">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
            <div className="stat-value" id="statActiveGoals">{activeGoals.length}</div>
            <div className="stat-label">Active Goals</div>
            <div className="stat-trend trend-up" id="statActiveGoalsTrend">{`${onTrackCount} on track 🎯`}</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-indigo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7 7 7-7" />
              </svg>
            </div>
            <div className="stat-value" id="statTotalSaved">{Store.fmtCompact(totalSavedMinor)}</div>
            <div className="stat-label">Total Saved</div>
            <div className="stat-trend trend-up" id="statTotalSavedTrend">
              {thisMonthSaved > 0 ? `↑ ${Store.fmt(thisMonthSaved)} this month` : "All time total"}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-amber">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
            </div>
            <div className="stat-value" id="statNextDeadline">{nextDeadlineShort}</div>
            <div className="stat-label">Next Deadline</div>
            <div className="stat-trend trend-up" id="statNextDeadlineGoal">
              {nextDeadlineGoal ? nextDeadlineGoal.name : "No deadlines set"}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-red">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 3h12" />
                <path d="M6 8h12" />
                <path d="m6 13 8.5 8" />
                <path d="M6 13h3" />
                <path d="M9 13c6.667 0 6.667-10 0-10" />
              </svg>
            </div>
            <div className="stat-value" id="statMonthlySaving">{Store.fmt(totalMonthlyNeeded)}</div>
            <div className="stat-label">Monthly Target</div>
            <div className="stat-trend trend-up" id="statMonthlySavingSub">
              {totalMonthlyNeeded > 0 ? "monthly saving to hit deadlines" : "all goals funded or ongoing"}
            </div>
          </div>
        </div>

        {/* Overall progress hero */}
        <div className="goals-hero slide-up delay-2" id="goalsHeroSection">
          <div className="goals-hero-emoji" id="goalsHeroEmoji">{heroEmoji}</div>
          <div className="goals-hero-title" id="goalsHeroTitle">
            {goals.length === 0 ? "Set your first savings goal!" : `You're ${overallPct}% to all your goals!`}
          </div>
          <div className="goals-hero-sub" id="goalsHeroSub">
            {goals.length === 0
              ? "Create targets for a laptop, trip, emergency fund, or gadgets."
              : `${Store.fmt(totalSavedMinor)} saved out of ${Store.fmt(totalTargetMinor)} target across ${goals.length} goal${goals.length === 1 ? "" : "s"}.`}
          </div>
          <div className="goals-hero-overall">
            <div className="goals-hero-overall-row">
              <span className="goals-hero-overall-label">Overall progress</span>
              <span className="goals-hero-overall-val" id="goalsHeroOverallVal">{`${overallPct}%`}</span>
            </div>
            <div className="goals-hero-track">
              <div className="goals-hero-fill" id="goalsHeroOverallFill" style={{ width: `${overallPct}%` }}></div>
            </div>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="two-col-layout">
          {/* LEFT — Goal cards */}
          <div className="goal-grid slide-up delay-3" id="goalsGrid">
            {activeGoals.length === 0 ? (
              <div className="goal-item" style={{ gridColumn: "1 / -1" }}>
                <div style={{ textAlign: "center", padding: "24px 16px" }}>
                  <div style={{ fontSize: "36px", marginBottom: "8px" }}>🎯</div>
                  <div style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)", marginBottom: "4px" }}>
                    No active goals
                  </div>
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "16px" }}>
                    Click below to set your first target!
                  </p>
                </div>
              </div>
            ) : (
              activeGoals.map((goal, idx) => {
                const p = COLOR_PALETTE[idx % COLOR_PALETTE.length];
                const pct = Math.min(100, Math.max(0, Math.round((goal.saved / (goal.target || 1)) * 100)));
                const remMinor = Math.max(0, goal.target - goal.saved);

                let timelineText = "🗓 Ongoing target";
                if (goal.deadline) {
                  const d = Store.parseDate(goal.deadline);
                  const daysLeft = Math.ceil((d - now) / (1000 * 60 * 60 * 24));
                  if (daysLeft < 0) timelineText = `⚠️ Target passed (${goal.deadline})`;
                  else if (daysLeft === 0) timelineText = "🗓 Due today!";
                  else timelineText = `🗓 ${daysLeft} days left (${goal.deadline})`;
                }

                const contributeLabel =
                  remMinor > 0 && pct >= 85 ? `+ Add ${Store.fmt(remMinor)} to complete!` : "+ Add Savings";

                return (
                  <div
                    key={goal.id}
                    className="goal-item"
                    style={goal.id === resolvedSelectedId ? { borderColor: "rgba(99,102,241,0.5)" } : undefined}
                    onClick={(e) => {
                      if (e.target.closest("button")) return;
                      setSelectedGoalId(goal.id);
                    }}
                  >
                    <div
                      className="goal-glow"
                      style={{ background: `radial-gradient(circle, ${p.glow}, transparent 70%)` }}
                    ></div>
                    <div className="goal-item-header">
                      <div className={`goal-icon ${p.iconClass}`}>{goal.emoji || "🎯"}</div>
                      <div className="goal-info">
                        <div className="goal-name">{goal.name}</div>
                        <div className="goal-timeline">{timelineText}</div>
                      </div>
                      <span className="goal-pct-badge" style={{ color: p.badgeColor }}>{`${pct}%`}</span>
                    </div>
                    <div className="goal-amounts">
                      <div className="goal-amt-item">
                        <span className="goal-amt-val">{Store.fmt(goal.saved)}</span>
                        <span className="goal-amt-lbl">Saved</span>
                      </div>
                      <div className="goal-amt-item">
                        <span className="goal-amt-val" style={{ color: "var(--text-muted)" }}>
                          {Store.fmt(remMinor)}
                        </span>
                        <span className="goal-amt-lbl">Remaining</span>
                      </div>
                      <div className="goal-amt-item">
                        <span className="goal-amt-val">{Store.fmt(goal.target)}</span>
                        <span className="goal-amt-lbl">Target</span>
                      </div>
                    </div>
                    <div className="goal-track">
                      <div className="goal-fill" style={{ width: `${pct}%`, background: p.fillGrad }}></div>
                    </div>
                    <div className="goal-actions">
                      <button
                        className="btn-goal-contribute"
                        data-goal-id={goal.id}
                        onClick={async (e) => {
                          e.stopPropagation();
                          const minor = await promptAmount({
                            title: `Add to ${goal.name}`,
                            label: "Contribution amount",
                            hint: `Target: ${Store.fmt(goal.target)} · Saved: ${Store.fmt(goal.saved)}`,
                            btnLabel: "Contribute",
                          });
                          if (minor && minor > 0) {
                            const res = Store.addContribution(goal.id, minor);
                            if (!res.ok) {
                              toast(res.message || "Could not update this goal. Please try again.", { type: "error" });
                              return;
                            }
                            if (res.completed) {
                              toast(`🎉 Goal "${goal.name}" completed! Fantastic job!`, { type: "success" });
                            } else {
                              toast(`Added ${Store.fmt(minor)} to ${goal.name}! 🎯`, { type: "success" });
                            }
                          }
                        }}
                      >
                        {contributeLabel}
                      </button>
                      <button
                        className="btn-goal-edit"
                        data-edit-goal-id={goal.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditGoalForm(goal);
                        }}
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            {/* Add new goal card */}
            <div className="goal-add-card" id="addGoalCard" onClick={openNewGoalForm}>
              <div className="goal-add-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </div>
              <div className="goal-add-label">Create a New Goal</div>
              <div className="goal-add-sub">Set a target, add a deadline &amp; start saving</div>
            </div>
          </div>

          {/* RIGHT — sidebar */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section
              ref={formCardRef}
              className="add-form-card slide-up delay-2"
              id="addGoalFormCard"
              style={{
                display: formOpen ? "block" : "none",
                borderColor: "rgba(99,102,241,0.25)",
              }}
            >
              <input type="hidden" id="editingGoalId" value={editingGoalId} />
              <div className="form-title" id="goalFormTitle">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
                <span id="goalFormHeading">
                  {editingGoalId ? `Edit Goal: ${editingGoalName}` : "New Savings Goal"}
                </span>
              </div>
              <div className="form-grid">
                <div className="form-group" style={{ gridColumn: "1/-1" }}>
                  <label className="form-label" htmlFor="goalName">Goal Name</label>
                  <input
                    ref={nameInputRef}
                    className="form-control"
                    id="goalName"
                    type="text"
                    placeholder="e.g. New Smartphone"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="goalTarget">
                    Target Amount (<span data-currency-symbol>{sym}</span>)
                  </label>
                  <input
                    className="form-control"
                    id="goalTarget"
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="goalSaved">
                    Already Saved (<span data-currency-symbol>{sym}</span>)
                  </label>
                  <input
                    className="form-control"
                    id="goalSaved"
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={goalSaved}
                    onChange={(e) => setGoalSaved(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="goalDeadline">Target Date</label>
                  <input
                    className="form-control"
                    id="goalDeadline"
                    type="date"
                    value={goalDeadline}
                    onChange={(e) => setGoalDeadline(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="goalIcon">Icon / Emoji</label>
                  <input
                    className="form-control"
                    id="goalIcon"
                    type="text"
                    placeholder="🎯"
                    maxLength={2}
                    value={goalIcon}
                    onChange={(e) => setGoalIcon(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-actions" style={{ marginTop: "14px", display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  className="btn-ghost-sm"
                  id="deleteGoalBtn"
                  type="button"
                  style={{
                    display: editingGoalId ? "block" : "none",
                    color: "#F87171",
                    marginRight: "auto",
                  }}
                  onClick={handleDeleteGoal}
                >
                  Delete Goal
                </button>
                <button
                  className="btn-ghost-sm"
                  id="cancelGoalBtn"
                  type="button"
                  onClick={() => {
                    resetGoalForm();
                    setFormOpen(false);
                  }}
                >
                  Cancel
                </button>
                <button className="btn-primary-sm" id="saveGoalBtn" type="button" onClick={handleSaveGoal}>
                  {editingGoalId ? "Save Changes" : "Create Goal"}
                </button>
              </div>
            </section>

            {/* Milestones timeline */}
            <section className="card slide-up delay-3" id="milestonesSection">
              <div className="card-head">
                <div>
                  <h2 className="card-title" id="milestoneCardTitle">
                    {selectedGoal ? `${selectedGoal.emoji || "🎯"} ${selectedGoal.name} Milestones` : "🎯 Goal Milestones"}
                  </h2>
                  <p className="card-sub" id="milestoneCardSub">
                    {selectedGoal
                      ? `${Store.fmt(selectedGoal.saved)} saved · ${Store.fmt(selectedGoal.target)} target`
                      : "No goals created yet"}
                  </p>
                </div>
              </div>
              <div className="milestone-list" id="milestoneList">
                {!selectedGoal ? (
                  <div style={{ textAlign: "center", padding: "20px", color: "var(--text-muted)", fontSize: "12px" }}>
                    Create a goal to view savings milestones.
                  </div>
                ) : (
                  milestones.map((m) => (
                    <div key={m.label} className="milestone-item">
                      <div className={`milestone-dot ${m.dotClass}`}>{m.symbol}</div>
                      <div className="milestone-content">
                        <div className="milestone-title">{m.label}</div>
                        <div className="milestone-date">{m.dateText}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Smart saving tips */}
            <section className="card slide-up delay-4" id="goalTipsSection">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Smart Saving Tips</h2>
                  <p className="card-sub">Tailored to your goals</p>
                </div>
              </div>
              <div id="goalTipsContainer" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {tips.slice(0, 3).map((t) => (
                  <div key={t.key} className="tip-banner" style={t.style}>
                    <div className="tip-banner-icon">{t.icon}</div>
                    <div className="tip-banner-body">
                      <div className="tip-banner-title">{t.title}</div>
                      <p className="tip-banner-msg">{t.msg}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Completed goals */}
            <section className="card slide-up delay-5" id="completedGoalsSection">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Completed Goals 🏅</h2>
                  <p className="card-sub" id="completedGoalsSub">
                    {`${completedGoals.length} goal${completedGoals.length === 1 ? "" : "s"} achieved`}
                  </p>
                </div>
              </div>
              <div id="completedGoalsList" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {completedGoals.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "16px", color: "var(--text-muted)", fontSize: "12px" }}>
                    Completed goals will appear here as badges of honor! 🏅
                  </div>
                ) : (
                  completedGoals.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        padding: "10px 14px",
                        background: "rgba(16,185,129,0.05)",
                        border: "1px solid rgba(16,185,129,0.15)",
                        borderRadius: "12px",
                      }}
                    >
                      <span style={{ fontSize: "22px" }}>{g.emoji || "🎯"}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {g.name}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {`Completed ${g.completedAt || "recently"} · ${Store.fmt(g.target)}`}
                        </div>
                      </div>
                      <span className="chip chip-green" style={{ fontSize: "11px", flexShrink: 0 }}>
                        Done ✓
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      <BottomNav activePage="goals" />
    </>
  );
}
