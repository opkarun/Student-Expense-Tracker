export function EmptyState({ icon = "📭", title = "Nothing here yet", desc = "", actionText = "", onAction = null }) {
  return (
    <div className="ss-empty-state">
      <div className="ss-empty-icon">{icon}</div>
      <div className="ss-empty-title">{title}</div>
      {desc && <div className="ss-empty-desc">{desc}</div>}
      {actionText && onAction && (
        <button type="button" className="btn btn-primary ss-empty-action" onClick={onAction}>
          {actionText}
        </button>
      )}
    </div>
  );
}
