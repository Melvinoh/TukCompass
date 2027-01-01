import { useEffect } from "react";
import {
  ArrowLeft,
  FileImage,
  FileText,
  Upload,
  X,
} from "lucide-react";

import FloatingField from "../FloatingField/FloatingField";
import "./SharedForm.css";

function RegistrationForm({
  config,
  values = {},
  onChange,
  lookups = {},
  fieldStates = {},
  files = {},
  previews = {},
  onFileChange,
  onRemoveFile,
  onBack,
  onSubmit,
  title,
  description,
  eyebrow = "MANAGEMENT",
  backLabel = "Back",
  children,
  actions,
  mode,
  onModeChange,
  showModeTabs = false,
  modeOptions = [
    { value: "single", label: "Single registration" },
    { value: "bulk", label: "Bulk registration" },
  ],
  disabled = false,
  className = "",
}) {
  const sections = config?.sections?.length
    ? config.sections
    : config?.fields?.length
      ? [
          {
            key: "details",
            title: "",
            fields: config.fields,
          },
        ]
      : [];

  const getOptions = (field) => {
    if (field.optionsKey) {
      return lookups[field.optionsKey] || [];
    }

    return field.options || [];
  };

  const isFieldDisabled = (field) => {
    if (disabled) return true;

    if (field.disabled) return true;

    if (
      field.disabledWhen &&
      fieldStates[field.disabledWhen]
    ) {
      return true;
    }

    return false;
  };

  const renderUpload = (field) => {
    const fileKey = field.uploadKey || field.key;
    const selectedFile = files[fileKey] || null;
    const preview = previews[fileKey] || "";

    const handleChange = (event) => {
      const selected = event.target.files?.[0];

      if (!selected) return;

      onFileChange?.(fileKey, selected);
      event.target.value = "";
    };

    return (
      <div
        className="shared-upload-field"
        key={field.key}
      >
        <div className="shared-upload-heading">
          <span>{field.label}</span>

          {field.required && (
            <span className="shared-required">*</span>
          )}
        </div>

        {preview && field.preview && (
          <div className="shared-upload-preview">
            <img
              src={preview}
              alt={`${field.label} preview`}
            />

            {onRemoveFile && (
              <button
                type="button"
                onClick={() => onRemoveFile(fileKey)}
                disabled={disabled}
                aria-label={`Remove ${field.label}`}
              >
                <X size={15} />
              </button>
            )}
          </div>
        )}

        <label
          className={`shared-upload-dropzone ${
            disabled ? "is-disabled" : ""
          }`}
        >
          <input
            type="file"
            accept={field.accept || "*/*"}
            onChange={handleChange}
            disabled={disabled}
          />

          <span className="shared-upload-icon">
            {field.preview ? (
              <FileImage size={20} />
            ) : (
              <Upload size={20} />
            )}
          </span>

          <span className="shared-upload-copy">
            <strong>
              {selectedFile
                ? "Choose another file"
                : "Choose a file"}
            </strong>

            <small>
              {field.accept || "Select a file from your device"}
            </small>
          </span>
        </label>

        {selectedFile && (
          <div className="shared-upload-selected">
            <FileText size={15} />

            <span title={selectedFile.name}>
              {selectedFile.name}
            </span>

            {onRemoveFile && (
              <button
                type="button"
                onClick={() => onRemoveFile(fileKey)}
                disabled={disabled}
                aria-label={`Remove ${selectedFile.name}`}
              >
                <X size={15} />
              </button>
            )}
          </div>
        )}

        {field.helpText && (
          <small className="shared-field-help">
            {field.helpText}
          </small>
        )}
      </div>
    );
  };

  const renderField = (field) => {
    if (field.type === "file") {
      return renderUpload(field);
    }

    if (field.type === "textarea") {
      return (
        <div
          className="shared-textarea-field"
          key={field.key}
        >
          <label htmlFor={`shared-${field.key}`}>
            {field.label}
            {field.required && (
              <span className="shared-required"> *</span>
            )}
          </label>

          <textarea
            id={`shared-${field.key}`}
            name={field.key}
            rows={field.rows || 4}
            value={values[field.key] ?? ""}
            onChange={(event) =>
              onChange?.(field.key, event.target.value)
            }
            placeholder={field.placeholder || ""}
            required={field.required}
            disabled={isFieldDisabled(field)}
            maxLength={field.maxLength}
          />

          {field.maxLength && (
            <small className="shared-field-counter">
              {String(values[field.key] || "").length}/
              {field.maxLength}
            </small>
          )}

          {field.helpText && (
            <small className="shared-field-help">
              {field.helpText}
            </small>
          )}
        </div>
      );
    }

    return (
      <FloatingField
        key={field.key}
        name={field.key}
        label={field.label}
        type={field.type || "text"}
        value={values[field.key] ?? ""}
        onChange={(value) =>
          onChange?.(field.key, value)
        }
        options={getOptions(field)}
        required={field.required}
        disabled={isFieldDisabled(field)}
        autoComplete={field.autoComplete}
        minLength={field.minLength}
        maxLength={field.maxLength}
        placeholder={field.placeholder}
      />
    );
  };

  const formContent = children || (
    <div className="shared-form-sections">
      {sections.map((section) => (
        <section
          className="shared-form-section"
          key={section.key}
        >
          {(section.title || section.description) && (
            <div className="shared-form-section-heading">
              {section.title && <h3>{section.title}</h3>}

              {section.description && (
                <p>{section.description}</p>
              )}
            </div>
          )}

          <div className="shared-form-fields">
            {(section.fields || []).map(renderField)}
          </div>

          {section.note && (
            <p className="shared-form-note">
              {section.note}
            </p>
          )}
        </section>
      ))}
    </div>
  );

  const content = (
    <>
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

          <h2>{title || config?.title || "Registration"}</h2>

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
              onClick={() =>
                onModeChange?.(option.value)
              }
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      <div className="shared-form-content">
        {formContent}
      </div>

      {actions && (
        <div className="shared-form-actions">
          {actions}
        </div>
      )}
    </>
  );

  return (
    <section className={`shared-form-card ${className}`}>
      {onSubmit ? (
        <form onSubmit={onSubmit}>
          {content}
        </form>
      ) : (
        content
      )}
    </section>
  );
}

export default RegistrationForm;