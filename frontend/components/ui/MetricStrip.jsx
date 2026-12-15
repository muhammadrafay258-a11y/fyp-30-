export function MetricStrip({ children, columns = 4, label = "Summary metrics" }) {
  const modifier = columns !== 4 ? `aims-metric-strip--${columns}` : "";
  return (
    <section className={`aims-metric-strip ${modifier}`.trim()} aria-label={label}>
      {children}
    </section>
  );
}

export function MetricCell({ label, value, meta = null, children = null }) {
  return (
    <div className="aims-metric-cell">
      <span className="aims-metric-label">{label}</span>
      {value !== undefined && <span className="aims-metric-value">{value}</span>}
      {children}
      {meta && <span className="aims-metric-meta">{meta}</span>}
    </div>
  );
}

export default MetricStrip;
