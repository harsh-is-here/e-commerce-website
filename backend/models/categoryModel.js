import mongoose from 'mongoose'

const categorySchema = new mongoose.Schema({
  name: {type: String, required: true, trim: true},
  slug: {type: String, required: true, unique: true, trim: true, lowercase: true},
  description: {type: String, default: '', trim: true},
  image: {type: String, default: '', trim: true},
  isActive: {type: Boolean, default: true}
}, {timestamps: true})

categorySchema.index({isActive: 1, name: 1})

const categoryModel = mongoose.models.category || mongoose.model('category', categorySchema)

export default categoryModel
