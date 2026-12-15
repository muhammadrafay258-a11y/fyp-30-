import { useEffect, useRef } from "react";

function Modal({ open, onClose, title, subtitle, children, footer = null, size = "md" }) {
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement;
    dialogRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (previousFocusRef.current instanceof HTMLElement) {
        previousFocusRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="aims-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={`aims-modal ${size !== "md" ? `aims-modal--${size}` : ""}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div className="aims-modal-header">
          <div>
            <h2 className="aims-modal-title">{title}</h2>
            {subtitle && <p className="aims-modal-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="aims-icon-btn"
            aria-label={`Close ${title}`}
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="aims-modal-body">{children}</div>
        {footer && <div className="aims-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export default Modal;
