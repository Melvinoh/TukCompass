import {
  ArrowLeft,
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import FloatingField from "../FloatingField/FloatingField";
import "./SharedForm.css";

function RegistrationForm({
  config = {},
  variant = "single",
  mode,
  onModeChange,
  showModeTabs = false,
  modeOptions = [
    { value: "single", label: "Single registration" },
    { value: "bulk", label: "Bulk registration" },
    { value: "csv", label: "CSV import" },
  ],

  values = {},
  onChange,
  rows = [],
  onRowsChange,
  maxRows = 100,

  lookups = {},
  fieldStates = {},
  errors = {},

  files = {},
  previews = {},
  onFileChange,
  onRemoveFile,

  csvFile = null,
  onCsvFileChange,
  onDownloadTemplate,
  onImportCsv,
  csvDescription,

  onBack,
  onSubmit,
  onCancel,

  title,
  description,
  eyebrow = "MANAGEMENT",
  backLabel = "Back",
  submitLabel,
  cancelLabel = "Cancel",

  saving = false,
  importing = false,
  disabled = false,

  notice,
  error,

  className = "",
}) {
  const activeVariant = mode || variant;
  const isDisabled = disabled || saving || importing;

  const getFields = (type) => {
    if (type === "bulk") {
      return (
        config.bulkFields ||
        config.bulk?.fields ||
        config.fields ||
        []
      );
    }

    if (type === "edit") {
      return (
        config.editFields ||
        config.edit?.fields ||
        config.fields ||
        []
      );
    }

    return config.fields || [];
  };

  const getSections = (type) => {
    if (type === "bulk") {
      return (
        config.bulkSections ||
        config.bulk?.sections ||
        (getFields("bulk").length
          ? [{ key: "bulk-details", fields: getFields("bulk") }]
          : [])
      );
    }

    if (type === "edit") {
      return (
        config.editSections ||
        config.edit?.sections ||
        config.sections ||
        (getFields("edit").length
          ? [{ key: "edit-details", fields: getFields("edit") }]
          : [])
      );
    }

    return (
      config.sections ||
      (getFields("single").length
        ? [{ key: "details", fields: getFields("single") }]
        : [])
    );
  };

  const getOptions = (field) => {
    if (field.optionsKey) {
      return lookups[field.optionsKey] || [];
    }

    return field.options || [];
  };

  const isFieldDisabled = (field) => {
    if (isDisabled || field.disabled) return true;

    if (
      field.disabledWhen &&
      fieldStates[field.disabledWhen]
    ) {
      return true;
    }

    if (
      typeof field.disabledWhen === "function" &&
      field.disabledWhen(fieldStates, values)
    ) {
      return true;
    }

    return false;
  };

  const makeEmptyRow = () => {
    if (config.emptyBulkRow) {
      return { ...config.emptyBulkRow };
    }

    return Object.fromEntries(
      getFields("bulk").map((field) => [
        field.key,
        field.defaultValue ?? "",
      ])
    );
  };

  const updateRow = (index, key, value) => {
    const nextRows = rows.map((row, rowIndex) =>
      rowIndex === index
        ? { ...row, [key]: value }
        : row
    );

    onRowsChange?.(nextRows);
  };

  const addRow = () => {
    if (rows.length >= maxRows || isDisabled) return;

    onRowsChange?.([...rows, makeEmptyRow()]);
  };

  const removeRow = (index) => {
    if (isDisabled) return;

    const nextRows = rows.filter(
      (_, rowIndex) => rowIndex !== index
    );

    onRowsChange?.(
      nextRows.length ? nextRows : [makeEmptyRow()]
    );
  };

  const renderUpload = (
    field,
    currentFiles,
    currentPreviews,
    fileChange,
    removeFile
  ) => {
    const fileKey = field.uploadKey || field.key;
    const selectedFile = currentFiles[fileKey] || null;
    const preview = currentPreviews[fileKey] || "";

    return (
      <div className="shared-upload-field" key={field.key}>
        <div className="shared-upload-heading">
          <span>{field.label}</span>
          {field.required && (
            <span className="shared-required">*</span>
          )}
        </div>

        {preview && field.preview && (
          <div className="shared-upload-preview">
            <img src={preview} alt={`${field.label} preview`} />

            {removeFile && (
              <button
                type="button"
                onClick={() => removeFile(fileKey)}
                disabled={isDisabled}
                aria-label={`Remove ${field.label}`}
              >
                <X size={15} />
              </button>
            )}
          </div>
        )}

        <label
          className={`shared-upload-dropzone ${
            isFieldDisabled(field) ? "is-disabled" : ""
          }`}
        >
          <input
            type="file"
            accept={field.accept || "*/*"}
            disabled={isFieldDisabled(field)}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) fileChange?.(fileKey, file);
              event.target.value = "";
            }}
          />

          <span className="shared-upload-icon">
            {field.preview
              ? <FileImage size={20} />
              : <Upload size={20} />}
          </span>

          <span className="shared-upload-copy">
            <strong>
              {selectedFile
                ? "Choose another file"
                : field.buttonLabel || "Choose a file"}
            </strong>
            <small>
              {field.helpText ||
                field.accept ||
                "Select a file from your device"}
            </small>
          </span>
        </label>

        {selectedFile && (
          <div className="shared-upload-selected">
            <FileText size={15} />
            <span title={selectedFile.name}>
              {selectedFile.name}
            </span>

            {removeFile && (
              <button
                type="button"
                onClick={() => removeFile(fileKey)}
                disabled={isDisabled}
                aria-label={`Remove ${selectedFile.name}`}
              >
                <X size={15} />
              </button>
            )}
          </div>
        )}

        {errors[field.key] && (
          <small className="shared-field-error">
            {errors[field.key]}
          </small>
        )}
      </div>
    );
  };

  const renderField = (
    field,
    currentValues,
    changeHandler,
    currentFiles = files,
    currentPreviews = previews,
    fileChange = onFileChange,
    removeFile = onRemoveFile
  ) => {
    if (field.type === "file") {
      return renderUpload(
        field,
        currentFiles,
        currentPreviews,
        fileChange,
        removeFile
      );
    }

    if (field.type === "textarea") {
      return (
        <div
          className={`shared-textarea-field ${
            field.fullWidth ? "full-width" : ""
          }`}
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
            value={currentValues[field.key] ?? ""}
            onChange={(event) =>
              changeHandler?.(field.key, event.target.value)
            }
            placeholder={field.placeholder || ""}
            required={field.required}
            disabled={isFieldDisabled(field)}
            maxLength={field.maxLength}
          />

          {field.maxLength && (
            <small className="shared-field-counter">
              {String(currentValues[field.key] || "").length}/
              {field.maxLength}
            </small>
          )}

          {field.helpText && (
            <small className="shared-field-help">
              {field.helpText}
            </small>
          )}

          {errors[field.key] && (
            <small className="shared-field-error">
              {errors[field.key]}
            </small>
          )}
        </div>
      );
    }

    if (field.type === "checkbox") {
      return (
        <label
          className="shared-checkbox-field"
          key={field.key}
        >
          <input
            type="checkbox"
            checked={Boolean(currentValues[field.key])}
            onChange={(event) =>
              changeHandler?.(field.key, event.target.checked)
            }
            disabled={isFieldDisabled(field)}
            required={field.required}
          />
          <span>{field.label}</span>
        </label>
      );
    }

    return (
      <div
        className={`shared-standard-field ${
          field.fullWidth ? "full-width" : ""
        }`}
        key={field.key}
      >
        <FloatingField
          name={field.key}
          label={field.label}
          type={field.type || "text"}
          value={currentValues[field.key] ?? ""}
          onChange={(value) =>
            changeHandler?.(field.key, value)
          }
          options={getOptions(field)}
          required={field.required}
          disabled={isFieldDisabled(field)}
          autoComplete={field.autoComplete}
          minLength={field.minLength}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
        />

        {field.helpText && (
          <small className="shared-field-help">
            {field.helpText}
          </small>
        )}

        {errors[field.key] && (
          <small className="shared-field-error">
            {errors[field.key]}
          </small>
        )}
      </div>
    );
  };

  const renderSections = (
    type,
    currentValues,
    changeHandler,
    currentFiles = files,
    currentPreviews = previews,
    fileChange = onFileChange,
    removeFile = onRemoveFile
  ) => {
    const sections = getSections(type);

    return (
      <div className="shared-form-sections">
        {sections.map((section) => (
          <section
            className="shared-form-section"
            key={section.key}
          >
            {(section.title || section.description) && (
              <div className="shared-form-section-heading">
                {section.title && <h3>{section.title}</h3>}
                {section.description && <p>{section.description}</p>}
              </div>
            )}

            <div className="shared-form-fields">
              {(section.fields || []).map((field) =>
                renderField(
                  field,
                  currentValues,
                  changeHandler,
                  currentFiles,
                  currentPreviews,
                  fileChange,
                  removeFile
                )
              )}
            </div>

            {section.note && (
              <p className="shared-form-note">{section.note}</p>
            )}
          </section>
        ))}
      </div>
    );
  };

  const renderBulkForm = () => (
    <div className="shared-bulk-content">
      {config.bulkSharedSections?.length > 0 && (
        <div className="shared-bulk-shared-fields">
          {config.bulkSharedSections.map((section) => (
            <section
              className="shared-form-section"
              key={section.key}
            >
              {(section.title || section.description) && (
                <div className="shared-form-section-heading">
                  {section.title && <h3>{section.title}</h3>}
                  {section.description && <p>{section.description}</p>}
                </div>
              )}

              <div className="shared-form-fields">
                {(section.fields || []).map((field) =>
                  renderField(field, values, onChange)
                )}
              </div>

              {section.note && (
                <p className="shared-form-note">{section.note}</p>
              )}
            </section>
          ))}
        </div>
      )}

      <div className="shared-bulk-heading">
        <div>
          <h3>{config.bulkTitle || "Bulk registration"}</h3>
          <p>
            {config.bulkDescription ||
              "Add multiple records in one submission."}
          </p>
        </div>

        <span className="shared-bulk-count">
          {rows.length} / {maxRows}
        </span>
      </div>

      {rows.map((row, index) => (
        <section
          className="shared-bulk-row"
          key={row._rowID || index}
        >
          <div className="shared-bulk-row-heading">
            <strong>Record {index + 1}</strong>

            <button
              type="button"
              onClick={() => removeRow(index)}
              disabled={isDisabled}
              aria-label={`Remove record ${index + 1}`}
            >
              <Trash2 size={15} />
              Remove
            </button>
          </div>

          <div className="shared-form-fields">
            {getFields("bulk").map((field) =>
              renderField(
                field,
                row,
                (key, value) => updateRow(index, key, value)
              )
            )}
          </div>
        </section>
      ))}

      <button
        type="button"
        className="shared-bulk-add"
        onClick={addRow}
        disabled={isDisabled || rows.length >= maxRows}
      >
        <Plus size={16} />
        Add another record
      </button>
    </div>
  );

  const renderCsvForm = () => (
    <div className="shared-csv-content">
      <div className="shared-csv-heading">
        <span className="shared-csv-icon">
          <FileSpreadsheet size={23} />
        </span>

        <div>
          <h3>{config.csvTitle || "Import records from CSV"}</h3>
          <p>
            {csvDescription ||
              config.csvDescription ||
              "Choose a CSV file containing the records you want to import."}
          </p>
        </div>
      </div>

      <label className="shared-upload-dropzone shared-csv-dropzone">
        <input
          type="file"
          accept={config.csv?.accept || ".csv,text/csv"}
          disabled={isDisabled}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onCsvFileChange?.(file);
            event.target.value = "";
          }}
        />

        <span className="shared-upload-icon">
          <Upload size={20} />
        </span>

        <span className="shared-upload-copy">
          <strong>{csvFile?.name || "Choose CSV file"}</strong>
          <small>{csvFile ? "File selected" : "CSV files only"}</small>
        </span>
      </label>

      <div className="shared-csv-actions">
        {onDownloadTemplate && (
          <button
            type="button"
            className="shared-secondary-action"
            onClick={onDownloadTemplate}
            disabled={isDisabled}
          >
            <Download size={16} />
            Download template
          </button>
        )}

        {onImportCsv && (
          <button
            type="button"
            className="shared-primary-action"
            onClick={onImportCsv}
            disabled={isDisabled || !csvFile}
          >
            <Upload size={16} />
            {importing ? "Importing..." : "Import CSV"}
          </button>
        )}
      </div>
    </div>
  );

  const resolvedTitle =
    title ||
    config.title ||
    (activeVariant === "edit"
      ? `Edit ${config.singular || "record"}`
      : `Create ${config.singular || "record"}`);

  const resolvedSubmitLabel =
    submitLabel ||
    (activeVariant === "edit"
      ? "Save changes"
      : `Save ${config.singular || "record"}`);

  const content = (
    <>
      <div className="shared-form-topbar">
        <button
          type="button"
          className="shared-form-back"
          onClick={onBack}
          disabled={isDisabled}
        >
          <ArrowLeft size={17} />
          {backLabel}
        </button>

        <div className="shared-form-heading">
          <span className="shared-form-eyebrow">{eyebrow}</span>
          <h2>{resolvedTitle}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>

      {showModeTabs && (
        <div className="shared-form-mode-tabs">
          {modeOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className={
                activeVariant === option.value ? "selected" : ""
              }
              onClick={() => onModeChange?.(option.value)}
              disabled={isDisabled}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="shared-form-alert error-alert" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="shared-form-alert success-alert" role="status">
          {notice}
        </div>
      )}

      <div className="shared-form-content">
        {activeVariant === "bulk"
          ? renderBulkForm()
          : activeVariant === "csv"
            ? renderCsvForm()
            : renderSections(
                activeVariant === "edit" ? "edit" : "single",
                values,
                onChange
              )}
      </div>

      {activeVariant !== "csv" && (
        <div className="shared-form-actions">
          {onCancel && (
            <button
              type="button"
              className="shared-secondary-action"
              onClick={onCancel}
              disabled={isDisabled}
            >
              {cancelLabel}
            </button>
          )}

          {onSubmit && (
            <button
              type="submit"
              className="shared-primary-action"
              disabled={isDisabled}
            >
              <Save size={16} />
              {saving ? "Saving..." : resolvedSubmitLabel}
            </button>
          )}
        </div>
      )}
    </>
  );

  return (
    <section className={`shared-form-card ${className}`}>
      {onSubmit && activeVariant !== "csv" ? (
        <form onSubmit={onSubmit} encType="multipart/form-data">
          {content}
        </form>
      ) : (
        content
      )}
    </section>
  );
}

export default RegistrationForm;