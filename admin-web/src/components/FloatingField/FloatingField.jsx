import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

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
  maxLength,
  placeholder,
  rightElement,
}) {
  const [open, setOpen] = useState(false);
  const fieldRef = useRef(null);
  const menuId = useId();

  const hasValue =
    value !== undefined &&
    value !== null &&
    String(value) !== "";

  const selectedOption = options.find(
    (option) =>
      String(option.value) === String(value)
  );

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        fieldRef.current &&
        !fieldRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const selectOption = (option) => {
    onChange?.(option.value);
    setOpen(false);
  };

  return (
    <div
      ref={fieldRef}
      className={[
        "floating-field",
        hasValue ? "has-value" : "",
        open ? "is-open" : "",
        disabled ? "is-disabled" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {type === "select" ? (
        <>
          <input
            type="hidden"
            name={name}
            value={value ?? ""}
            required={required}
          />

          <button
            type="button"
            className="floating-select-trigger"
            disabled={disabled}
            aria-label={label}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() =>
              setOpen((previous) => !previous)
            }
          >
            <span className="floating-select-value">
              {selectedOption?.label ||
                placeholder ||
                `Select ${label.toLowerCase()}`}
            </span>

            <ChevronDown
              size={18}
              className={`floating-select-chevron ${
                open ? "rotated" : ""
              }`}
            />
          </button>

          {open && (
            <div
              className="floating-select-menu"
              id={menuId}
              role="listbox"
              aria-label={label}
            >
              {!required && (
                <button
                  type="button"
                  className="floating-select-option placeholder-option"
                  onClick={() => {
                    onChange?.("");
                    setOpen(false);
                  }}
                >
                  <span>Clear selection</span>
                </button>
              )}

              {options.map((option) => {
                const selected =
                  String(option.value) === String(value);

                return (
                  <button
                    type="button"
                    key={option.value}
                    role="option"
                    aria-selected={selected}
                    className={`floating-select-option ${
                      selected ? "selected" : ""
                    }`}
                    onClick={() => selectOption(option)}
                  >
                    <span>{option.label}</span>
                    {selected && <Check size={16} />}
                  </button>
                );
              })}

              {options.length === 0 && (
                <div className="floating-select-empty">
                  No options available
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <input
          name={name}
          type={type}
          value={value ?? ""}
          onChange={(event) =>
            onChange?.(event.target.value)
          }
          placeholder=" "
          aria-label={label}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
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
    </div>
  );
}

export default FloatingField;