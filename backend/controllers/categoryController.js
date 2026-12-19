import mongoose from 'mongoose'
import categoryModel from '../models/categoryModel.js'
import subcategoryModel from '../models/subcategoryModel.js'
import slugify from '../utils/slugify.js'

const validId = (id) => mongoose.Types.ObjectId.isValid(id)

const readName = (value) => typeof value === 'string' ? value.trim() : ''

const duplicateNameResponse = (error, res) => {
  if (error.code === 11000) {
    return res.status(409).json({success: false, message: 'A category or subcategory with that name already exists'})
  }
  return null
}

const listCategories = async (_req, res) => {
  try {
    const categories = await categoryModel.find({isActive: true}).sort({name: 1}).lean()
    return res.json({success: true, categories})
  } catch (error) {
    console.error('Could not load active categories:', error)
    return res.status(500).json({success: false, message: 'Could not load categories'})
  }
}

const listAdminCategories = async (_req, res) => {
  try {
    const [categories, subcategories] = await Promise.all([
      categoryModel.find().sort({name: 1}).lean(),
      subcategoryModel.find().sort({name: 1}).lean()
    ])
    const subcategoriesByCategory = new Map()
    for (const subcategory of subcategories) {
      const key = String(subcategory.categoryId)
      const group = subcategoriesByCategory.get(key) || []
      group.push(subcategory)
      subcategoriesByCategory.set(key, group)
    }

    return res.json({
      success: true,
      categories: categories.map((category) => ({
        ...category,
        subcategories: subcategoriesByCategory.get(String(category._id)) || []
      }))
    })
  } catch (error) {
    console.error('Could not load admin categories:', error)
    return res.status(500).json({success: false, message: 'Could not load categories'})
  }
}

const listSubcategories = async (req, res, includeInactive = false) => {
  const {categoryId} = req.params
  if (!validId(categoryId)) {
    return res.status(400).json({success: false, message: 'A valid category ID is required'})
  }

  try {
    const category = await categoryModel.findById(categoryId).select('isActive')
    if (!category || (!includeInactive && !category.isActive)) {
      return res.status(404).json({success: false, message: 'Category not found'})
    }
    const filter = {categoryId}
    if (!includeInactive) filter.isActive = true
    const subcategories = await subcategoryModel.find(filter).sort({name: 1}).lean()
    return res.json({success: true, subcategories})
  } catch (error) {
    console.error('Could not load subcategories:', error)
    return res.status(500).json({success: false, message: 'Could not load subcategories'})
  }
}

const listActiveSubcategories = (req, res) => listSubcategories(req, res)
const listAdminSubcategories = (req, res) => listSubcategories(req, res, true)

const createCategory = async (req, res) => {
  const name = readName(req.body?.name)
  const slug = slugify(req.body?.slug || name)
  if (!name || !slug) {
    return res.status(400).json({success: false, message: 'A category name is required'})
  }

  try {
    const category = await categoryModel.create({
      name,
      slug,
      description: readName(req.body.description),
      image: readName(req.body.image)
    })
    return res.status(201).json({success: true, category})
  } catch (error) {
    const duplicateResponse = duplicateNameResponse(error, res)
    if (duplicateResponse) return duplicateResponse
    console.error('Could not create category:', error)
    return res.status(500).json({success: false, message: 'Could not create category'})
  }
}

const updateCategory = async (req, res) => {
  const {categoryId} = req.body || {}
  if (!validId(categoryId)) {
    return res.status(400).json({success: false, message: 'A valid category ID is required'})
  }

  const updates = {}
  if (req.body.name !== undefined) {
    updates.name = readName(req.body.name)
    updates.slug = slugify(req.body.slug || updates.name)
    if (!updates.name || !updates.slug) {
      return res.status(400).json({success: false, message: 'A category name is required'})
    }
  }
  if (req.body.description !== undefined) updates.description = readName(req.body.description)
  if (req.body.image !== undefined) updates.image = readName(req.body.image)
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({success: false, message: 'No category changes were provided'})
  }

  try {
    const category = await categoryModel.findByIdAndUpdate(categoryId, updates, {new: true, runValidators: true})
    if (!category) return res.status(404).json({success: false, message: 'Category not found'})
    return res.json({success: true, category})
  } catch (error) {
    const duplicateResponse = duplicateNameResponse(error, res)
    if (duplicateResponse) return duplicateResponse
    console.error('Could not update category:', error)
    return res.status(500).json({success: false, message: 'Could not update category'})
  }
}

