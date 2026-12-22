import express from 'express';

import {
  loginUser,
  registerUser,
  adminLogin,
  getProfile,
  updateProfile,
  updateProfilePhoto
} from '../controllers/userController.js';
import authUser from '../middleware/auth.js'
import {uploadProfilePhoto} from '../middleware/multer.js'

const userRouter = express.Router();

userRouter.post('/register',registerUser)
userRouter.post('/login',loginUser)
userRouter.post('/admin',adminLogin)
userRouter.get('/profile',authUser,getProfile)
userRouter.put('/profile',authUser,updateProfile)
userRouter.post('/profile/photo',authUser,uploadProfilePhoto,updateProfilePhoto)

export default userRouter
