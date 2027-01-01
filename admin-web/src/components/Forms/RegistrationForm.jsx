import { ArrowLeft } from "lucide-react";
import "./SharedForms.css";

function RegistrationForm({
  eyebrow = "MANAGEMENT",
  title,
  description,
  backLabel = "Back",
  onBack,
  mode,
  onModeChange,
  showModeTabs = false,
  modeOptions = [
    { value: "single", label: "Single registration" },
    { value: "bulk", label: "Bulk registration" },
  ],
  children,
  actions,
  className = "",
  disabled = false,
}) {
  return (
    <section className={`shared-form-card ${className}`}>
      <div className="shared-form-topbar">
        <button
          type="button"
          className="shared-form-back"
          onClick={onBack}
          disabled={disabled}
        >
          <ArrowLeft size={17} />
          {backLabel}
        </button>

        <div className="shared-form-heading">
          <span className="shared-form-eyebrow">
            {eyebrow}
          </span>

          <h2>{title}</h2>

          {description && <p>{description}</p>}
        </div>
      </div>

      {showModeTabs && !disabled && (
        <div className="shared-form-mode-tabs">
          {modeOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className={
                mode === option.value ? "selected" : ""
              }
              onClick={() => onModeChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      <div className="shared-form-content">
        {children}
      </div>

      {actions && (
        <div className="shared-form-actions">
          {actions}
        </div>
      )}
    </section>
  );
}

export default RegistrationForm;
