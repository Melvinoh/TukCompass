import "./FloatingField.css";

function FloatingField({
  label,
  value,
  onChange,
  type = "text",
  options = [],
  required = false,
  disabled = false,
  name,
  autoComplete,
  minLength,
  rightElement,
}) {
  const hasValue =
    value !== undefined &&
    value !== null &&
    String(value) !== "";

  return (
    <label
      className={`floating-field ${hasValue ? "has-value" : ""}`}
    >
      {type === "select" ? (
        <select
          name={name}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          disabled={disabled}
        >
          <option value="" disabled>
            Select {label.toLowerCase()}
          </option>

          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          type={type}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          placeholder=" "
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          minLength={minLength}
        />
      )}

      <span className="floating-field-label">
        {label}
      </span>

      {rightElement && (
        <span className="floating-field-action">
          {rightElement}
        </span>
      )}
    </label>
  );
}

export default FloatingField;
