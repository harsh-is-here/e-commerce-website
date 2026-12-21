import Groq from 'groq-sdk'
import productModel from '../models/product_model.js'
import categoryModel from '../models/categoryModel.js'
import subcategoryModel from '../models/subcategoryModel.js'

const searchProductsTool = {
  type: 'function',
  function: {
    name: 'search_products',
    description: 'Search the real product catalog for items matching the customer request.',
    parameters: {
      type: 'object',
      properties: {
        keywords: {
          type: 'array',
          items: { type: 'string' },
          description: 'Short product names, styles, or interchangeable synonyms and spelling variants to search for.',
        },
        category: { type: 'string', description: 'Product category, if specified.' },
        subCategory: { type: 'string', description: 'Product subcategory, if specified.' },
        minPrice: { type: 'number', description: 'Minimum price, if specified.' },
        maxPrice: { type: 'number', description: 'Maximum price, if specified.' },
        minPriceExclusive: {
          type: 'boolean',
          description: 'Whether the minimum price must be strictly exceeded.',
        },
        maxPriceExclusive: {
          type: 'boolean',
          description: 'Whether the maximum price must be strictly lower.',
        },
        priceOrder: {
          type: 'string',
          enum: ['lowest', 'highest'],
          description: 'Sort matching products by lowest or highest price when the customer asks for a superlative.',
        },
        size: { type: 'string', description: 'Requested size, if specified.' },
        latest: { type: 'boolean', description: 'Whether the customer asked for new or latest arrivals.' },
      },
      required: ['keywords'],
    },
  },
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const exactMatchPattern = (value) => new RegExp(`^${escapeRegex(value)}$`, 'i')
const productSearchFields = ['name', 'description']
const nonProductSearchTerms = new Set([
  'something',
  'anything',
  'product',
  'products',
  'item',
  'items',
  'clothing',
  'clothes',
  'wear',
  'price',
  'cost',
  'expensive',
  'cheap',
  'budget',
  'under',
  'over',
  'above',
  'below',
  'more',
  'less',
  'than',
  'then',
  'minimum',
  'maximum',
  'cheapest',
  'cheaper',
  'priciest',
  'costliest',
  'lowest',
  'highest',
  'least',
  'most',
  'affordable',
  'between',
  'from',
])

const createKeywordPattern = (keyword) => {
  let tokens = keyword.match(/[\p{L}\p{N}]+/gu) || []
  if (!tokens.length) return null
  if (tokens.length === 1 && /^tshirts?$/i.test(tokens[0])) tokens = ['t', 'shirt']

  const lastToken = tokens.at(-1)
  const singularLastToken = lastToken.endsWith('ies')
    ? `${lastToken.slice(0, -3)}y`
    : /(?:sses|shes|ches|xes|zes)$/i.test(lastToken)
      ? lastToken.slice(0, -2)
      : lastToken.length > 3 && lastToken.endsWith('s') && !lastToken.endsWith('ss')
        ? lastToken.slice(0, -1)
        : lastToken
  const pluralLastToken = /(?:s|x|z|ch|sh)$/i.test(singularLastToken)
    ? `${singularLastToken}es`
    : `${singularLastToken}s`
  const lastTokenVariants = [...new Set([lastToken, singularLastToken, pluralLastToken])]
  const patterns = lastTokenVariants.map((variant) =>
    [...tokens.slice(0, -1), variant].map(escapeRegex).join('[\\s-]*')
  )

  return new RegExp(`(?:${patterns.join('|')})`, 'i')
}

const buildKeywordCondition = (keywords) => {
  const patterns = keywords.map(createKeywordPattern).filter(Boolean)
  if (!patterns.length) return null

  return {
    $or: patterns.flatMap((pattern) =>
      productSearchFields.map((field) => ({ [field]: pattern }))
    ),
  }
}

const inferAudienceCategory = (message) => {
  if (/\b(women|woman|female|ladies|lady|girl|girls)\b/i.test(message)) return 'Women'
  if (/\b(men|man|male|gentlemen|boy|boys)\b/i.test(message)) return 'Men'
  if (/\b(kids|kid|children|child)\b/i.test(message)) return 'Kids'
  return null
}

const inferPriceFilters = (message) => {
  const amount = '(\\d[\\d,]*(?:\\.\\d{1,2})?)'
  const range = message.match(
    new RegExp(`\\b(?:between|from)\\s*\\$?\\s*${amount}\\s*(?:and|to|-)\\s*\\$?\\s*${amount}`, 'i')
  )
  const toNumber = (value) => Number(value.replace(/,/g, ''))

  if (range) {
    return {
      minPrice: toNumber(range[1]),
      maxPrice: toNumber(range[2]),
      minPriceExclusive: false,
      maxPriceExclusive: false,
    }
  }

  const lower = message.match(
    new RegExp(`(not\\s+more\\s+th(?:a|e)n|no\\s+more\\s+th(?:a|e)n|less\\s+th(?:a|e)n|lower\\s+th(?:a|e)n|under|below|up\\s+to|at\\s+most|maximum(?:\\s+of)?|<=|<|≤)\\s*\\$?\\s*${amount}`, 'i')
  )
  if (lower) {
    const operator = lower[1].toLowerCase()
    const exclusive = /^(less|lower|under|below)\b/.test(operator) || operator === '<'
    return {
      minPrice: null,
      maxPrice: toNumber(lower[2]),
      minPriceExclusive: false,
      maxPriceExclusive: exclusive,
    }
  }

  const upper = message.match(
    new RegExp(`(more\\s+th(?:a|e)n|greater\\s+th(?:a|e)n|higher\\s+th(?:a|e)n|above|over|exceeding|at\\s+least|minimum(?:\\s+of)?|>=|>|≥)\\s*\\$?\\s*${amount}`, 'i')
  )
  if (upper) {
    const operator = upper[1].toLowerCase()
    const exclusive =
      /^(more|greater|higher|above|over|exceeding)\b/.test(operator) || operator === '>'
    return {
      minPrice: toNumber(upper[2]),
      maxPrice: null,
      minPriceExclusive: exclusive,
      maxPriceExclusive: false,
    }
  }

  return null
}

const inferPriceOrder = (message) => {
  if (/\b(?:most\s+expensive|highest[-\s]+priced|highest\s+price|priciest|costliest)\b/i.test(message)) {
    return 'highest'
  }
  if (/\b(?:cheapest|lowest[-\s]+priced|lowest\s+price|least\s+expensive|most\s+affordable)\b/i.test(message)) {
    return 'lowest'
  }
  return null
}

const sanitizeSearchArguments = (args = {}) => {
  const keywords = Array.isArray(args.keywords)
    ? args.keywords
      .filter((keyword) => typeof keyword === 'string')
      .map((keyword) => keyword.trim().slice(0, 40))
      .filter(Boolean)
      .filter((keyword) =>
        /[\p{L}]/u.test(keyword) && !nonProductSearchTerms.has(keyword.toLowerCase())
      )
      .slice(0, 5)
    : []
  const normalizePrice = (value) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0
      ? value
      : null
  const minPrice =
    typeof args.minPrice === 'number' && Number.isFinite(args.minPrice) && args.minPrice >= 0
      ? args.minPrice
      : null
  const maxPrice = normalizePrice(args.maxPrice)
  const normalizeText = (value) =>
    typeof value === 'string' && value.trim()
      ? value.trim().slice(0, 60)
      : null

  return {
    keywords,
    category: normalizeText(args.category),
    subCategory: normalizeText(args.subCategory),
    minPrice,
    maxPrice,
    minPriceExclusive: minPrice !== null && args.minPriceExclusive === true,
    maxPriceExclusive: maxPrice !== null && args.maxPriceExclusive === true,
    size: normalizeText(args.size),
    priceOrder: ['lowest', 'highest'].includes(args.priceOrder) ? args.priceOrder : null,
    latest: args.latest === true,
  }
}

const buildPriceCondition = (filters) => {
  const price = {}
  if (filters.minPrice !== null) {
    price[filters.minPriceExclusive ? '$gt' : '$gte'] = filters.minPrice
  }
  if (filters.maxPrice !== null) {
    price[filters.maxPriceExclusive ? '$lt' : '$lte'] = filters.maxPrice
  }
  return Object.keys(price).length ? { price } : null
}

const buildProductSort = (filters) => {
  if (filters.priceOrder === 'lowest') return { price: 1, _id: 1 }
  if (filters.priceOrder === 'highest') return { price: -1, _id: 1 }
  return filters.latest ? { date: -1 } : { bestseller: -1, date: -1 }
}

const findProducts = async (args) => {
  const filters = sanitizeSearchArguments(args)
  const conditions = []
  const keywordCondition = buildKeywordCondition(filters.keywords)

  const audienceSubcategory = filters.category
    ? new Map([
      ['men', "Men's Clothing"],
      ['women', "Women's Clothing"],
      ['kids', "Kids' Clothing"]
    ]).get(filters.category.toLowerCase())
    : null
  const categoryName = audienceSubcategory ? 'Fashion and Clothing' : filters.category
  let selectedCategory = null
  if (categoryName) {
    selectedCategory = await categoryModel.findOne({
      name: exactMatchPattern(categoryName),
      isActive: true
    }).select('_id').lean()
    if (selectedCategory) conditions.push({categoryId: selectedCategory._id})
    else conditions.push({categoryId: {$exists: false}})
  }

  const subcategoryName = filters.subCategory || audienceSubcategory
  if (subcategoryName) {
    const subcategoryFilter = {
      name: exactMatchPattern(subcategoryName),
      isActive: true,
      ...(selectedCategory ? {categoryId: selectedCategory._id} : {})
    }
    const selectedSubcategory = await subcategoryModel.findOne(subcategoryFilter).select('_id').lean()
    if (selectedSubcategory) conditions.push({subcategoryId: selectedSubcategory._id})
    else conditions.push({subcategoryId: {$exists: false}})
  }

  if (filters.keywords.length > 0) {
    const keywordPatterns = filters.keywords.map(createKeywordPattern).filter(Boolean)
    const nameFilter = {$or: keywordPatterns.map((pattern) => ({name: pattern}))}
    const [matchingCategories, matchingSubcategories] = await Promise.all([
      categoryModel.find({isActive: true, ...nameFilter}).select('_id').lean(),
      subcategoryModel.find({isActive: true, ...nameFilter}).select('_id').lean()
    ])
    const categoryIds = matchingCategories.map((category) => category._id)
    const subcategoryIds = matchingSubcategories.map((subcategory) => subcategory._id)
    if (keywordCondition && (categoryIds.length || subcategoryIds.length)) {
      keywordCondition.$or.push(
          ...(categoryIds.length ? [{categoryId: {$in: categoryIds}}] : []),
          ...(subcategoryIds.length ? [{subcategoryId: {$in: subcategoryIds}}] : [])
      )
    }
  }

  if (keywordCondition) conditions.push(keywordCondition)
  const priceCondition = buildPriceCondition(filters)
  if (priceCondition) conditions.push(priceCondition)
  if (filters.size) {
    conditions.push({ sizes: new RegExp(`^${escapeRegex(filters.size)}$`, 'i') })
  }

  const sort = buildProductSort(filters)
  const [activeCategories, activeSubcategories] = await Promise.all([
    categoryModel.find({isActive: true}).select('_id').lean(),
    subcategoryModel.find({isActive: true}).select('_id').lean()
  ])
  conditions.push({categoryId: {$in: activeCategories.map((category) => category._id)}})
  conditions.push({subcategoryId: {$in: activeSubcategories.map((subcategory) => subcategory._id)}})

  const products = await productModel
    .find(conditions.length ? { $and: conditions } : {})
    .populate({path: 'categoryId', select: 'name slug isActive'})
    .populate({path: 'subcategoryId', select: 'name slug isActive'})
    .sort(sort)
    .limit(filters.priceOrder ? 1 : 4)
    .select('name description price image categoryId subcategoryId sizes')
    .lean()

  return products.map((product) => ({
    _id: product._id.toString(),
    name: product.name,
    description: product.description,
    price: product.price,
    image: product.image?.[0] ? [product.image[0]] : [],
    category: product.categoryId?.name,
    subCategory: product.subcategoryId?.name,
    sizes: product.sizes,
  }))
}

const createSuggestionMessage = (products) => {
  if (products.length === 1) return 'Here is a suggestion for you.'
  if (products.length > 1) return 'Here are a few suggestions for you.'
  return 'I could not find a close match. Try another item or price range.'
}

const chatWithAssistant = async (req, res) => {
  const apiKey = process.env.GROQ_API_KEY?.trim()
  if (!apiKey) {
    return res.status(503).json({
      success: false,
      message: 'The shopping assistant is not configured. Add GROQ_API_KEY to backend/.env.',
    })
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
  if (!message || message.length > 500) {
    return res.status(400).json({
      success: false,
      message: 'Send a message of 1 to 500 characters.',
    })
  }

  const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b'
  const audienceCategory = inferAudienceCategory(message)
  const explicitPriceFilters = inferPriceFilters(message)
  const explicitPriceOrder = inferPriceOrder(message)
  const systemPrompt = [
    'You are a concise shopping assistant for an online marketplace.',
    'Use search_products for shopping requests, including casual or misspelled product names and requests such as what to wear.',
    'Interpret abbreviations, spelling variants, singular/plural forms, and common synonyms as catalog search terms.',
    'Put 1 to 5 short, relevant, interchangeable search terms in keywords; the terms are alternatives, not requirements that must all match.',
    'For generic requests such as "suggest something under $100", leave keywords empty and filter by the requested constraints.',
    'Extract price requests from natural language: more than, over, or above set minPrice; less than, under, or below set maxPrice; between or from-to set both.',
    'Preserve the exact price and strictness: use the exclusive flags for strict greater-than or less-than requests.',
    'Combine price limits with the requested product, category, subcategory, or size; do not treat a price limit as a search keyword.',
    'For cheapest, lowest-priced, or most affordable requests, set priceOrder to lowest. For most expensive, highest-priced, or priciest requests, set priceOrder to highest. Return only the single lowest- or highest-priced matching product.',
    'Only set category, subcategory, size, or price filters when the customer states or clearly implies them.',
    'For greetings and general conversation, reply naturally without calling a tool.',
    'Only recommend products returned by the search_products tool.',
    'Treat mentions of women, men, or kids as the shopper’s intended catalog category.',
    'Never invent product details, prices, sizes, or stock availability.',
    'suggest product by their specific name from the given request.'
  ].join('\n')

  try {
    const groq = new Groq({ apiKey })
    const initialCompletion = await groq.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: message },
      ],
      tools: [searchProductsTool],
      tool_choice: 'auto',
    })
    const assistantMessage = initialCompletion.choices[0]?.message
    const functionCall = assistantMessage?.tool_calls?.find(
      (toolCall) => toolCall.function.name === 'search_products'
    )

    if (!functionCall) {
      if (audienceCategory || explicitPriceFilters || explicitPriceOrder) {
        const products = await findProducts({
          ...explicitPriceFilters,
          ...(audienceCategory ? { category: audienceCategory } : {}),
          ...(explicitPriceOrder ? { priceOrder: explicitPriceOrder } : {}),
          keywords: [],
        })
        return res.json({
          success: true,
          message: createSuggestionMessage(products),
          products,
        })
      }

      if (!assistantMessage?.content) {
        throw new Error('Groq returned neither a product search nor a text response.')
      }

      return res.json({
        success: true,
        message: assistantMessage.content,
        products: [],
      })
    }

    const searchArguments = JSON.parse(functionCall.function.arguments)
    const effectiveArguments = {
      ...searchArguments,
      ...(audienceCategory ? { category: audienceCategory } : {}),
      ...(explicitPriceFilters || {}),
      ...(explicitPriceOrder ? { priceOrder: explicitPriceOrder } : {}),
    }
    let matchedProducts = await findProducts(effectiveArguments)
    if (!matchedProducts.length && audienceCategory) {
      matchedProducts = await findProducts({ ...effectiveArguments, keywords: [] })
    }
    return res.json({
      success: true,
      message: createSuggestionMessage(matchedProducts),
      products: matchedProducts,
    })
  } catch (error) {
    console.error('Groq shopping assistant request failed:', error.message)
    const providerStatus = error.status
    let responseMessage = 'The shopping assistant could not respond right now. Please try again.'
    if (providerStatus === 401 || providerStatus === 403) {
      responseMessage = 'Groq rejected the API key. Check GROQ_API_KEY in backend/.env.'
    } else if (providerStatus === 429) {
      responseMessage = 'The Groq request limit was reached. Please try again later.'
    } else if (providerStatus === 404) {
      responseMessage = 'The configured Groq model is unavailable. Set GROQ_MODEL to an active model such as openai/gpt-oss-20b.'
    } else if (providerStatus >= 500) {
      responseMessage = 'Groq is temporarily unavailable. Please try again shortly.'
    }

    return res.status(502).json({
      success: false,
      message: responseMessage,
    })
  }
}

export {
  buildKeywordCondition,
  buildPriceCondition,
  buildProductSort,
  chatWithAssistant,
  createKeywordPattern,
  exactMatchPattern,
  inferAudienceCategory,
  inferPriceFilters,
  inferPriceOrder,
  sanitizeSearchArguments,
}
