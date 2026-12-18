import {randomUUID} from 'node:crypto'
import mongoose from 'mongoose'
import getImageKitConfig from '../config/imagekit.js'
import productModel from '../models/product_model.js'
import reviewUploadModel from '../models/reviewUploadModel.js'
import userModel from '../models/user_model.js'
import {
  MAX_REVIEW_IMAGES,
  validateImageKitReviewImage,
  validateReviewImageMetadata
} from '../utils/reviewImageValidation.js'
import {deleteReviewUploadAssets} from '../services/reviewUploadCleanup.js'

const uploadExpirationSeconds = 10 * 60

const requestReviewUploadAuth = async (req,res) => {
  const {productId, fileName, mimeType, fileSize, userId} = req.body

  try {
    validateReviewImageMetadata({fileName, mimeType, fileSize})
  } catch (error) {
    return res.status(400).json({success: false, message: error.message})
  }

  if (!mongoose.isValidObjectId(productId)) {
    return res.status(400).json({success: false, message: 'Product not found'})
  }

  try {
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(401).json({success: false, message: 'Please sign in again'})
    }

    const [product, user] = await Promise.all([
      productModel.findById(productId).select('reviews'),
      userModel.findById(userId).select('_id')
    ])

    if (!product) {
      return res.status(404).json({success: false, message: 'Product not found'})
    }

    if (!user) {
      return res.status(401).json({success: false, message: 'Please sign in again'})
    }

    if (product.reviews.some((review) => review.userId === userId)) {
      return res.status(409).json({success: false, message: 'You have already reviewed this product'})
    }

    const activeUploads = await reviewUploadModel.countDocuments({
      userId,
      productId,
      expiresAt: {$gt: new Date()},
      status: {$in: ['pending', 'uploaded']}
    })

    if (activeUploads >= MAX_REVIEW_IMAGES) {
      return res.status(409).json({success: false, message: 'You can upload up to 3 images for this review'})
    }

    const {client, publicKey, urlEndpoint} = getImageKitConfig()
    const uploadToken = randomUUID()
    const extension = fileName.slice(fileName.lastIndexOf('.')).toLowerCase()
    const folder = `/customer-reviews/${userId}/${uploadToken}`
    const safeFileName = `${uploadToken}${extension}`
    const expire = Math.floor(Date.now() / 1000) + uploadExpirationSeconds
    const authParams = client.helper.getAuthenticationParameters(uploadToken, expire)

    await reviewUploadModel.create({
      uploadToken,
      userId,
      productId,
      folder,
      fileName: safeFileName,
      mimeType,
      fileSize,
      expiresAt: new Date(authParams.expire * 1000)
    })

    return res.json({
      success: true,
      ...authParams,
      uploadToken,
      folder,
      fileName: safeFileName,
      publicKey,
      urlEndpoint
    })
  } catch (error) {
    console.error('Failed to authorize review image upload:', error)
    const status = error.message === 'ImageKit is not configured correctly' ? 503 : 500
    const message = status === 503
      ? 'Image uploads are not configured'
      : 'Could not authorize image upload'
    return res.status(status).json({success: false, message})
  }
}

const completeReviewUpload = async (req,res) => {
  const {uploadToken, fileId, userId} = req.body

  if (typeof uploadToken !== 'string' || typeof fileId !== 'string' || !fileId) {
    return res.status(400).json({success: false, message: 'Upload details are required'})
  }

  try {
    const upload = await reviewUploadModel.findOne({
      uploadToken,
      userId,
      expiresAt: {$gt: new Date()}
    })

    if (!upload) {
      return res.status(404).json({success: false, message: 'Upload authorization expired. Please try again'})
    }

    if (upload.status === 'uploaded') {
      if (upload.fileId !== fileId) {
        return res.status(409).json({success: false, message: 'This upload authorization has already been used'})
      }

      return res.json({
        success: true,
        uploadToken,
        fileId: upload.fileId,
        imageUrl: upload.imageUrl
      })
    }

    const {client, urlEndpoint} = getImageKitConfig()
    const details = await client.files.get(fileId)
    const verifiedImage = validateImageKitReviewImage(details, upload, fileId, urlEndpoint)

    upload.fileId = verifiedImage.fileId
    upload.imageUrl = verifiedImage.imageUrl
    upload.status = 'uploaded'
    await upload.save()

    return res.json({
      success: true,
      uploadToken,
      ...verifiedImage
    })
  } catch (error) {
    console.error('Failed to verify review image upload:', error)
    try {
      const upload = await reviewUploadModel.findOne({uploadToken, userId})
      if (upload) {
        await deleteReviewUploadAssets(upload)
        await upload.deleteOne()
      }
    } catch (cleanupError) {
      console.error('Failed to remove invalid review image upload:', cleanupError)
    }
    const isValidationError = String(error.message || '')
      .startsWith('The uploaded image could not be verified')
    return res.status(isValidationError ? 400 : 502).json({
      success: false,
      message: isValidationError
        ? error.message
        : 'Could not verify the uploaded image. Please try again'
    })
  }
}

const cancelReviewUpload = async (req,res) => {
  const {uploadToken, userId} = req.body

  if (typeof uploadToken !== 'string') {
    return res.status(400).json({success: false, message: 'Upload token is required'})
  }

  try {
    const upload = await reviewUploadModel.findOne({uploadToken, userId})
    if (!upload) {
      return res.status(404).json({success: false, message: 'Upload not found'})
    }

    const alreadyAttached = upload.fileId
      ? await productModel.exists({'reviews.images.fileId': upload.fileId})
      : false

    if (!alreadyAttached) {
      await deleteReviewUploadAssets(upload)
    }

    await upload.deleteOne()
    return res.json({success: true})
  } catch (error) {
    console.error('Failed to cancel review image upload:', error)
    return res.status(502).json({success: false, message: 'Could not remove the uploaded image'})
  }
}

export {requestReviewUploadAuth, completeReviewUpload, cancelReviewUpload}
