import { Likes } from "../../modules/club&sport/likes.js";
import { canAccessPost } from "./postAccess.js";


export const likePost = async (req, res) => {
  const { id } = req.params;
  const { userID } = req.user;

  try {
    const access = await canAccessPost(userID, id);
    if (!access.ok) {
      return res.status(access.status).json({ message: access.message });
    }

    const existingLike = await Likes.findOne({ where: { postID: id, userID } });

    if (existingLike) {
      await existingLike.destroy();
      const likesCount = await Likes.count({ where: { postID: id } });
      return res.status(200).json({
        message: "Post unliked successfully",
        liked: false,
        likesCount,
      });
    }

    let newLike = null;
    try {
      newLike = await Likes.create({ postID: id, userID });
    } catch (err) {
      
      if (err.name !== "SequelizeUniqueConstraintError") throw err;
    }

    const likesCount = await Likes.count({ where: { postID: id } });
    return res.status(201).json({
      message: "Post liked successfully",
      like: newLike,
      liked: true,
      likesCount,
    });
  } catch (error) {
    console.error("Error liking post:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getLikes = async (req, res) => {
  const { id } = req.params;
  const { userID } = req.user;

  try {
    const [likesCount, userLike] = await Promise.all([
      Likes.count({ where: { postID: id } }),
      Likes.findOne({ where: { postID: id, userID } }),
    ]);

    return res.status(200).json({
      postID: id,
      likesCount,
      liked: !!userLike,
    });
  } catch (error) {
    console.error("Error fetching likes:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};