import assert from 'node:assert/strict'
import test from 'node:test'
import {updateAddress} from '../controllers/userController.js'
import userModel from '../models/user_model.js'

test('updateAddress saves only the supported address fields for the authenticated user', async (t) => {
  const originalFindByIdAndUpdate = userModel.findByIdAndUpdate
  let savedUpdate
  let savedUserId

  t.after(() => {
    userModel.findByIdAndUpdate = originalFindByIdAndUpdate
  })

  const address = {
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    street: '12 Analytical Engine Way',
    city: 'London',
    state: 'Greater London',
    zipCode: 'SW1A 1AA',
    country: 'United Kingdom',
    phone: '+441234567890',
    isAdmin: true
  }
  const savedProfile = {
    _id: 'customer-id',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    profilePhotoUrl: '',
    address: {...address},
    createdAt: new Date('2026-01-01')
  }

  userModel.findByIdAndUpdate = async (userId, update) => {
    savedUserId = userId
    savedUpdate = update
    return savedProfile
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

  await updateAddress({userId: 'customer-id', body: {address}}, response)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.success, true)
  assert.equal(savedUserId, 'customer-id')
  assert.equal(savedUpdate.address.firstName, 'Ada')
  assert.equal('isAdmin' in savedUpdate.address, false)
})

test('updateAddress rejects incomplete addresses without saving', async (t) => {
  const originalFindByIdAndUpdate = userModel.findByIdAndUpdate
  t.after(() => {
    userModel.findByIdAndUpdate = originalFindByIdAndUpdate
  })
  userModel.findByIdAndUpdate = async () => {
    throw new Error('Invalid address must not be saved')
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

  await updateAddress({userId: 'customer-id', body: {address: {city: 'London'}}}, response)

  assert.equal(response.statusCode, 400)
  assert.equal(response.body.success, false)
})
