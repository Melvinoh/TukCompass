import AcademicManager from "../../components/AcademicManager/AcademicManager";
import { schoolConfig } from "../../config/academicConfig";
import "./Schools.css";

function Schools() {
  return <AcademicManager config={schoolConfig} />;
}

export default Schools;
