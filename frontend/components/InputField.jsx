import { useId, useState } from "react";

function InputField({
  label,
  type = "text",
  placeholder,
  value,
  onChange,
  required = true,
  allowToggle = false,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = useId();

  const isPasswordField = type === "password" && allowToggle;
  const inputType = isPasswordField && showPassword ? "text" : type;

  return (
    <div className="input-group">
      <label htmlFor={inputId}>{label}</label>
      <div className="input-wrapper">
        <input
          id={inputId}
          type={inputType}
          className={isPasswordField ? "has-toggle" : ""}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          required={required}
        />
        {isPasswordField && (
          <button
            type="button"
            className="toggle-password-btn"
            aria-label={showPassword ? `Hide ${label}` : `Show ${label}`}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        )}
      </div>
    </div>
  );
}

export default InputField;
