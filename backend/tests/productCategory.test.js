import assert from 'node:assert/strict'
import test from 'node:test'
import {addProduct, validateCategorySelection} from '../controllers/productController.js'
import categoryModel from '../models/categoryModel.js'
import productModel from '../models/product_model.js'
import subcategoryModel from '../models/subcategoryModel.js'

const createResponse = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code
    return this
  },
  json(body) {
    this.body = body
    return this
  }
})

test('product upload requires category and subcategory IDs before creating a product', async (t) => {
  const originalSave = productModel.prototype.save
  const originalCategoryFindById = categoryModel.findById
  const originalSubcategoryFindById = subcategoryModel.findById
  let saveCalled = false
  t.after(() => {
    productModel.prototype.save = originalSave
    categoryModel.findById = originalCategoryFindById
    subcategoryModel.findById = originalSubcategoryFindById
  })
  productModel.prototype.save = async function () {
    saveCalled = true
  }
  categoryModel.findById = async (id) => ({_id: id, isActive: true})
  subcategoryModel.findById = async (id) => ({
    _id: id,
    categoryId: '507f1f77bcf86cd799439011',
    isActive: true
  })

  const response = createResponse()
  await addProduct({
    body: {name: 'Desk lamp', description: 'LED lamp', price: '45', categoryId: '', subcategoryId: ''},
    files: {}
  }, response)

  assert.equal(response.statusCode, 400)
  assert.match(response.body.message, /category and subcategory/i)
  assert.equal(saveCalled, false)
})

test('product upload accepts a custom category without sizes', async (t) => {
  const originalSave = productModel.prototype.save
  const originalCategoryFindById = categoryModel.findById
  const originalSubcategoryFindById = subcategoryModel.findById
  const categoryId = '507f1f77bcf86cd799439011'
  const subcategoryId = '507f1f77bcf86cd799439012'
  let savedProduct
  t.after(() => {
    productModel.prototype.save = originalSave
    categoryModel.findById = originalCategoryFindById
    subcategoryModel.findById = originalSubcategoryFindById
  })
  productModel.prototype.save = async function () {
    savedProduct = this.toObject()
  }
  categoryModel.findById = async () => ({_id: categoryId, isActive: true})
  subcategoryModel.findById = async () => ({_id: subcategoryId, categoryId, isActive: true})

  const response = createResponse()
  await addProduct({
    body: {
      name: 'Desk lamp',
      description: 'LED lamp',
      price: '45',
      categoryId,
      subcategoryId,
      bestseller: 'false',
      sizes: '[]'
    },
    files: {}
  }, response)

  assert.equal(response.body.success, true)
  assert.equal(String(savedProduct.categoryId), categoryId)
  assert.equal(String(savedProduct.subcategoryId), subcategoryId)
  assert.deepEqual(savedProduct.sizes, [])
})

test('backend rejects a subcategory that belongs to a different category', async (t) => {
  const originalCategoryFindById = categoryModel.findById
  const originalSubcategoryFindById = subcategoryModel.findById
  t.after(() => {
    categoryModel.findById = originalCategoryFindById
    subcategoryModel.findById = originalSubcategoryFindById
  })
  categoryModel.findById = async (id) => ({_id: id, isActive: true})
  subcategoryModel.findById = async () => ({
    _id: '507f1f77bcf86cd799439013',
    categoryId: '507f1f77bcf86cd799439014',
    isActive: true
  })

  const result = await validateCategorySelection(
    '507f1f77bcf86cd799439011',
    '507f1f77bcf86cd799439013'
  )

  assert.match(result.error, /does not belong to this category/i)
})
