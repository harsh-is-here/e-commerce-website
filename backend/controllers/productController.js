import {v2 as cloudinary} from "cloudinary";
import mongoose from 'mongoose'
import productModel from "../models/product_model.js";
import categoryModel from '../models/categoryModel.js'
import subcategoryModel from '../models/subcategoryModel.js'
import userModel from "../models/user_model.js";
import reviewUploadModel from "../models/reviewUploadModel.js";
import {MAX_REVIEW_IMAGES} from "../utils/reviewImageValidation.js";

const parseSizes = (sizes) => {
  let parsedSizes = []
  try {
    if (sizes) parsedSizes = Array.isArray(sizes) ? sizes : JSON.parse(sizes)
  } catch {
    return {error: 'Product sizes must be a valid list'}
  }
  if (!Array.isArray(parsedSizes) || parsedSizes.some((size) => typeof size !== 'string')) {
    return {error: 'Product sizes must be a valid list'}
  }
  return {sizes: parsedSizes}
}

const validateCategorySelection = async (categoryId, subcategoryId, existingProduct = null) => {
  if (!mongoose.Types.ObjectId.isValid(categoryId) || !mongoose.Types.ObjectId.isValid(subcategoryId)) {
    return {error: 'Select a valid category and subcategory'}
  }

  const [category, subcategory] = await Promise.all([
    categoryModel.findById(categoryId),
    subcategoryModel.findById(subcategoryId)
  ])
  if (!category || !subcategory) {
    return {error: 'The selected category or subcategory does not exist'}
  }
  if (String(subcategory.categoryId) !== String(category._id)) {
    return {error: 'The selected subcategory does not belong to this category'}
  }

  const sameSelection = existingProduct
    && String(existingProduct.categoryId) === String(category._id)
    && String(existingProduct.subcategoryId) === String(subcategory._id)
  if ((!category.isActive || !subcategory.isActive) && !sameSelection) {
    return {error: 'Select an active category and subcategory'}
  }

  return {category, subcategory}
}

const productPopulate = (query) => query
  .populate({path: 'categoryId', select: 'name slug isActive'})
  .populate({path: 'subcategoryId', select: 'name slug categoryId isActive'})

const getUploadedImageUrls = async (files = {}) => {
  const images = ['image1', 'image2', 'image3', 'image4']
    .map((key) => files[key]?.[0])
    .filter(Boolean)
  return Promise.all(images.map(async (item) => {
    const result = await cloudinary.uploader.upload(item.path, {resource_type: 'image'})
    return result.secure_url
  }))
}

const addProduct = async (req, res) => {
  try {
    const {name, description, price, categoryId, subcategoryId, sizes, bestseller} = req.body
    const selection = await validateCategorySelection(categoryId, subcategoryId)
    if (selection.error) return res.status(400).json({success: false, message: selection.error})

    const parsedSizes = parseSizes(sizes)
    if (parsedSizes.error) return res.status(400).json({success: false, message: parsedSizes.error})

    const imageUrls = await getUploadedImageUrls(req.files)
    const product = new productModel({
      name,
      description,
      categoryId: selection.category._id,
      subcategoryId: selection.subcategory._id,
      price: Number(price),
      bestseller: bestseller === "true",
      sizes: parsedSizes.sizes,
      image: imageUrls,
      date: Date.now()
    })
    await product.save()
    return res.status(201).json({success: true, message: 'Product Added'})
  } catch (error) {
    console.error('Could not add product:', error)
    return res.status(500).json({success: false, message: error.message})
  }
}

const updateProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
      return res.status(400).json({success: false, message: 'A valid product ID is required'})
    }
    const product = await productModel.findById(req.params.productId)
    if (!product) return res.status(404).json({success: false, message: 'Product not found'})

    const {name, description, price, categoryId, subcategoryId, sizes, bestseller} = req.body
    const selection = await validateCategorySelection(categoryId, subcategoryId, product)
    if (selection.error) return res.status(400).json({success: false, message: selection.error})

    const parsedSizes = parseSizes(sizes)
    if (parsedSizes.error) return res.status(400).json({success: false, message: parsedSizes.error})

    const newImageCount = Object.values(req.files || {}).reduce((count, images) => count + images.length, 0)
    if (product.image.length + newImageCount > 4) {
      return res.status(400).json({success: false, message: 'A product can have up to 4 images'})
    }
    const newImages = await getUploadedImageUrls(req.files)

    product.name = name
    product.description = description
    product.price = Number(price)
    product.categoryId = selection.category._id
    product.subcategoryId = selection.subcategory._id
    product.sizes = parsedSizes.sizes
    product.bestseller = bestseller === 'true'
    product.image = [...product.image, ...newImages]
    await product.save()

    return res.json({success: true, message: 'Product Updated'})
  } catch (error) {
    console.error('Could not update product:', error)
    return res.status(500).json({success: false, message: error.message})
  }
}

const validateProductFilters = (query) => {
  const {categoryId, subcategoryId} = query
  if (categoryId && !mongoose.Types.ObjectId.isValid(categoryId)) {
    return 'A valid category ID is required'
  }
  if (subcategoryId && !mongoose.Types.ObjectId.isValid(subcategoryId)) {
    return 'A valid subcategory ID is required'
  }
  return null
}

const listProducts = async (req, res, includeInactive = false) => {
  const filterError = validateProductFilters(req.query)
  if (filterError) return res.status(400).json({success: false, message: filterError})

  if (req.query.categoryId && req.query.subcategoryId) {
    try {
      const subcategory = await subcategoryModel.findById(req.query.subcategoryId).select('categoryId')
      if (!subcategory || String(subcategory.categoryId) !== String(req.query.categoryId)) {
        return res.status(400).json({success: false, message: 'The subcategory does not belong to this category'})
      }
    } catch (error) {
      console.error('Could not validate product category filters:', error)
      return res.status(500).json({success: false, message: 'Could not validate product filters'})
    }
  }

  const filter = {}
  if (req.query.categoryId) filter.categoryId = req.query.categoryId
  if (req.query.subcategoryId) filter.subcategoryId = req.query.subcategoryId

  try {
    const products = await productPopulate(productModel.find(filter).sort({date: -1})).lean()
    const visibleProducts = includeInactive
      ? products
      : products.filter((product) => product.categoryId?.isActive && product.subcategoryId?.isActive)
    return res.json({success: true, products: visibleProducts})
  } catch (error) {
    console.error('Could not list products:', error)
    return res.status(500).json({success: false, message: 'Could not load products'})
  }
}

const listAdminProducts = (req, res) => listProducts(req, res, true)

const productsByCategory = (req, res) => {
  return listProducts({...req, query: {...req.query, categoryId: req.params.categoryId}}, res)
}

const productsBySubcategory = (req, res) => {
  return listProducts({
    ...req,
    query: {
      ...req.query,
      categoryId: req.params.categoryId,
      subcategoryId: req.params.subcategoryId
    }
  }, res)
}

const removeProduct = async (req, res) => {
  try {
    const product = await productModel.findByIdAndDelete(req.body.id)
    if (!product) return res.status(404).json({success: false, message: 'Product not found'})
    return res.json({success: true, message: 'Product Removed'})
  } catch (error) {
    console.error('Could not remove product:', error)
    return res.status(500).json({success: false, message: error.message})
  }
}

const singleProduct = async (req, res) => {
  const {productId} = req.body
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return res.status(400).json({success: false, message: 'A valid product ID is required'})
  }

  try {
    const product = await productPopulate(productModel.findOne({_id: productId})).lean()
    if (!product || !product.categoryId?.isActive || !product.subcategoryId?.isActive) {
      return res.status(404).json({success: false, message: 'Product not found'})
    }
    return res.json({success: true, product})
  } catch (error) {
    console.error('Could not load product:', error)
    return res.status(500).json({success: false, message: 'Could not load product'})
  }
}

