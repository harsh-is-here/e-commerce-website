import mongoose from 'mongoose'

const subcategorySchema = new mongoose.Schema({
  name: {type: String, required: true, trim: true},
  slug: {type: String, required: true, trim: true, lowercase: true},
  categoryId: {type: mongoose.Schema.Types.ObjectId, ref: 'category', required: true},
  isActive: {type: Boolean, default: true}
}, {timestamps: true})

subcategorySchema.index({categoryId: 1, slug: 1}, {unique: true})
subcategorySchema.index({categoryId: 1, isActive: 1, name: 1})

const subcategoryModel = mongoose.models.subcategory || mongoose.model('subcategory', subcategorySchema)

export default subcategoryModel
