import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { User } from '../modules/Users.js';

dotenv.config();
const secretKey = process.env.JWT_SECRET;

export const login = async (req, res) => {
  const { userID, password } = req.body; // no role from the client

  if (!userID || !password) {
    return res.status(400).json({ message: 'UserID and password are required' });
  }

  try {
    const user = await User.findOne({ where: { userID } });

    // Same message for both cases so attackers can't tell which IDs exist
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign(
      { userID: user.userID, role: user.role },
      secretKey,
      { expiresIn: '10d' }
    );
    const { password: _omit, ...safeUser } = user.toJSON();

    return res.status(200).json({
      message: 'Login successful',
      token,
      role: user.role, 
      user: safeUser,
    });
  } catch (error) {
    console.error('Error during login:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};