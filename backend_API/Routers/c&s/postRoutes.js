import express from 'express';
import { authenticate } from '../../middlewares/Authenticate.js';
import { upload } from '../../middlewares/upload.js';
import { addpost, deletePost, getPosts, sharePost } from '../../controllers/club&Sports/postController.js';

const router = express.Router();

router.post('/addPost', authenticate, upload.single('image'), addpost);
router.delete('/deletePost/:id', authenticate, deletePost);
router.get('/getPosts/:id', authenticate, getPosts);
router.post('/sharePost', authenticate, sharePost);

export default router;