const adminSingleProduct = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
    return res.status(400).json({success: false, message: 'A valid product ID is required'})
  }

  try {
    const product = await productPopulate(productModel.findById(req.params.productId)).lean()
    if (!product) return res.status(404).json({success: false, message: 'Product not found'})
    return res.json({success: true, product})
  } catch (error) {
    console.error('Could not load product for editing:', error)
    return res.status(500).json({success: false, message: 'Could not load product'})
  }
}

const addReview = async (req,res) => {
  try {
    const {productId, rating, comment, images = [], userId} = req.body
    const numericRating = Number(rating)
    const reviewComment = typeof comment === 'string' ? comment.trim() : ''

    if (!productId || !Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({success: false, message: 'Please provide a product and a rating from 1 to 5'})
    }

    if (!reviewComment || reviewComment.length > 1000) {
      return res.status(400).json({success: false, message: 'Review must be between 1 and 1000 characters'})
    }

    if (!Array.isArray(images) || images.length > MAX_REVIEW_IMAGES) {
      return res.status(400).json({success: false, message: 'A review can include up to 3 images'})
    }

    if (images.some((image) =>
      !image
      || typeof image.uploadToken !== 'string'
      || typeof image.fileId !== 'string'
      || typeof image.imageUrl !== 'string'
    )) {
      return res.status(400).json({success: false, message: 'Review images must be uploaded and verified first'})
    }

    const uploadTokens = images.map((image) => image.uploadToken)
    const fileIds = images.map((image) => image.fileId)
    if (new Set(uploadTokens).size !== uploadTokens.length || new Set(fileIds).size !== fileIds.length) {
      return res.status(400).json({success: false, message: 'Duplicate review images are not allowed'})
    }

    const [product, user] = await Promise.all([
      productModel.findById(productId),
      userModel.findById(userId).select('name')
    ])

    if (!product) {
      return res.status(404).json({success: false, message: 'Product not found'})
    }

    if (!user) {
      return res.status(401).json({success: false, message: 'User not found. Please sign in again'})
    }

    if (product.reviews.some((review) => review.userId === userId)) {
      return res.status(409).json({success: false, message: 'You have already reviewed this product'})
    }

    let verifiedImages = []
    if (images.length > 0) {
      const uploads = await reviewUploadModel.find({
        uploadToken: {$in: uploadTokens},
        userId,
        productId,
        status: 'uploaded',
        expiresAt: {$gt: new Date()}
      })

      if (uploads.length !== images.length) {
        return res.status(400).json({success: false, message: 'One or more review image uploads are invalid or expired'})
      }

      const uploadsByToken = new Map(uploads.map((upload) => [upload.uploadToken, upload]))
      verifiedImages = images.map((image) => {
        const upload = uploadsByToken.get(image.uploadToken)
        if (!upload || upload.fileId !== image.fileId || upload.imageUrl !== image.imageUrl) {
          throw new Error('Review image metadata does not match the verified upload')
        }

        return {imageUrl: upload.imageUrl, fileId: upload.fileId}
      })
    }

    product.reviews.push({
      userId,
      userName: user.name,
      rating: numericRating,
      comment: reviewComment,
      date: Date.now(),
      images: verifiedImages
    })
    await product.save()

    if (uploadTokens.length > 0) {
      try {
        await reviewUploadModel.deleteMany({uploadToken: {$in: uploadTokens}, userId})
      } catch (cleanupError) {
        console.error('Failed to remove completed review upload records:', cleanupError)
      }
    }

    const reviews = product.reviews
      .slice()
      .sort((first, second) => second.date - first.date)

    return res.json({success: true, reviews})
  } catch (error) {
    console.log(error)
    const isMetadataError = error.message === 'Review image metadata does not match the verified upload'
    return res.status(isMetadataError ? 400 : 500).json({
      success: false,
      message: isMetadataError ? error.message : 'Could not submit review'
    })
  }
}

export {
  addProduct,
  addReview,
  adminSingleProduct,
  listAdminProducts,
  listProducts,
  productsByCategory,
  productsBySubcategory,
  removeProduct,
  singleProduct,
  updateProduct,
  validateCategorySelection
}