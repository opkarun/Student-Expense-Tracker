import { useState, useEffect, useRef, useCallback } from "react";
import { Store } from "../utils/store";
import { UIContext } from "./contexts";
import { relativeDate, dateSectionLabel } from "./hooks";

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [modalState, setModalState] = useState(null);
  const prevFocusRef = useRef(null);
  const modalBoxRef = useRef(null);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 350);
  }, []);

  const toast = useCallback(
    (message, opts = {}) => {
      const { type = "info", undoFn = null, duration = 5000 } = opts;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev,
        { id, message: String(message || ""), type, undoFn, entered: false, leaving: false },
      ]);
      requestAnimationFrame(() => {
        setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, entered: true } : t)));
      });
      window.setTimeout(() => removeToast(id), duration);
      return id;
    },
    [removeToast]
  );

  const closeModal = useCallback(() => {
    setModalState((current) => {
      if (!current) return null;
      if (typeof current.onDismiss === "function") {
        current.onDismiss();
      }
      return null;
    });
    if (prevFocusRef.current && prevFocusRef.current.focus) {
      try {
        prevFocusRef.current.focus();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const promptAmount = useCallback((opts = {}) => {
    const { title = "Add Savings", label = "Amount", hint = "", btnLabel = "Add" } = opts;
    prevFocusRef.current = document.activeElement;
    return new Promise((resolve) => {
      let resolved = false;
      const resolveOnce = (val) => {
        if (resolved) return;
        resolved = true;
        resolve(val);
      };
      setModalState({
        kind: "promptAmount",
        title,
        label,
        hint,
        btnLabel,
        resolveOnce,
        onDismiss: () => resolveOnce(null),
      });
    });
  }, []);

  const confirm = useCallback((opts = {}) => {
    const { title = "Are you sure?", message = "", confirmText = "Confirm", danger = false } = opts;
    prevFocusRef.current = document.activeElement;
    return new Promise((resolve) => {
      let resolved = false;
      const resolveOnce = (val) => {
        if (resolved) return;
        resolved = true;
        resolve(val);
      };
      setModalState({
        kind: "confirm",
        title,
        message,
        confirmText,
        danger,
        resolveOnce,
        onDismiss: () => resolveOnce(false),
      });
    });
  }, []);

  const openNotificationsModal = useCallback((insights) => {
    prevFocusRef.current = document.activeElement;
    setModalState({
      kind: "notifications",
      title: "Notifications & Alerts",
      insights,
      onDismiss: () => {},
    });
  }, []);

  useEffect(() => {
    if (!modalState) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        closeModal();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [modalState, closeModal]);

  return (
    <UIContext.Provider
      value={{
        toast,
        promptAmount,
        confirm,
        openNotificationsModal,
        closeModal,
        relativeDate,
        dateSectionLabel,
      }}
    >
      {children}

      <div id="ss-toast-container" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`ss-toast ss-toast-${t.type} ${t.entered && !t.leaving ? "ss-toast-in" : ""} ${t.leaving ? "ss-toast-out" : ""}`}
            role="status"
          >
            <span className="ss-toast-msg">{t.message}</span>
            {t.undoFn && (
              <button
                type="button"
                className="ss-toast-undo"
                onClick={() => {
                  t.undoFn();
                  removeToast(t.id);
                }}
              >
                Undo
              </button>
            )}
            <button
              type="button"
              className="ss-toast-close"
              aria-label="Dismiss notification"
              onClick={() => removeToast(t.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {modalState && (
        <ModalDialog modalState={modalState} closeModal={closeModal} modalBoxRef={modalBoxRef} />
      )}
    </UIContext.Provider>
  );
}

function ModalDialog({ modalState, closeModal, modalBoxRef }) {
  const [amtVal, setAmtVal] = useState("");
  const [amtErr, setAmtErr] = useState("");
  const sym = Store.currencySymbol();
  const inputRef = useRef(null);

  useEffect(() => {
    if (modalState.kind === "promptAmount" && inputRef.current) {
      inputRef.current.focus();
    }
  }, [modalState.kind]);

  const validateAmt = (valStr) => {
    const raw = valStr.replace(/,/g, "").trim();
    const val = parseFloat(raw);
    if (!raw || isNaN(val) || val <= 0) {
      setAmtErr("Please enter a positive amount.");
      return false;
    }
    if (val > 10000000) {
      setAmtErr("Amount too large (max 1,00,00,000).");
      return false;
    }
    const dec = (raw.split(".")[1] || "").length;
    if (dec > 2) {
      setAmtErr("Maximum 2 decimal places.");
      return false;
    }
    setAmtErr("");
    return true;
  };

  const handleAmtOk = () => {
    if (!validateAmt(amtVal)) return;
    const minor = Store.toMinor(amtVal);
    modalState.resolveOnce(minor);
    closeModal();
  };

  return (
    <div
      className="ss-modal-overlay ss-modal-in"
      role="dialog"
      aria-modal="true"
      aria-label={modalState.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className="ss-modal-box" ref={modalBoxRef}>
        {modalState.kind === "promptAmount" && (
          <div>
            <h2 className="ss-modal-title">{modalState.title}</h2>
            <div className="ss-modal-body">
              <div className="input-group">
                <label className="input-label" htmlFor="amtPromptIn">
                  {modalState.label} ({sym})
                </label>
                {modalState.hint && <div className="input-hint">{modalState.hint}</div>}
                <input
                  ref={inputRef}
                  className="input-field"
                  id="amtPromptIn"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  autoComplete="off"
                  value={amtVal}
                  aria-invalid={amtErr ? "true" : undefined}
                  onChange={(e) => {
                    setAmtVal(e.target.value);
                    if (amtErr) validateAmt(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAmtOk();
                  }}
                />
                <div className="field-error" id="amtPromptErr" hidden={!amtErr} aria-live="polite">
                  {amtErr}
                </div>
              </div>
            </div>
            <div className="ss-modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                id="amtPromptCancel"
                onClick={() => {
                  modalState.resolveOnce(null);
                  closeModal();
                }}
              >
                Cancel
              </button>
              <button type="button" className="btn btn-primary" id="amtPromptOk" onClick={handleAmtOk}>
                {modalState.btnLabel}
              </button>
            </div>
          </div>
        )}

        {modalState.kind === "confirm" && (
          <div>
            <h2 className="ss-modal-title">{modalState.title}</h2>
            <div className="ss-modal-body">
              <p className="ss-modal-text">{modalState.message}</p>
            </div>
            <div className="ss-modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                id="confCancel"
                onClick={() => {
                  modalState.resolveOnce(false);
                  closeModal();
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${modalState.danger ? "btn-danger" : "btn-primary"}`}
                id="confOk"
                onClick={() => {
                  modalState.resolveOnce(true);
                  closeModal();
                }}
              >
                {modalState.confirmText}
              </button>
            </div>
          </div>
        )}

        {modalState.kind === "notifications" && (
          <div className="ss-notif-dialog">
            <h2 className="ss-modal-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span>🔔</span> Notifications &amp; Alerts
            </h2>
            <div
              className="ss-modal-body"
              style={{
                maxHeight: "360px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                marginTop: "12px",
              }}
            >
              {modalState.insights.length === 0 ? (
                <div style={{ textAlign: "center", padding: "24px 0", color: "var(--text-muted)", fontSize: "13px" }}>
                  All clear! You have no budget alerts right now. 🎉
                </div>
              ) : (
                modalState.insights.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      gap: "12px",
                      padding: "12px",
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.07)",
                      borderRadius: "12px",
                    }}
                  >
                    <span style={{ fontSize: "20px", flexShrink: 0 }}>{item.icon || "💡"}</span>
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-primary)", marginBottom: "2px" }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.4 }}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="ss-modal-actions" style={{ marginTop: "16px" }}>
              <button type="button" className="btn btn-primary" id="closeNotifBtn" style={{ width: "100%" }} onClick={closeModal}>
                Got it
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
