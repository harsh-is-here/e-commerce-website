import userModel from "../models/user_model.js";
import validator from "validator";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {v2 as cloudinary} from "cloudinary";

const createToken = (id) => {

  return jwt.sign({id},process.env.JWT_SECRET)

}

const getProfileData = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  profilePhotoUrl: user.profilePhotoUrl || '',
  address: user.address || {},
  createdAt: user.createdAt
})

const getProfile = async (req,res) => {
  try {
    const user = await userModel.findById(req.userId).select('name email profilePhotoUrl address createdAt')
    if (!user) {
      return res.status(404).json({success: false, message: 'User not found'})
    }

    return res.json({success: true, profile: getProfileData(user)})
  } catch (error) {
    console.error('Could not load user profile:', error)
    return res.status(500).json({success: false, message: 'Could not load your profile'})
  }
}

const updateProfile = async (req,res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  const email = typeof req.body.email === 'string' ? req.body.email.trim() : ''

  if (!name || name.length > 80) {
    return res.status(400).json({success: false, message: 'Name must be between 1 and 80 characters'})
  }
  if (!validator.isEmail(email)) {
    return res.status(400).json({success: false, message: 'Please enter a valid email'})
  }

  try {
    const emailOwner = await userModel.findOne({email, _id: {$ne: req.userId}}).select('_id')
    if (emailOwner) {
      return res.status(409).json({success: false, message: 'That email is already in use'})
    }

    const user = await userModel.findByIdAndUpdate(
      req.userId,
      {name, email},
      {new: true, runValidators: true, select: 'name email profilePhotoUrl address createdAt'}
    )
    if (!user) {
      return res.status(404).json({success: false, message: 'User not found'})
    }

    return res.json({success: true, profile: getProfileData(user), message: 'Profile updated'})
  } catch (error) {
    console.error('Could not update user profile:', error)
    return res.status(500).json({success: false, message: 'Could not update your profile'})
  }
}

const updateAddress = async (req,res) => {
  const addressFields = {
    firstName: 80,
    lastName: 80,
    email: 254,
    street: 200,
    city: 100,
    state: 100,
    zipCode: 20,
    country: 100,
    phone: 32
  }
  const submittedAddress = req.body.address

  if (!submittedAddress || typeof submittedAddress !== 'object' || Array.isArray(submittedAddress)) {
    return res.status(400).json({success: false, message: 'Enter a valid delivery address'})
  }

  const address = Object.fromEntries(
    Object.entries(addressFields).map(([field]) => [
      field,
      typeof submittedAddress[field] === 'string' ? submittedAddress[field].trim() : ''
    ])
  )

  if (Object.entries(addressFields).some(([field, maxLength]) =>
    !address[field] || address[field].length > maxLength
  )) {
    return res.status(400).json({success: false, message: 'Complete all address fields using valid lengths'})
  }
  if (!validator.isEmail(address.email)) {
    return res.status(400).json({success: false, message: 'Enter a valid address email'})
  }

  try {
    const user = await userModel.findByIdAndUpdate(
      req.userId,
      {address},
      {new: true, runValidators: true, select: 'name email profilePhotoUrl address createdAt'}
    )
    if (!user) {
      return res.status(404).json({success: false, message: 'User not found'})
    }

    return res.json({success: true, profile: getProfileData(user), message: 'Delivery address updated'})
  } catch (error) {
    console.error('Could not update delivery address:', error)
    return res.status(500).json({success: false, message: 'Could not update your delivery address'})
  }
}

const updateProfilePhoto = async (req,res) => {
  if (!req.file) {
    return res.status(400).json({success: false, message: 'Choose a photo to upload'})
  }

  try {
    const user = await userModel.findById(req.userId)
    if (!user) {
      return res.status(404).json({success: false, message: 'User not found'})
    }

    const result = await new Promise((resolve,reject) => {
      const upload = cloudinary.uploader.upload_stream({
        folder: 'customer-profiles',
        public_id: `${user._id}/avatar`,
        overwrite: true,
        invalidate: true,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        transformation: [{width: 512, height: 512, crop: 'fill', gravity: 'face'}]
      }, (error, uploadedImage) => {
        if (error) reject(error)
        else resolve(uploadedImage)
      })
      upload.end(req.file.buffer)
    })

    user.profilePhotoUrl = result.secure_url
    await user.save()

    return res.json({
      success: true,
      profile: getProfileData(user),
      message: 'Profile photo updated'
    })
  } catch (error) {
    console.error('Could not update profile photo:', error)
    return res.status(502).json({success: false, message: 'Could not upload your profile photo'})
  }
}

//Route for user login
const loginUser = async (req,res) => {
  try {

    const {email,password} = req.body;
    const user = await userModel.findOne({email})

    if(!user){
      return res.json({success:false,message:"User doesn't exist"})


    }

    const isMatch = await bcrypt.compare(password,user.password);

    if (isMatch){
      const token = createToken(user._id)
      res.json({success:true,token})

    }
    else {
      res.json({success:false,message:"invalid credentials"})
    }
    
  } catch (error) {
    console.log(error);
    res.json({success:false,message:error.message})
    
  }


}


//Route for user register


const registerUser = async (req,res) => {

  try {
    const {name,email,password} = req.body;

    // checking user already exist or not
    const exists = await userModel.findOne({email});

    if(exists){
      return res.json({success:false, message:"User already exists"})
    }

    // validating email format and strong password
    if (!validator.isEmail(email)) {

      return res.json({success:false, message:"Please enter a valid email"})


      
    }
    if (password.length < 8) {

      return res.json({success:false, message:"Please enter a strong password"})


      
    }

    // hasing user password 

    const salt = await bcrypt.genSalt(10)

    const hasedPassword = await bcrypt.hash(password,salt)

    const newUser = new userModel({
      name,
      email,
      password:hasedPassword
    })

    const user = await newUser.save()


    const token = createToken(user._id)

    res.json({success:true,token})


    



  } catch (error) {

    console.log(error);
    res.json({success:false,message:error.message})
    
    
  }

  

}

//Route for admin login

const adminLogin = async (req,res) =>{

  try {

    const {email,password}= req.body
    if( email === process.env.ADMIN_EMAIL && password=== process.env.ADMIN_PASSWORD){
      const token = jwt.sign(email+password,process.env.JWT_SECRET);
      res.json({success : true , token })
    }
    else{
      res.json({success : false , message : "Invalid Creditentials"})
    }
  } catch (error) {

    console.log(error);
    res.json({success: false, message: error.message})
    

    
  }



}

export { loginUser, registerUser, adminLogin, getProfile, updateProfile, updateAddress, updateProfilePhoto }