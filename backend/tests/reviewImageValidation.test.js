import assert from 'node:assert/strict'
import jwt from 'jsonwebtoken'
import test from 'node:test'
import {createHmac} from 'node:crypto'
import {addReview} from '../controllers/productController.js'
import productModel from '../models/product_model.js'
import reviewUploadModel from '../models/reviewUploadModel.js'
import userModel from '../models/user_model.js'
import {requestReviewUploadAuth} from '../controllers/reviewUploadController.js'
import authUser from '../middleware/auth.js'
import {
  MAX_REVIEW_IMAGE_SIZE,
  validateImageKitReviewImage,
  validateReviewImageMetadata
} from '../utils/reviewImageValidation.js'

test('accepts supported image formats and rejects unsafe metadata', () => {
  for (const [fileName, mimeType] of [
    ['photo.jpg', 'image/jpeg'],
    ['photo.jpeg', 'image/jpeg'],
    ['photo.png', 'image/png'],
    ['photo.webp', 'image/webp']
  ]) {
    assert.doesNotThrow(() => validateReviewImageMetadata({
      fileName,
      mimeType,
      fileSize: MAX_REVIEW_IMAGE_SIZE
    }))
  }

  assert.throws(() => validateReviewImageMetadata({
    fileName: 'photo.svg',
    mimeType: 'image/svg+xml',
    fileSize: 1024
  }), /Only JPG, JPEG, PNG, and WebP/)
  assert.throws(() => validateReviewImageMetadata({
    fileName: 'photo.png',
    mimeType: 'image/jpeg',
    fileSize: 1024
  }), /Only JPG, JPEG, PNG, and WebP/)
  assert.throws(() => validateReviewImageMetadata({
    fileName: 'photo.jpg',
    mimeType: 'image/jpeg',
    fileSize: MAX_REVIEW_IMAGE_SIZE + 1
  }), /5 MB/)
  assert.throws(() => validateReviewImageMetadata({
    fileName: '../photo.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1024
  }), /valid image file/)
})

test('review upload authorization rejects unsupported files before creating records', async (t) => {
  const originalCountDocuments = reviewUploadModel.countDocuments
  let countCalls = 0
  t.after(() => {
    reviewUploadModel.countDocuments = originalCountDocuments
  })
  reviewUploadModel.countDocuments = async () => {
    countCalls += 1
    return 0
  }

  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    }
  }

  await requestReviewUploadAuth({
    body: {
      productId: '507f1f77bcf86cd799439011',
      fileName: 'not-an-image.svg',
      mimeType: 'image/svg+xml',
      fileSize: 1024,
      userId: '507f1f77bcf86cd799439012'
    }
  }, response)

  assert.equal(response.statusCode, 400)
  assert.match(response.body.message, /Only JPG, JPEG, PNG, and WebP/)
  assert.equal(countCalls, 0)
})

test('review upload authorization rejects a token without a customer ID', async () => {
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    }
  }

  await requestReviewUploadAuth({
    body: {
      productId: '507f1f77bcf86cd799439011',
      fileName: 'customer-photo.jpg',
      mimeType: 'image/jpeg',
      fileSize: 1024
    }
  }, response)

  assert.equal(response.statusCode, 401)
  assert.match(response.body.message, /sign in/i)
})

test('customer authentication middleware rejects requests without a token', async () => {
  let nextCalled = false
  let responseBody
  await authUser(
    {headers: {}, body: {}},
    {json(body) { responseBody = body }},
    () => { nextCalled = true }
  )

  assert.equal(nextCalled, false)
  assert.equal(responseBody.success, false)
})

test('customer authentication keeps the verified user ID outside the multipart body', async () => {
  const originalSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'test-profile-secret'
  try {
    const userId = '507f1f77bcf86cd799439012'
    const request = {
      headers: {token: jwt.sign({id: userId}, process.env.JWT_SECRET)},
      body: {}
    }

    await authUser(request, {json() {}}, () => {})

    assert.equal(request.userId, userId)
    assert.equal(request.body.userId, userId)
  } finally {
    if (originalSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = originalSecret
  }
})

test('review submission without photos preserves the existing review flow', async (t) => {
  const originalProductFindById = productModel.findById
  const originalUserFindById = userModel.findById
  const originalUploadFind = reviewUploadModel.find
  const savedProduct = {
    reviews: [],
    async save() {}
  }

  t.after(() => {
    productModel.findById = originalProductFindById
    userModel.findById = originalUserFindById
    reviewUploadModel.find = originalUploadFind
  })

  productModel.findById = async () => savedProduct
  userModel.findById = () => ({select: async () => ({name: 'Customer'})})
  reviewUploadModel.find = () => {
    throw new Error('Review without photos should not query upload records')
  }

  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    }
  }

  await addReview({
    body: {
      productId: '507f1f77bcf86cd799439011',
      rating: 5,
      comment: 'Great quality',
      userId: '507f1f77bcf86cd799439012'
    }
  }, response)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.success, true)
  assert.deepEqual(response.body.reviews[0].images, [])
})

