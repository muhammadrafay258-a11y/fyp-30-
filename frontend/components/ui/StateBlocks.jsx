import Button from "./Button";

export function LoadingState({ label = "Loading...", rows = 3 }) {
  return (
    <div className="aims-state-card" role="status" aria-live="polite">
      <div className="aims-loading-header">
        <span className="aims-spinner" aria-hidden="true" />
        <span className="aims-loading-label">{label}</span>
      </div>
      <div className="aims-skeleton-stack" aria-hidden="true">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="aims-skeleton-line"
            style={{ width: idx === rows - 1 ? "64%" : "100%" }}
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({ title, description, action = null }) {
  return (
    <div className="aims-empty-state">
      <div className="aims-empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9h18M8 14h8" />
        </svg>
      </div>
      <h3 className="aims-empty-title">{title}</h3>
      {description && <p className="aims-empty-desc">{description}</p>}
      {action && <div className="aims-empty-action">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Unable to load data", message, onRetry = null }) {
  return (
    <div className="aims-banner aims-banner--danger" role="alert">
      <div className="aims-banner-body">
        <strong>{title}</strong>
        {message && <p className="aims-banner-text">{message}</p>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}

export function StatusBanner({ tone = "info", title, children, action = null, className = "" }) {
  const role = tone === "danger" ? "alert" : "status";
  return (
    <div className={`aims-banner aims-banner--${tone} ${className}`.trim()} role={role}>
      <div className="aims-banner-body">
        {title && <strong>{title} </strong>}
        <span>{children}</span>
      </div>
      {action && <div className="aims-banner-action">{action}</div>}
    </div>
  );
}
