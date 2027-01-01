import FloatingField from "../FloatingField/FloatingField";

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
    value: option.value ?? option.id ?? "",
    label: option.label ?? option.name ?? "",
  }));

  return (
    <div className={`shared-filter-select ${className}`}>
      <FloatingField
        label={label}
        type="select"
        value={value ?? ""}
        onChange={onChange}
        options={normalizedOptions}
        disabled={disabled}
      />
    </div>
  );
}

export default FilterSelect;
