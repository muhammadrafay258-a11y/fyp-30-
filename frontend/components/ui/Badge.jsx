function Badge({ children, tone = "neutral", dot = false, className = "" }) {
  return (
    <span className={`aims-badge aims-badge--${tone} ${className}`.trim()}>
      {dot && <span className="aims-badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export default Badge;
