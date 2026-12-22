import multer from "multer";

const storage = multer.diskStorage({
  filename:function(req,file,callback){

    callback(null,file.originalname)

  }
})

const upload = multer({storage})

const profilePhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {fileSize: 5 * 1024 * 1024},
  fileFilter: (req,file,callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return callback(new Error('Only JPG, PNG, and WebP photos are allowed'))
    }
    return callback(null, true)
  }
}).single('profilePhoto')

export const uploadProfilePhoto = (req,res,next) => {
  profilePhotoUpload(req,res,(error) => {
    if (error) {
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'Profile photos must be 5 MB or smaller'
        : error.message
      return res.status(400).json({success: false, message})
    }
    return next()
  })
}

export default upload

