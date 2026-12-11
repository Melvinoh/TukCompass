import AcademicManager from "../../components/AcademicManager/AcademicManager";
import { departmentConfig } from "../../config/academicConfig";
import "./Departments.css";

function Departments() {
  return <AcademicManager config={departmentConfig} />;
}

export default Departments;
