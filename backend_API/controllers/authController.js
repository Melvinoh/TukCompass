import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { User } from "../modules/Users.js";

dotenv.config();

const secretKey = process.env.JWT_SECRET;

export const login = async (req, res) => {
  const userID = String(req.body.userID || "")
    .trim()
    .toUpperCase();

  const { password } = req.body;

  if (!userID || !password) {
    return res.status(400).json({
      message: "User ID and password are required.",
    });
  }

  try {
    const user = await User.findOne({
      where: { userID },
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid credentials.",
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid credentials.",
      });
    }

    if (user.status !== "active") {
      return res.status(403).json({
        message: "Your account is inactive. Contact the administrator.",
        code: "ACCOUNT_INACTIVE",
      });
    }

    if (!secretKey) {
      return res.status(500).json({
        message: "Authentication is not configured.",
      });
    }

    const token = jwt.sign(
      {
        userID: user.userID,
        role: user.role,
      },
      secretKey,
      { expiresIn: "10d" }
    );

    const safeUser = user.toJSON();
    delete safeUser.password;

    return res.status(200).json({
      message: "Login successful.",
      token,
      role: user.role,
      user: safeUser,
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
};