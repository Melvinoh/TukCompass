import AcademicManager from "../../components/AcademicManager/AcademicManager";
import { courseConfig } from "../../config/academicConfig";
import "./Courses.css";

function Courses() {
  return (
    <div className="courses-page">
      <AcademicManager config={courseConfig} />
    </div>
  );
}

export default Courses;
