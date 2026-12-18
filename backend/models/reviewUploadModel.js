import mongoose from 'mongoose'

const reviewUploadSchema = new mongoose.Schema({
  uploadToken: {type: String, required: true, unique: true},
  userId: {type: String, required: true},
  productId: {type: String, required: true},
  folder: {type: String, required: true},
  fileName: {type: String, required: true},
  mimeType: {type: String, required: true},
  fileSize: {type: Number, required: true},
  fileId: {type: String},
  imageUrl: {type: String},
  status: {type: String, enum: ['pending', 'uploaded'], default: 'pending'},
  expiresAt: {type: Date, required: true, index: true}
})

const reviewUploadModel = mongoose.models.reviewUpload
  || mongoose.model('reviewUpload', reviewUploadSchema)

export default reviewUploadModel
