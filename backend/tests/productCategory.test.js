import assert from 'node:assert/strict'
import test from 'node:test'
import {addProduct} from '../controllers/productController.js'
import productModel from '../models/product_model.js'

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

test('product upload requires a category before creating a product', async (t) => {
  const originalSave = productModel.prototype.save
  let saveCalled = false
  t.after(() => {
    productModel.prototype.save = originalSave
  })
  productModel.prototype.save = async function () {
    saveCalled = true
  }

  const response = createResponse()
  await addProduct({
    body: {name: 'Desk lamp', description: 'LED lamp', price: '45'},
    files: {}
  }, response)

  assert.equal(response.statusCode, 400)
  assert.match(response.body.message, /category is required/i)
  assert.equal(saveCalled, false)
})

test('product upload accepts a custom category without sizes', async (t) => {
  const originalSave = productModel.prototype.save
  let savedProduct
  t.after(() => {
    productModel.prototype.save = originalSave
  })
  productModel.prototype.save = async function () {
    savedProduct = this.toObject()
  }

  const response = createResponse()
  await addProduct({
    body: {
      name: 'Desk lamp',
      description: 'LED lamp',
      price: '45',
      category: '  Home  ',
      subCategory: '',
      bestseller: 'false',
      sizes: '[]'
    },
    files: {}
  }, response)

  assert.equal(response.body.success, true)
  assert.equal(savedProduct.category, 'Home')
  assert.equal(savedProduct.subCategory, '')
  assert.deepEqual(savedProduct.sizes, [])
})
