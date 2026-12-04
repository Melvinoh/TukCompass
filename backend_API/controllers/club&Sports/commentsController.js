import { User } from "../../modules/Users.js";
import { Comments } from "../../modules/club&sport/comments.js";
import { Posts } from "../../modules/club&sport/post.js";
import { canAccessPost } from "./postAccess.js";

export const addComment = async (req, res) => {
  const { postID } = req.body;
  const description = (req.body.description || "").trim();
  const userID = req.user.userID;

  if (!postID || !description) {
    return res.status(400).json({ message: "postID and a comment are required" });
  }
  if (description.length > 255) {
    return res.status(400).json({ message: "Comment is too long (max 255 characters)" });
  }

  try {
    const access = await canAccessPost(userID, postID);
    if (!access.ok) {
      return res.status(access.status).json({ message: access.message });
    }

    const newComment = await Comments.create({ description, postID, userID });

    return res.status(201).json({
      message: "Comment added successfully",
      comment: newComment,
    });
  } catch (error) {
    console.error("Error adding comment:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getComments = async (req, res) => {
  const { postID } = req.body;

  if (!postID) {
    return res.status(400).json({ message: "postID is required" });
  }

  try {
    const comments = await Comments.findAll({
      where: { postID },
      attributes: ["commentID", "description", "createdAt", "userID"],
      include: [
        {
          model: User,
          attributes: ["fname", "sname", "profileUrl", "userID"],
        },
      ],
      order: [["createdAt", "ASC"]],
    });

    // No comments yet is not an error
    return res.status(200).json({
      comments,
      count: comments.length,
    });
  } catch (error) {
    console.error("Error fetching comments:", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// The comment's author, or the author of the post it's on, can delete it
export const deleteComment = async (req, res) => {
  const { id } = req.params;
  const userID = req.user.userID;

  try {
    const comment = await Comments.findByPk(id);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    if (comment.userID !== userID) {
      const post = await Posts.findByPk(comment.postID, { attributes: ["postID", "userID"] });
      if (!post || post.userID !== userID) {
        return res.status(403).json({ message: "You can't delete this comment" });
      }
    }

    await comment.destroy();
    return res.status(200).json({ message: "Comment deleted successfully" });
  } catch (error) {
    console.error("Error deleting comment:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};