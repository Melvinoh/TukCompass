import AcademicManager from "../../components/AcademicManager/AcademicManager";
import { facultyConfig } from "../../config/academicConfig";
import "./Faculties.css";

function Faculties() {
  return <AcademicManager config={facultyConfig} />;
}

export default Faculties;
