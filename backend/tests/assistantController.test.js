import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildKeywordCondition,
  buildPriceCondition,
  buildProductSort,
  createKeywordPattern,
  exactMatchPattern,
  inferAudienceCategory,
  inferPriceFilters,
  inferPriceOrder,
  sanitizeSearchArguments,
} from '../controllers/assistantController.js'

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

test('infers lowest and highest price requests', () => {
  assert.equal(inferPriceOrder('I want the cheapest product you have'), 'lowest')
  assert.equal(inferPriceOrder('Show me your most expensive product'), 'highest')
  assert.equal(inferPriceOrder('Find a cotton shirt'), null)
})

test('sorts price superlatives by price with a stable tie-breaker', () => {
  assert.deepEqual(buildProductSort(sanitizeSearchArguments({ priceOrder: 'lowest' })), {
    price: 1,
    _id: 1,
  })
  assert.deepEqual(buildProductSort(sanitizeSearchArguments({ priceOrder: 'highest' })), {
    price: -1,
    _id: 1,
  })
})

test('matches Men exactly without including Women', () => {
  const menCategory = exactMatchPattern('Men')

  assert.equal(menCategory.test('Men'), true)
  assert.equal(menCategory.test('Women'), false)
})

test('matches T-shirt spelling and plural variants', () => {
  const tShirtPattern = createKeywordPattern('tshirts')

  assert.equal(tShirtPattern.test('T-Shirt'), true)
  assert.equal(tShirtPattern.test('T-shirts'), true)
  assert.equal(tShirtPattern.test('T shirts'), true)
})

test('treats search keywords as alternatives', () => {
  const condition = buildKeywordCondition(['cotton', 'tshirts'])

  assert.equal(condition.$or.length, 4)
  assert.equal(condition.$and, undefined)
  assert.equal(
    condition.$or.some((fieldCondition) => fieldCondition.name?.test('T-Shirt')),
    true
  )
})

test('infers strict minimum and maximum prices from natural language', () => {
  const above = inferPriceFilters('Give me something more then $1,000')
  const under = inferPriceFilters('Show products under $500')

  assert.deepEqual(above, {
    minPrice: 1000,
    maxPrice: null,
    minPriceExclusive: true,
    maxPriceExclusive: false,
  })
  assert.deepEqual(buildPriceCondition(above), { price: { $gt: 1000 } })
  assert.deepEqual(under, {
    minPrice: null,
    maxPrice: 500,
    minPriceExclusive: false,
    maxPriceExclusive: true,
  })
  assert.deepEqual(buildPriceCondition(under), { price: { $lt: 500 } })
})

test('supports inclusive price ranges', () => {
  const filters = inferPriceFilters('Find products between $1,000 and $2,500')

  assert.deepEqual(filters, {
    minPrice: 1000,
    maxPrice: 2500,
    minPriceExclusive: false,
    maxPriceExclusive: false,
  })
  assert.deepEqual(buildPriceCondition(filters), {
    price: { $gte: 1000, $lte: 2500 },
  })
})

test('does not use generic words or numeric amounts as product keywords', () => {
  const filters = sanitizeSearchArguments({
    keywords: ['something', '1000', 'under', 'Tshirts'],
  })

  assert.deepEqual(filters.keywords, ['Tshirts'])
})
