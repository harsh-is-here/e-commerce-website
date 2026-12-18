import productModel from '../models/product_model.js'
import reviewUploadModel from '../models/reviewUploadModel.js'
import getImageKitConfig from '../config/imagekit.js'

export const deleteReviewUploadAssets = async (upload) => {
  const {client} = getImageKitConfig()
  const assets = await client.assets.list({
    path: `${upload.folder}/`,
    type: 'file',
    limit: 10
  })

  for (const asset of assets) {
    if (
      typeof asset.fileId === 'string'
      && typeof asset.filePath === 'string'
      && asset.filePath.startsWith(`${upload.folder}/`)
    ) {
      await client.files.delete(asset.fileId)
    }
  }
}

export const cleanupExpiredReviewUploads = async () => {
  const expiredUploads = await reviewUploadModel
    .find({expiresAt: {$lte: new Date()}})
    .limit(100)

  for (const upload of expiredUploads) {
    try {
      const alreadyAttached = upload.fileId
        ? await productModel.exists({'reviews.images.fileId': upload.fileId})
        : false

      if (!alreadyAttached) {
        await deleteReviewUploadAssets(upload)
      }

      await upload.deleteOne()
    } catch (error) {
      console.error(`Failed to clean up abandoned review upload ${upload.uploadToken}:`, error)
    }
  }
}

export const startReviewUploadCleanup = () => {
  const cleanup = () => {
    cleanupExpiredReviewUploads().catch((error) => {
      console.error('Failed to clean up abandoned review uploads:', error)
    })
  }

  cleanup()
  const interval = setInterval(cleanup, 5 * 60 * 1000)
  interval.unref()
}
