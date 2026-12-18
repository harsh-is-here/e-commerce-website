import path from 'node:path'

export const MAX_REVIEW_IMAGE_SIZE = 5 * 1024 * 1024
export const MAX_REVIEW_IMAGES = 3

const allowedExtensionsByMimeType = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp']
}

export const validateReviewImageMetadata = ({fileName, mimeType, fileSize}) => {
  if (
    typeof fileName !== 'string'
    || !fileName
    || fileName.length > 255
    || path.basename(fileName) !== fileName
  ) {
    throw new Error('Choose a valid image file')
  }

  const allowedExtensions = allowedExtensionsByMimeType[mimeType]
  if (!allowedExtensions || !allowedExtensions.includes(path.extname(fileName).toLowerCase())) {
    throw new Error('Only JPG, JPEG, PNG, and WebP images are allowed')
  }

  if (!Number.isInteger(fileSize) || fileSize <= 0 || fileSize > MAX_REVIEW_IMAGE_SIZE) {
    throw new Error('Each image must be smaller than or equal to 5 MB')
  }
}

export const validateImageKitReviewImage = (file, upload, fileId, urlEndpoint) => {
  const expectedFilePath = `${upload.folder}/${upload.fileName}`
  let endpoint
  let imageUrl

  try {
    endpoint = new URL(urlEndpoint)
    imageUrl = new URL(file?.url || '')
  } catch {
    throw new Error('The uploaded image could not be verified. Please select it again')
  }

  const expectedUrlPath = `${endpoint.pathname.replace(/\/+$/, '')}${expectedFilePath}`

  if (
    !file
    || file.fileId !== fileId
    || file.filePath !== expectedFilePath
    || file.name !== upload.fileName
    || file.fileType !== 'image'
    || file.mime !== upload.mimeType
    || file.size !== upload.fileSize
    || imageUrl.protocol !== 'https:'
    || imageUrl.origin !== endpoint.origin
    || imageUrl.pathname !== expectedUrlPath
  ) {
    throw new Error('The uploaded image could not be verified. Please select it again')
  }

  return {fileId: file.fileId, imageUrl: file.url}
}
