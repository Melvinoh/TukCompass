import CampusUpdatesManager from "../../components/CampusUpdatesManager/CampusUpdatesManager";
import { eventConfig } from "../../config/campusUpdatesConfig";

function Events() {
    return <CampusUpdatesManager config={eventConfig} />;
}

export default Events;