const updateCategoryStatus = async (req, res) => {
  const {categoryId, isActive} = req.body || {}
  if (!validId(categoryId) || typeof isActive !== 'boolean') {
    return res.status(400).json({success: false, message: 'A valid category ID and active status are required'})
  }

  try {
    const category = await categoryModel.findByIdAndUpdate(categoryId, {isActive}, {new: true})
    if (!category) return res.status(404).json({success: false, message: 'Category not found'})
    return res.json({
      success: true,
      category,
      message: isActive
        ? 'Category activated'
        : 'Category deactivated. Existing products remain assigned but are hidden from shoppers.'
    })
  } catch (error) {
    console.error('Could not update category status:', error)
    return res.status(500).json({success: false, message: 'Could not update category status'})
  }
}

const createSubcategory = async (req, res) => {
  const name = readName(req.body?.name)
  const {categoryId} = req.body || {}
  const slug = slugify(req.body?.slug || name)
  if (!name || !slug || !validId(categoryId)) {
    return res.status(400).json({success: false, message: 'A category and subcategory name are required'})
  }

  try {
    const category = await categoryModel.findOne({_id: categoryId, isActive: true})
    if (!category) {
      return res.status(400).json({success: false, message: 'Choose an active category for this subcategory'})
    }
    const subcategory = await subcategoryModel.create({name, slug, categoryId})
    return res.status(201).json({success: true, subcategory})
  } catch (error) {
    const duplicateResponse = duplicateNameResponse(error, res)
    if (duplicateResponse) return duplicateResponse
    console.error('Could not create subcategory:', error)
    return res.status(500).json({success: false, message: 'Could not create subcategory'})
  }
}

const updateSubcategory = async (req, res) => {
  const {subcategoryId} = req.body || {}
  if (!validId(subcategoryId)) {
    return res.status(400).json({success: false, message: 'A valid subcategory ID is required'})
  }

  const updates = {}
  if (req.body.name !== undefined) {
    updates.name = readName(req.body.name)
    updates.slug = slugify(req.body.slug || updates.name)
    if (!updates.name || !updates.slug) {
      return res.status(400).json({success: false, message: 'A subcategory name is required'})
    }
  }
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({success: false, message: 'No subcategory changes were provided'})
  }

  try {
    const subcategory = await subcategoryModel.findByIdAndUpdate(subcategoryId, updates, {new: true, runValidators: true})
    if (!subcategory) return res.status(404).json({success: false, message: 'Subcategory not found'})
    return res.json({success: true, subcategory})
  } catch (error) {
    const duplicateResponse = duplicateNameResponse(error, res)
    if (duplicateResponse) return duplicateResponse
    console.error('Could not update subcategory:', error)
    return res.status(500).json({success: false, message: 'Could not update subcategory'})
  }
}

const updateSubcategoryStatus = async (req, res) => {
  const {subcategoryId, isActive} = req.body || {}
  if (!validId(subcategoryId) || typeof isActive !== 'boolean') {
    return res.status(400).json({success: false, message: 'A valid subcategory ID and active status are required'})
  }

  try {
    const subcategory = await subcategoryModel.findByIdAndUpdate(subcategoryId, {isActive}, {new: true})
    if (!subcategory) return res.status(404).json({success: false, message: 'Subcategory not found'})
    return res.json({
      success: true,
      subcategory,
      message: isActive
        ? 'Subcategory activated'
        : 'Subcategory deactivated. Existing products remain assigned but are hidden from shoppers.'
    })
  } catch (error) {
    console.error('Could not update subcategory status:', error)
    return res.status(500).json({success: false, message: 'Could not update subcategory status'})
  }
}

export {
  createCategory,
  createSubcategory,
  listActiveSubcategories,
  listAdminCategories,
  listAdminSubcategories,
  listCategories,
  updateCategory,
  updateCategoryStatus,
  updateSubcategory,
  updateSubcategoryStatus
}
