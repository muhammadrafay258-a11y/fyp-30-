import { useId } from "react";

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  className = "",
  children,
}) {
  const generatedId = useId();
  const fieldId = htmlFor || generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;

  return (
    <div className={`aims-field ${error ? "has-error" : ""} ${className}`.trim()}>
      {label && (
        <label htmlFor={fieldId} className="aims-field-label">
          <span>{label}</span>
          {required && (
            <span className="aims-field-required" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {typeof children === "function"
        ? children({
            id: fieldId,
            "aria-invalid": error ? "true" : undefined,
            "aria-describedby": [errorId, hintId].filter(Boolean).join(" ") || undefined,
          })
        : children}
      {hint && !error && (
        <p id={hintId} className="aims-field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="aims-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({ className = "", ...props }) {
  return <input className={`aims-control ${className}`.trim()} {...props} />;
}

export function SelectInput({ className = "", children, ...props }) {
  return (
    <select className={`aims-control aims-select ${className}`.trim()} {...props}>
      {children}
    </select>
  );
}
