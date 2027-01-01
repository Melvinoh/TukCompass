import RegistrationForm from "./RegistrationForm";

function CampusActivityForm({
  config,
  values,
  onChange,
  lookups,
  files,
  previews,
  onFileChange,
  onRemoveFile,
  onBack,
  onSubmit,
  title,
  description,
  actions,
  disabled = false,
  className = "",
}) {
  return (
    <RegistrationForm
      config={config}
      values={values}
      onChange={onChange}
      lookups={lookups}
      files={files}
      previews={previews}
      onFileChange={onFileChange}
      onRemoveFile={onRemoveFile}
      onBack={onBack}
      onSubmit={onSubmit}
      title={title}
      description={description}
      eyebrow="CAMPUS LIFE MANAGEMENT"
      backLabel="Back to activities"
      actions={actions}
      disabled={disabled}
      className={`campus-activity-form ${className}`}
    />
  );
}

export default CampusActivityForm;