import "./Filter.css";

function FilterChips({
  label,
  value = "",
  options = [],
  onChange,
  allLabel = "All",
  disabled = false,
  emptyMessage = "No filters available.",
  className = "",
}) {
  const selectedValue = String(value ?? "");

  return (
    <section className={`shared-filter-chips ${className}`}>
      {label && (
        <div className="shared-filter-chips-label">
          {label}
        </div>
      )}

      <div className="shared-filter-chips-list">
        <button
          type="button"
          className={`shared-filter-chip ${
            selectedValue === "" ? "selected" : ""
          }`}
          onClick={() => onChange?.("")}
          disabled={disabled}
          aria-pressed={selectedValue === ""}
        >
          {allLabel}
        </button>

        {options.map((option) => {
          const optionValue = String(
            option.value ?? option.id ?? ""
          );

          const selected = selectedValue === optionValue;

          return (
            <button
              type="button"
              key={optionValue}
              className={`shared-filter-chip ${
                selected ? "selected" : ""
              }`}
              onClick={() => onChange?.(optionValue)}
              disabled={disabled}
              aria-pressed={selected}
            >
              {option.label ?? option.name ?? optionValue}
            </button>
          );
        })}

        {options.length === 0 && (
          <span className="shared-filter-empty">
            {emptyMessage}
          </span>
        )}
      </div>
    </section>
  );
}

export default FilterChips;