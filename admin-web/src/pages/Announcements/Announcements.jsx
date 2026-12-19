import CampusUpdatesManager from "../../components/CampusUpdatesManager/CampusUpdatesManager";
import { announcementConfig } from "../../config/campusUpdatesConfig";

function Announcements() {
    return <CampusUpdatesManager config={announcementConfig} />;
}

export default Announcements;
