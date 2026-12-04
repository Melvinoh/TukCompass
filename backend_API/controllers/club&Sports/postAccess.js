import { Posts } from "../../modules/club&sport/post.js";
import { CS_Posts } from "../../modules/club&sport/c&sPosts.js";
import { CS_Members } from "../../modules/club&sport/c&sMembers.js";

// Can this user see / interact with this post?
// Yes if they wrote it, or belong to any club or sport it is in.
export async function canAccessPost(userID, postID) {
  const post = await Posts.findByPk(postID, { attributes: ["postID", "userID"] });
  if (!post) return { ok: false, status: 404, message: "Post not found" };

  if (post.userID === userID) return { ok: true, post };

  const links = await CS_Posts.findAll({ where: { postID }, attributes: ["clubSportID"] });
  const clubIDs = links.map((l) => l.clubSportID);

  if (clubIDs.length > 0) {
    const membership = await CS_Members.findOne({
      where: { userID, clubSportID: clubIDs },
    });
    if (membership) return { ok: true, post };
  }

  return {
    ok: false,
    status: 403,
    message: "Only members of this club or sport can do that. Kindly enroll.",
  };
}