test('accepts only ImageKit file metadata matching the authorized upload', () => {
  const upload = {
    folder: '/customer-reviews/user-id/upload-token',
    fileName: 'upload-token.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1024
  }
  const file = {
    fileId: 'imagekit-file-id',
    filePath: `${upload.folder}/${upload.fileName}`,
    name: upload.fileName,
    fileType: 'image',
    mime: 'image/jpeg',
    size: 1024,
    url: `https://ik.imagekit.io/test${upload.folder}/${upload.fileName}`
  }

  assert.deepEqual(
    validateImageKitReviewImage(file, upload, file.fileId, 'https://ik.imagekit.io/test'),
    {fileId: file.fileId, imageUrl: file.url}
  )

  assert.throws(
    () => validateImageKitReviewImage({...file, filePath: '/another-user/file.jpg'}, upload, file.fileId, 'https://ik.imagekit.io/test'),
    /could not be verified/
  )
  assert.throws(
    () => validateImageKitReviewImage({...file, mime: 'image/png'}, upload, file.fileId, 'https://ik.imagekit.io/test'),
    /could not be verified/
  )
  assert.throws(
    () => validateImageKitReviewImage({...file, size: 2048}, upload, file.fileId, 'https://ik.imagekit.io/test'),
    /could not be verified/
  )
})

test('authenticated upload authorization returns ImageKit signature without private credentials', async (t) => {
  const originalFindById = productModel.findById
  const originalCountDocuments = reviewUploadModel.countDocuments
  const originalCreate = reviewUploadModel.create
  const originalUserFindById = userModel.findById
  const originalEnvironment = {
    IMAGEKIT_PRIVATE_KEY: process.env.IMAGEKIT_PRIVATE_KEY,
    IMAGEKIT_PUBLIC_KEY: process.env.IMAGEKIT_PUBLIC_KEY,
    IMAGEKIT_URL_ENDPOINT: process.env.IMAGEKIT_URL_ENDPOINT
  }
  const savedUploads = []
  const privateKey = 'private_test_key'

  t.after(() => {
    productModel.findById = originalFindById
    reviewUploadModel.countDocuments = originalCountDocuments
    reviewUploadModel.create = originalCreate
    userModel.findById = originalUserFindById
    for (const [key, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  process.env.IMAGEKIT_PRIVATE_KEY = privateKey
  process.env.IMAGEKIT_PUBLIC_KEY = 'public_test_key'
  process.env.IMAGEKIT_URL_ENDPOINT = 'https://ik.imagekit.io/test'
  productModel.findById = () => ({select: async () => ({reviews: []})})
  userModel.findById = () => ({select: async () => ({_id: '507f1f77bcf86cd799439012'})})
  reviewUploadModel.countDocuments = async () => 0
  reviewUploadModel.create = async (upload) => savedUploads.push(upload)

  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    }
  }

  await requestReviewUploadAuth({
    body: {
      productId: '507f1f77bcf86cd799439011',
      fileName: 'customer-photo.jpg',
      mimeType: 'image/jpeg',
      fileSize: 1024,
      userId: '507f1f77bcf86cd799439012'
    }
  }, response)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.success, true)
  assert.equal(response.body.publicKey, 'public_test_key')
  assert.equal('privateKey' in response.body, false)
  const nowInSeconds = Math.floor(Date.now() / 1000)
  assert.ok(response.body.expire > nowInSeconds)
  assert.ok(response.body.expire <= nowInSeconds + 60 * 60)
  assert.equal(
    response.body.signature,
    createHmac('sha1', privateKey)
      .update(response.body.token + response.body.expire)
      .digest('hex')
  )
  assert.equal(savedUploads[0].userId, '507f1f77bcf86cd799439012')
  assert.equal(savedUploads[0].productId, '507f1f77bcf86cd799439011')
  assert.equal(savedUploads[0].fileName, `${response.body.uploadToken}.jpg`)
})
