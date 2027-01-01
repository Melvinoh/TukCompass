import FloatingField from "../FloatingField/FloatingField";
import "./Filter.css";

function FilterSelect({
  label,
  value,
  onChange,
  options = [],
  disabled = false,
  placeholder,
  className = "",
}) {
  const normalizedOptions = options.map((option) => ({
    value: String(option.value ?? option.id ?? ""),
    label: option.label ?? option.name ?? "",
  }));

  return (
    <div className={`shared-filter-select ${className}`}>
      <FloatingField
        label={label}
        type="select"
        value={String(value ?? "")}
        onChange={onChange}
        options={normalizedOptions}
        disabled={disabled}
        placeholder={placeholder}
      />
    </div>
  );
}

export default FilterSelect;