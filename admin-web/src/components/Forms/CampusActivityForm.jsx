import RegistrationForm from "./RegistrationForm";

function CampusActivityForm({
  title,
  description,
  onBack,
  children,
  actions,
  editing = false,
  className = "",
}) {
  return (
    <RegistrationForm
      eyebrow="CAMPUS LIFE MANAGEMENT"
      title={title}
      description={description}
      backLabel="Back to activities"
      onBack={onBack}
      showModeTabs={false}
      actions={actions}
      className={`campus-activity-form ${className}`}
    >
      <div className="campus-activity-form-content">
        {children}
      </div>
    </RegistrationForm>
  );
}

export default CampusActivityForm;
