import { useState, useEffect, useRef } from "react";
import { BgScene } from "../components/BgScene";
import { useAuth, useRouter, useStore, useUI } from "../context/hooks";
import { Store } from "../utils/store";

const EMOJI_OPTIONS = ["💻", "🛡️", "✈️", "🎧", "📱", "📚", "🏍️", "🎓", "🎁", "🏠", "🎮", "💰"];
const LIVING_OPTIONS = [
  { value: "hostel", icon: "🏢", title: "Hostel", sub: "Campus living" },
  { value: "pg", icon: "🏠", title: "PG / Rent", sub: "Rented flat/room" },
  { value: "home", icon: "🏡", title: "Home", sub: "With family" },
];

export function OnboardingPage() {
  const { session, isLoggedIn } = useAuth();
  const { search, hash, navigate } = useRouter();
  const { profile: existingProfile } = useStore();
  const { toast } = useUI();

  const isGuest = Boolean(session?.guest);
  const isEditMode = new URLSearchParams(search).get("edit") === "1";
  const totalSteps = isEditMode ? 3 : 4;
  const DRAFT_KEY = `spendsmart.onboarding.draft.${session?.userId || "guest"}`;

  const getInitialData = () => {
    let data = null;
    if (isEditMode && existingProfile) {
      const catBudgets = {};
      if (existingProfile.categoryBudgets) {
        Object.keys(existingProfile.categoryBudgets).forEach((cid) => {
          catBudgets[cid] = String(Store.fromMinor(existingProfile.categoryBudgets[cid]) || 0);
        });
      }
      data = {
        displayName: existingProfile.name || "",
        college: existingProfile.college || "",
        course: existingProfile.course || "",
        living: existingProfile.living || "hostel",
        currency: existingProfile.currency || "INR",
        monthlyIncome: existingProfile.monthlyIncome ? String(Store.fromMinor(existingProfile.monthlyIncome)) : "",
        incomeSources: existingProfile.incomeSources || [],
        monthlyBudget: existingProfile.monthlyBudget ? String(Store.fromMinor(existingProfile.monthlyBudget)) : "",
        categoryBudgets: catBudgets,
      };
    } else {
      try {
        const saved = sessionStorage.getItem(DRAFT_KEY);
        if (saved) data = JSON.parse(saved);
      } catch {
        /* ignore */
      }
      if (!data) {
        data = {
          displayName: session?.name || (isGuest ? "Guest" : ""),
          college: "",
          course: "",
          living: "hostel",
          currency: "INR",
          monthlyIncome: "",
          incomeSources: [],
          monthlyBudget: "",
          categoryBudgets: {},
        };
      }
    }
    return data;
  };

  const [initData] = useState(() => getInitialData());

  const initialStep = hash === "#budget" || (isEditMode && hash.includes("budget")) ? 3 : 1;
  const [currentStep, setCurrentStep] = useState(initialStep);

  // Step 1
  const [displayName, setDisplayName] = useState(initData.displayName || "");
  const [college, setCollege] = useState(initData.college || "");
  const [course, setCourse] = useState(initData.course || "");
  const [selectedLiving, setSelectedLiving] = useState(initData.living || "hostel");
  const [displayNameErr, setDisplayNameErr] = useState("");
  const [livingErr, setLivingErr] = useState("");

  // Step 2
  const [currency, setCurrency] = useState(initData.currency || "INR");
  const [monthlyIncome, setMonthlyIncome] = useState(initData.monthlyIncome != null ? String(initData.monthlyIncome) : "");
  const [incomeSources, setIncomeSources] = useState(initData.incomeSources || []);
  const [monthlyBudget, setMonthlyBudget] = useState(initData.monthlyBudget != null ? String(initData.monthlyBudget) : "");
  const [monthlyBudgetErr, setMonthlyBudgetErr] = useState("");

  // Step 3
  const [catBudgets, setCatBudgets] = useState(() => {
    const map = {};
    Store.CATEGORIES.forEach((c) => {
      const v = initData.categoryBudgets && initData.categoryBudgets[c.id];
      map[c.id] = v !== undefined && v !== "" ? String(v) : "";
    });
    return map;
  });

  // Step 4
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [selectedEmoji, setSelectedEmoji] = useState("💻");
  const [chkSampleData, setChkSampleData] = useState(false);
  const [goalNameErr, setGoalNameErr] = useState("");
  const [goalTargetErr, setGoalTargetErr] = useState("");
  const [goalDateErr, setGoalDateErr] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const displayNameRef = useRef(null);
  const budgetRef = useRef(null);
  const catGridRef = useRef(null);
  const goalNameRef = useRef(null);
  const goalTargetRef = useRef(null);
  const goalDeadlineRef = useRef(null);
  const allocErrRef = useRef(null);

  useEffect(() => {
    if (!isLoggedIn) {
      navigate("login.html", { replace: true });
      return;
    }
    if (!isEditMode && existingProfile && existingProfile.onboarded && !showSuccess) {
      navigate("index.html", { replace: true });
    }
  }, [isLoggedIn, isEditMode, existingProfile, showSuccess, navigate]);

  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash;
      if (h === "#budget" || (isEditMode && h.includes("budget"))) {
        setCurrentStep(3);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [isEditMode]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (currentStep === 1 && displayNameRef.current) displayNameRef.current.focus();
      else if (currentStep === 2 && budgetRef.current) budgetRef.current.focus();
      else if (currentStep === 3 && catGridRef.current) {
        const first = catGridRef.current.querySelector("input");
        if (first) first.focus();
      } else if (currentStep === 4 && goalNameRef.current) goalNameRef.current.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [currentStep]);

  const saveDraft = (overrides = {}) => {
    if (isEditMode) return;
    const nextCat = overrides.catBudgets || catBudgets;
    const numericCats = {};
    Object.keys(nextCat).forEach((cid) => {
      numericCats[cid] = parseFloat(nextCat[cid]) || 0;
    });

    const incVal = overrides.monthlyIncome !== undefined ? overrides.monthlyIncome : monthlyIncome;
    const budVal = overrides.monthlyBudget !== undefined ? overrides.monthlyBudget : monthlyBudget;

    const draft = {
      displayName: (overrides.displayName !== undefined ? overrides.displayName : displayName).trim(),
      college: (overrides.college !== undefined ? overrides.college : college).trim(),
      course: (overrides.course !== undefined ? overrides.course : course).trim(),
      living: overrides.living !== undefined ? overrides.living : selectedLiving,
      currency: overrides.currency !== undefined ? overrides.currency : currency,
      monthlyIncome: incVal ? parseFloat(incVal) : "",
      incomeSources: overrides.incomeSources !== undefined ? overrides.incomeSources : incomeSources,
      monthlyBudget: budVal ? parseFloat(budVal) : "",
      categoryBudgets: numericCats,
    };
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* ignore */
    }
  };

  const sym = currency === "INR" ? "₹" : currency === "USD" ? "$" : currency === "EUR" ? "€" : "£";
  const totalBudgetVal = parseFloat((monthlyBudget || "").replace(/,/g, "")) || 0;
  const allocatedVal = Object.values(catBudgets).reduce((sum, v) => sum + (parseFloat(v) || 0), 0);
  const allocPct = totalBudgetVal > 0 ? Math.round((allocatedVal / totalBudgetVal) * 100) : 0;
  const isOverAllocated = allocatedVal > totalBudgetVal;

  const applyDefaultSplit = () => {
    const split = Store.DEFAULT_SPLITS[selectedLiving] || Store.DEFAULT_SPLITS.hostel;
    const next = {};
    Store.CATEGORIES.forEach((cat) => {
      const pct = split[cat.id] || 0;
      next[cat.id] = String(Math.round(totalBudgetVal * (pct / 100)));
    });
    setCatBudgets(next);
    saveDraft({ catBudgets: next });
  };

  const validateStep = (step) => {
    if (step === 1) {
      let valid = true;
      const cleanName = displayName.trim();
      if (!cleanName || cleanName.length < 2 || cleanName.length > 50) {
        setDisplayNameErr("Please enter a name between 2 and 50 characters.");
        if (displayNameRef.current) displayNameRef.current.focus();
        valid = false;
      } else {
        setDisplayNameErr("");
      }
      if (!selectedLiving) {
        setLivingErr("Please select your living situation.");
        valid = false;
      } else {
        setLivingErr("");
      }
      return valid;
    }

    if (step === 2) {
      let valid = true;
      const budget = parseFloat((monthlyBudget || "").replace(/,/g, ""));
      if (isNaN(budget) || budget <= 0) {
        setMonthlyBudgetErr("Please enter a valid monthly spending budget greater than 0.");
        if (budgetRef.current) budgetRef.current.focus();
        valid = false;
      } else if (budget > 10000000) {
        setMonthlyBudgetErr("Budget amount is too large (max 10,000,000).");
        if (budgetRef.current) budgetRef.current.focus();
        valid = false;
      } else {
        setMonthlyBudgetErr("");
      }
      return valid;
    }

    if (step === 3) {
      if (isOverAllocated) {
        if (allocErrRef.current) allocErrRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return false;
      }
      return true;
    }

    if (step === 4 && !isEditMode) {
      const gName = goalName.trim();
      const gTargetStr = goalTarget.trim();
      const gDeadline = goalDeadline;

      if (gName || gTargetStr || gDeadline) {
        let valid = true;
        if (!gName || gName.length < 2 || gName.length > 60) {
          setGoalNameErr("Goal description must be between 2 and 60 characters.");
          if (goalNameRef.current) goalNameRef.current.focus();
          valid = false;
        } else {
          setGoalNameErr("");
        }

        const gTarget = parseFloat(gTargetStr);
        if (isNaN(gTarget) || gTarget <= 0) {
          setGoalTargetErr("Please enter a target amount greater than 0.");
          if (valid && goalTargetRef.current) goalTargetRef.current.focus();
          valid = false;
        } else {
          setGoalTargetErr("");
        }

        if (gDeadline) {
          const today = Store.todayStr();
          if (gDeadline < today) {
            setGoalDateErr("Target date cannot be in the past.");
            if (valid && goalDeadlineRef.current) goalDeadlineRef.current.focus();
            valid = false;
          } else {
            setGoalDateErr("");
          }
        } else {
          setGoalDateErr("");
        }
        return valid;
      }
      return true;
    }

    return true;
  };

  const finishOnboarding = () => {
    setIsSaving(true);
    const cleanName = displayName.trim() || session?.name || "Student";
    const categoryBudgetsMinor = {};
    Store.CATEGORIES.forEach((cat) => {
      const val = parseFloat(catBudgets[cat.id]) || 0;
      categoryBudgetsMinor[cat.id] = Store.toMinor(val);
    });

    const profileData = {
      name: cleanName,
      college: college.trim(),
      course: course.trim(),
      living: selectedLiving,
      currency: currency || "INR",
      monthlyIncome: monthlyIncome ? Store.toMinor(monthlyIncome) : 0,
      incomeSources,
      monthlyBudget: Store.toMinor(monthlyBudget),
      categoryBudgets: categoryBudgetsMinor,
      onboarded: true,
      createdAt: (existingProfile && existingProfile.createdAt) || new Date().toISOString(),
    };

    const saveResult = Store.saveProfile(profileData);
    if (!saveResult.ok) {
      setIsSaving(false);
      toast(saveResult.message || "Your profile could not be saved. Please try again.", { type: "error" });
      return;
    }

    if (isEditMode) {
      window.setTimeout(() => {
        sessionStorage.setItem("ss_welcome_toast", "Profile and budgets updated successfully!");
        navigate("index.html", { replace: true });
      }, 300);
      return;
    }

    const gName = goalName.trim();
    const gTarget = parseFloat((goalTarget || "").replace(/,/g, ""));
    if (gName && !isNaN(gTarget) && gTarget > 0) {
      Store.addGoal({
        name: gName,
        target: Store.toMinor(gTarget),
        saved: 0,
        deadline: goalDeadline || null,
        emoji: selectedEmoji,
        colorKey: "green",
      });
    }

    if (chkSampleData) {
      Store.seedSampleData();
    }

    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }

    setShowSuccess(true);
    window.setTimeout(() => {
      sessionStorage.setItem("ss_welcome_toast", `Welcome to SpendSmart, ${cleanName}!`);
      navigate("index.html", { replace: true });
    }, 900);
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) return;

    if (currentStep < totalSteps) {
      if (currentStep === 2) {
        const hasAlloc = Object.values(catBudgets).some((v) => parseFloat(v) > 0);
        if (!hasAlloc) {
          applyDefaultSplit();
        }
      }
      setCurrentStep((s) => s + 1);
      saveDraft();
    } else {
      finishOnboarding();
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((s) => s - 1);
    }
  };

  const handleSkipGuest = () => {
    const defaultSplit = Store.DEFAULT_SPLITS.hostel;
    const total = 10000;
    const catBudgetsMinor = {};
    Store.CATEGORIES.forEach((cat) => {
      const pct = defaultSplit[cat.id] || 0;
      catBudgetsMinor[cat.id] = Store.toMinor(Math.round(total * (pct / 100)));
    });

    Store.saveProfile({
      name: "Guest",
      college: "",
      course: "",
      living: "hostel",
      currency: "INR",
      monthlyIncome: 0,
      incomeSources: ["Other"],
      monthlyBudget: Store.toMinor(total),
      categoryBudgets: catBudgetsMinor,
      onboarded: true,
      createdAt: new Date().toISOString(),
    });
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    sessionStorage.setItem("ss_welcome_toast", "Welcome, Guest! Feel free to explore SpendSmart.");
    navigate("index.html", { replace: true });
  };

  const toggleIncomeSource = (src) => {
    const next = incomeSources.includes(src)
      ? incomeSources.filter((s) => s !== src)
      : [...incomeSources, src];
    setIncomeSources(next);
    saveDraft({ incomeSources: next });
  };

  return (
    <>
      <BgScene />

      <main className="onboard-wrapper">
        <section
          className="onboard-card fade-in"
          id="wizardCard"
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "checkbox") {
              e.preventDefault();
              handleNext();
            }
          }}
        >
          {/* Header with step progress */}
          <div className="onboard-header" style={{ display: showSuccess ? "none" : undefined }}>
            <div className="onboard-top-row">
              <span className="onboard-step-indicator" id="stepCounter">
                Step {currentStep} of {totalSteps}
              </span>
              <button
                type="button"
                className="skip-guest-link"
                id="skipGuestBtn"
                hidden={!(isGuest && !isEditMode)}
                onClick={handleSkipGuest}
              >
                Skip for now &rarr;
              </button>
            </div>
            <div className="onboard-progress-track">
              <div
                className="onboard-progress-bar"
                id="progressBar"
                style={{ width: `${(currentStep / totalSteps) * 100}%` }}
              ></div>
            </div>
          </div>

          {/* STEP 1: About You */}
          <div
            className={`step-pane${currentStep === 1 ? " active" : ""}`}
            id="stepPane1"
            data-step="1"
            style={{ display: showSuccess ? "none" : undefined }}
          >
            <div className="welcome-text" style={{ marginBottom: "18px" }}>
              <h2 className="onboard-step-heading">Tell us about you</h2>
              <p className="onboard-step-sub">Let's personalize your SpendSmart experience.</p>
            </div>

            <div className={`input-group${displayNameErr ? " error" : ""}`} id="grpDisplayName">
              <label htmlFor="displayName">
                Display Name <span style={{ color: "var(--red)" }}>*</span>
              </label>
              <div className="input-field">
                <input
                  ref={displayNameRef}
                  type="text"
                  id="displayName"
                  placeholder="e.g. Alex"
                  maxLength={50}
                  autoComplete="name"
                  aria-invalid={displayNameErr ? "true" : undefined}
                  aria-describedby="displayNameErr"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    saveDraft({ displayName: e.target.value });
                  }}
                />
              </div>
              <span className="input-error" id="displayNameErr" hidden={!displayNameErr}>
                {displayNameErr}
              </span>
            </div>

            <div className="input-group" id="grpCollege">
              <label htmlFor="college">
                College / University <span style={{ color: "var(--text-muted)", fontWeight: "normal" }}>(optional)</span>
              </label>
              <div className="input-field">
                <input
                  type="text"
                  id="college"
                  placeholder="e.g. Stanford University"
                  maxLength={100}
                  value={college}
                  onChange={(e) => {
                    setCollege(e.target.value);
                    saveDraft({ college: e.target.value });
                  }}
                />
              </div>
            </div>

            <div className="input-group" id="grpCourse">
              <label htmlFor="course">
                Course &amp; Year <span style={{ color: "var(--text-muted)", fontWeight: "normal" }}>(optional)</span>
              </label>
              <div className="input-field">
                <input
                  type="text"
                  id="course"
                  placeholder="e.g. B.Tech Computer Science, 2nd Year"
                  maxLength={80}
                  value={course}
                  onChange={(e) => {
                    setCourse(e.target.value);
                    saveDraft({ course: e.target.value });
                  }}
                />
              </div>
            </div>

            <div className="input-group" id="grpLiving">
              <label id="livingLabel">
                Living Situation <span style={{ color: "var(--red)" }}>*</span>
              </label>
              <div className="choice-cards-grid" role="radiogroup" aria-labelledby="livingLabel">
                {LIVING_OPTIONS.map((opt) => {
                  const isSel = selectedLiving === opt.value;
                  return (
                    <div
                      key={opt.value}
                      className={`choice-card${isSel ? " selected" : ""}`}
                      data-value={opt.value}
                      tabIndex={0}
                      role="radio"
                      aria-checked={String(isSel)}
                      onClick={() => {
                        setSelectedLiving(opt.value);
                        saveDraft({ living: opt.value });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault();
                          setSelectedLiving(opt.value);
                          saveDraft({ living: opt.value });
                        }
                      }}
                    >
                      <span className="choice-icon">{opt.icon}</span>
                      <span className="choice-title">{opt.title}</span>
                      <span className="choice-sub">{opt.sub}</span>
                    </div>
                  );
                })}
              </div>
              <span className="input-error" id="livingErr" style={{ display: livingErr ? "block" : "none" }}>
                {livingErr}
              </span>
            </div>
          </div>

          {/* STEP 2: Your Money */}
          <div
            className={`step-pane${currentStep === 2 ? " active" : ""}`}
            id="stepPane2"
            data-step="2"
            style={{ display: showSuccess ? "none" : undefined }}
          >
            <div className="welcome-text" style={{ marginBottom: "18px" }}>
              <h2 className="onboard-step-heading">Your Money &amp; Budget</h2>
              <p className="onboard-step-sub">Set your currency and monthly spending limit.</p>
            </div>

            <div className="input-group" id="grpCurrency">
              <label htmlFor="currencySelect">Currency</label>
              <div className="input-field">
                <select
                  id="currencySelect"
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    color: "var(--text-primary)",
                    outline: "none",
                    fontSize: "14.5px",
                    padding: "12px 0",
                  }}
                  value={currency}
                  onChange={(e) => {
                    setCurrency(e.target.value);
                    saveDraft({ currency: e.target.value });
                  }}
                >
                  <option value="INR" style={{ background: "#0f152d" }}>INR (₹) — Indian Rupee</option>
                  <option value="USD" style={{ background: "#0f152d" }}>USD ($) — US Dollar</option>
                  <option value="EUR" style={{ background: "#0f152d" }}>EUR (€) — Euro</option>
                  <option value="GBP" style={{ background: "#0f152d" }}>GBP (£) — British Pound</option>
                </select>
              </div>
              <span className="input-hint" style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "2px" }}>
                Changes currency symbol only, no rate conversion.
              </span>
            </div>

            <div className="input-group" id="grpIncome">
              <label htmlFor="monthlyIncome">
                Monthly Income / Allowance <span style={{ color: "var(--text-muted)", fontWeight: "normal" }}>(optional)</span>
              </label>
              <div className="input-field">
                <input
                  type="text"
                  inputMode="numeric"
                  id="monthlyIncome"
                  placeholder="e.g. 15,000"
                  value={monthlyIncome}
                  onChange={(e) => {
                    setMonthlyIncome(e.target.value);
                    saveDraft({ monthlyIncome: e.target.value });
                  }}
                  onBlur={() => {
                    const inc = parseFloat(monthlyIncome);
                    if (!isNaN(inc) && inc > 0 && !monthlyBudget) {
                      const suggested = String(Math.round((inc * 0.8) / 100) * 100);
                      setMonthlyBudget(suggested);
                      saveDraft({ monthlyBudget: suggested });
                    }
                  }}
                />
              </div>
            </div>

            <div className="input-group">
              <label>
                Income Sources <span style={{ color: "var(--text-muted)", fontWeight: "normal" }}>(select all that apply)</span>
              </label>
              <div className="chips-select-wrap" id="incomeSourcesChips">
                {Store.INCOME_SOURCES.map((src) => (
                  <span
                    key={src}
                    className={`select-chip${incomeSources.includes(src) ? " selected" : ""}`}
                    data-source={src}
                    onClick={() => toggleIncomeSource(src)}
                  >
                    {src}
                  </span>
                ))}
              </div>
            </div>

            <div className={`input-group${monthlyBudgetErr ? " error" : ""}`} id="grpBudget">
              <label htmlFor="monthlyBudget">
                Monthly Spending Budget <span style={{ color: "var(--red)" }}>*</span>
              </label>
              <div className="input-field">
                <input
                  ref={budgetRef}
                  type="text"
                  inputMode="numeric"
                  id="monthlyBudget"
                  placeholder="e.g. 10,000"
                  aria-invalid={monthlyBudgetErr ? "true" : undefined}
                  aria-describedby="monthlyBudgetErr"
                  value={monthlyBudget}
                  onChange={(e) => {
                    setMonthlyBudget(e.target.value);
                    saveDraft({ monthlyBudget: e.target.value });
                  }}
                />
              </div>
              <span className="input-error" id="monthlyBudgetErr" hidden={!monthlyBudgetErr}>
                {monthlyBudgetErr}
              </span>
              <span className="input-hint" style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "2px" }}>
                Your overall target spending cap for each calendar month.
              </span>
            </div>
          </div>

          {/* STEP 3: Category Budgets */}
          <div
            className={`step-pane${currentStep === 3 ? " active" : ""}`}
            id="stepPane3"
            data-step="3"
            style={{ display: showSuccess ? "none" : undefined }}
          >
            <div className="welcome-text" style={{ marginBottom: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <h2 className="onboard-step-heading">Category Budgets</h2>
                  <p className="onboard-step-sub">Divide your monthly budget into spending buckets.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  id="btnAutoSplit"
                  style={{ padding: "6px 12px", fontSize: "12px" }}
                  onClick={applyDefaultSplit}
                >
                  Auto-split
                </button>
              </div>
            </div>

            <div className="alloc-summary-bar">
              <div className="alloc-stat-row">
                <span style={{ color: "var(--text-secondary)", fontSize: "12.5px" }}>
                  Allocated:{" "}
                  <strong id="allocSpentText" style={{ color: "var(--text-primary)" }}>
                    {sym}{allocatedVal.toLocaleString()}
                  </strong>{" "}
                  / <span id="allocTotalText">{sym}{totalBudgetVal.toLocaleString()}</span>
                </span>
                <span
                  id="allocStatusTag"
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: isOverAllocated
                      ? "var(--red)"
                      : allocatedVal === totalBudgetVal && totalBudgetVal > 0
                      ? "var(--emerald-light)"
                      : "var(--text-secondary)",
                  }}
                >
                  {isOverAllocated
                    ? `Over-allocated by ${sym}${(allocatedVal - totalBudgetVal).toLocaleString()}`
                    : allocatedVal === totalBudgetVal && totalBudgetVal > 0
                    ? "100% Fully allocated"
                    : `${allocPct}% allocated (${sym}${(totalBudgetVal - allocatedVal).toLocaleString()} left)`}
                </span>
              </div>
              <div className="alloc-progress-track">
                <div
                  className={`alloc-progress-fill${isOverAllocated ? " over" : ""}`}
                  id="allocProgressFill"
                  style={{ width: `${Math.min(allocPct, 100)}%` }}
                ></div>
              </div>
              <div className="alloc-error-msg" id="allocErrorMsg" ref={allocErrRef} hidden={!isOverAllocated}>
                {isOverAllocated
                  ? `Allocated amount exceeds budget by ${sym}${(allocatedVal - totalBudgetVal).toLocaleString()}. Reduce some categories.`
                  : ""}
              </div>
            </div>

            <div className="cat-budget-grid" id="catBudgetGrid" ref={catGridRef}>
              {Store.CATEGORIES.map((cat) => (
                <div key={cat.id} className="cat-budget-item">
                  <div className="cat-budget-header">
                    <span className="cat-dot" style={{ background: cat.hex }}></span>
                    <span>{cat.label}</span>
                  </div>
                  <div className="input-field" style={{ padding: "0 10px" }}>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      data-cat-id={cat.id}
                      style={{ padding: "8px 4px", fontSize: "13.5px" }}
                      value={catBudgets[cat.id] ?? ""}
                      onChange={(e) => {
                        const next = { ...catBudgets, [cat.id]: e.target.value };
                        setCatBudgets(next);
                        saveDraft({ catBudgets: next });
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* STEP 4: First Goal & Finish */}
          <div
            className={`step-pane${currentStep === 4 ? " active" : ""}`}
            id="stepPane4"
            data-step="4"
            style={{ display: showSuccess ? "none" : undefined }}
          >
            <div className="welcome-text" style={{ marginBottom: "16px" }}>
              <h2 className="onboard-step-heading">Set Your First Goal</h2>
              <p className="onboard-step-sub">Optional — start saving for something you care about.</p>
            </div>

            <div className={`input-group${goalNameErr ? " error" : ""}`} id="grpGoalName">
              <label htmlFor="goalName">
                Goal Name <span style={{ color: "var(--text-muted)", fontWeight: "normal" }}>(optional)</span>
              </label>
              <div className="input-field">
                <input
                  ref={goalNameRef}
                  type="text"
                  id="goalName"
                  placeholder="e.g. New Laptop Fund"
                  maxLength={60}
                  aria-invalid={goalNameErr ? "true" : undefined}
                  aria-describedby="goalNameErr"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                />
              </div>
              <span className="input-error" id="goalNameErr" hidden={!goalNameErr}>{goalNameErr}</span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div className={`input-group${goalTargetErr ? " error" : ""}`} id="grpGoalTarget">
                <label htmlFor="goalTarget">
                  Target Amount (<span data-currency-symbol>{sym}</span>)
                </label>
                <div className="input-field">
                  <input
                    ref={goalTargetRef}
                    type="text"
                    inputMode="numeric"
                    id="goalTarget"
                    placeholder="e.g. 45,000"
                    aria-invalid={goalTargetErr ? "true" : undefined}
                    aria-describedby="goalTargetErr"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                  />
                </div>
                <span className="input-error" id="goalTargetErr" hidden={!goalTargetErr}>{goalTargetErr}</span>
              </div>

              <div className={`input-group${goalDateErr ? " error" : ""}`} id="grpGoalDate">
                <label htmlFor="goalDeadline">Target Date</label>
                <div className="input-field">
                  <input
                    ref={goalDeadlineRef}
                    type="date"
                    id="goalDeadline"
                    aria-invalid={goalDateErr ? "true" : undefined}
                    aria-describedby="goalDateErr"
                    value={goalDeadline}
                    onChange={(e) => setGoalDeadline(e.target.value)}
                  />
                </div>
                <span className="input-error" id="goalDateErr" hidden={!goalDateErr}>{goalDateErr}</span>
              </div>
            </div>

            <div className="input-group">
              <label>Goal Icon</label>
              <div className="emoji-picker-row" id="goalEmojiPicker">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className={`emoji-btn${selectedEmoji === emoji ? " selected" : ""}`}
                    data-emoji={emoji}
                    onClick={() => setSelectedEmoji(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="section-divider" style={{ margin: "8px 0" }} id="sampleDataDivider"></div>

            <label className="checkbox-label" id="sampleDataWrap">
              <input
                type="checkbox"
                id="chkSampleData"
                checked={chkSampleData}
                onChange={(e) => setChkSampleData(e.target.checked)}
              />
              <span>Add sample transactions so I can explore</span>
            </label>
          </div>

          {/* Navigation buttons */}
          <div className="onboard-actions" style={{ display: showSuccess ? "none" : undefined }}>
            <button
              type="button"
              className="btn btn-ghost"
              id="btnBack"
              style={{ visibility: currentStep > 1 ? "visible" : "hidden" }}
              onClick={handleBack}
            >
              Back
            </button>
            <button
              type="button"
              className={`btn btn-primary${isSaving ? " btn-loading" : ""}`}
              id="btnNext"
              disabled={isSaving}
              onClick={handleNext}
            >
              <span id="btnNextLabel">
                {isSaving
                  ? "…"
                  : isEditMode
                  ? currentStep === totalSteps
                    ? "Save Changes"
                    : "Continue"
                  : currentStep === totalSteps
                  ? "Finish & Start"
                  : "Continue"}
              </span>
              <span className="btn-spinner" aria-hidden="true"></span>
            </button>
          </div>

          {/* Success Screen */}
          <div className="onboard-success" id="successScreen" style={{ display: showSuccess ? "flex" : undefined }}>
            <div className="success-icon-badge">✨</div>
            <h2 style={{ fontFamily: "'Outfit',sans-serif", fontSize: "26px", fontWeight: 800, color: "var(--text-primary)" }}>
              You're all set!
            </h2>
            <p style={{ fontSize: "14px", color: "var(--text-secondary)", maxWidth: "360px", lineHeight: 1.6 }}>
              Your budget and preferences are saved. Loading your personalized SpendSmart dashboard...
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
