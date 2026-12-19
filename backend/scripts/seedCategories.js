import '../config/env.js'
import mongoose from 'mongoose'
import connectDB from '../config/mongodb.js'
import categoryModel from '../models/categoryModel.js'
import productModel from '../models/product_model.js'
import subcategoryModel from '../models/subcategoryModel.js'
import categorySeedData from '../utils/categorySeedData.js'
import slugify from '../utils/slugify.js'

const legacyAudienceSubcategory = new Map([
  ['men', "Men's Clothing"],
  ['women', "Women's Clothing"],
  ['kids', "Kids' Clothing"]
])

const findOrCreateCategory = async (name) => {
  const normalizedName = name.trim() || 'Uncategorized'
  const slug = slugify(normalizedName)
  let category = await categoryModel.findOne({slug})
  if (!category) {
    try {
      category = await categoryModel.create({name: normalizedName, slug})
    } catch (error) {
      if (error.code !== 11000) throw error
      category = await categoryModel.findOne({slug})
    }
  }
  return category
}

const findOrCreateSubcategory = async (name, categoryId) => {
  const normalizedName = name.trim() || 'General'
  const slug = slugify(normalizedName)
  let subcategory = await subcategoryModel.findOne({categoryId, slug})
  if (!subcategory) {
    try {
      subcategory = await subcategoryModel.create({name: normalizedName, slug, categoryId})
    } catch (error) {
      if (error.code !== 11000) throw error
      subcategory = await subcategoryModel.findOne({categoryId, slug})
    }
  }
  return subcategory
}

const seedInitialCategories = async () => {
  for (const entry of categorySeedData) {
    const slug = slugify(entry.name)
    let category = await categoryModel.findOne({slug})
    if (!category) {
      try {
        category = await categoryModel.create({name: entry.name, slug})
      } catch (error) {
        if (error.code !== 11000) throw error
        category = await categoryModel.findOne({slug})
      }
    }

    for (const name of entry.subcategories) {
      await findOrCreateSubcategory(name, category._id)
    }
  }
}

const migrateLegacyProducts = async () => {
  const legacyProducts = await productModel.collection.find({
    $or: [
      {categoryId: {$exists: false}},
      {subcategoryId: {$exists: false}}
    ]
  }).toArray()

  let migrated = 0
  for (const product of legacyProducts) {
    const legacyCategory = typeof product.category === 'string' ? product.category.trim() : ''
    const legacySubcategory = typeof product.subCategory === 'string' ? product.subCategory.trim() : ''
    const audienceSubcategory = legacyAudienceSubcategory.get(legacyCategory.toLowerCase())
    const parentName = audienceSubcategory ? 'Fashion and Clothing' : legacyCategory

    const category = product.categoryId
      ? await categoryModel.findById(product.categoryId)
      : await findOrCreateCategory(parentName)
    if (!category) {
      throw new Error(`Could not resolve a category for product ${product._id}`)
    }

    const subcategoryName = audienceSubcategory || legacySubcategory || 'General'
    const subcategory = product.subcategoryId
      ? await subcategoryModel.findById(product.subcategoryId)
      : await findOrCreateSubcategory(subcategoryName, category._id)
    if (!subcategory || String(subcategory.categoryId) !== String(category._id)) {
      throw new Error(`Could not resolve a matching subcategory for product ${product._id}`)
    }

    await productModel.collection.updateOne(
      {_id: product._id},
      {
        $set: {categoryId: category._id, subcategoryId: subcategory._id},
        $unset: {category: '', subCategory: ''}
      }
    )
    migrated += 1
  }
  return migrated
}

try {
  await connectDB()
  await seedInitialCategories()
  const migratedCount = await migrateLegacyProducts()
  console.log(`Seeded the initial category catalog and migrated ${migratedCount} legacy products.`)
} catch (error) {
  console.error('Category seeding or product migration failed:', error)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
