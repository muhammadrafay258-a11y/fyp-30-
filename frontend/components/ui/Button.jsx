function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  ...rest
}) {
  const classes = [
    "aims-btn",
    `aims-btn--${variant}`,
    `aims-btn--${size}`,
    loading ? "is-loading" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && (
        <span
          className={`aims-spinner sm ${variant === "primary" || variant === "danger" ? "inverse" : ""}`}
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </button>
  );
}

export default Button;
