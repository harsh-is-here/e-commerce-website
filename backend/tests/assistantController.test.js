import assert from 'node:assert/strict'
import test from 'node:test'
import { inferAudienceCategory } from '../controllers/assistantController.js'

test('infers the women category from a shopper request', () => {
  assert.equal(
    inferAudienceCategory('I am women, suggest me something for me'),
    'Women'
  )
})

test('infers men and kids categories', () => {
  assert.equal(inferAudienceCategory("I'm looking for men's clothing"), 'Men')
  assert.equal(inferAudienceCategory('Show me clothes for children'), 'Kids')
})

test('does not infer a category when none is mentioned', () => {
  assert.equal(inferAudienceCategory('Show me something under $50'), null)
})
