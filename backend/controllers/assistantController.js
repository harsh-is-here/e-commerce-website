import { GoogleGenAI } from '@google/genai'
import productModel from '../models/product_model.js'

const searchProductsTool = {
  type: 'function',
  name: 'search_products',
  description: 'Search the real product catalog for items matching the customer request.',
  parameters: {
    type: 'object',
    properties: {
      keywords: {
        type: 'array',
        items: { type: 'string' },
        description: 'Product names, colors, styles, or other search terms.',
      },
      category: { type: 'string', description: 'Product category, if specified.' },
      subCategory: { type: 'string', description: 'Product subcategory, if specified.' },
      maxPrice: { type: 'number', description: 'Maximum price, if specified.' },
      size: { type: 'string', description: 'Requested size, if specified.' },
      latest: { type: 'boolean', description: 'Whether the customer asked for new or latest arrivals.' },
    },
    required: ['keywords'],
  },
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const inferAudienceCategory = (message) => {
  if (/\b(women|woman|female|ladies|lady|girl|girls)\b/i.test(message)) return 'Women'
  if (/\b(men|man|male|gentlemen|boy|boys)\b/i.test(message)) return 'Men'
  if (/\b(kids|kid|children|child)\b/i.test(message)) return 'Kids'
  return null
}

const sanitizeSearchArguments = (args = {}) => {
  const keywords = Array.isArray(args.keywords)
    ? args.keywords
      .filter((keyword) => typeof keyword === 'string')
      .map((keyword) => keyword.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 5)
    : []
  const maxPrice =
    typeof args.maxPrice === 'number' && Number.isFinite(args.maxPrice) && args.maxPrice >= 0
      ? args.maxPrice
      : null
  const normalizeText = (value) =>
    typeof value === 'string' && value.trim()
      ? value.trim().slice(0, 60)
      : null

  return {
    keywords,
    category: normalizeText(args.category),
    subCategory: normalizeText(args.subCategory),
    maxPrice,
    size: normalizeText(args.size),
    latest: args.latest === true,
  }
}

const findProducts = async (args) => {
  const filters = sanitizeSearchArguments(args)
  const conditions = filters.keywords.map((keyword) => {
    const pattern = new RegExp(escapeRegex(keyword), 'i')
    return {
      $or: [
        { name: pattern },
        { description: pattern },
        { category: pattern },
        { subCategory: pattern },
      ],
    }
  })

  if (filters.category) {
    conditions.push({ category: new RegExp(escapeRegex(filters.category), 'i') })
  }
  if (filters.subCategory) {
    conditions.push({ subCategory: new RegExp(escapeRegex(filters.subCategory), 'i') })
  }
  if (filters.maxPrice !== null) {
    conditions.push({ price: { $lte: filters.maxPrice } })
  }
  if (filters.size) {
    conditions.push({ sizes: new RegExp(`^${escapeRegex(filters.size)}$`, 'i') })
  }

  const sort = filters.latest ? { date: -1 } : { bestseller: -1, date: -1 }
  const products = await productModel
    .find(conditions.length ? { $and: conditions } : {})
    .sort(sort)
    .limit(4)
    .select('name description price image category subCategory sizes')
    .lean()

  return products.map((product) => ({
    _id: product._id.toString(),
    name: product.name,
    description: product.description,
    price: product.price,
    image: product.image?.[0] ? [product.image[0]] : [],
    category: product.category,
    subCategory: product.subCategory,
    sizes: product.sizes,
  }))
}

const chatWithAssistant = async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    return res.status(503).json({
      success: false,
      message: 'The shopping assistant is not configured. Add GEMINI_API_KEY to backend/.env.',
    })
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
  if (!message || message.length > 500) {
    return res.status(400).json({
      success: false,
      message: 'Send a message of 1 to 500 characters.',
    })
  }

  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
  const audienceCategory = inferAudienceCategory(message)
  const prompt = [
    'You are a concise shopping assistant for an online clothing store.',
    'Use the search_products tool for product questions. Only recommend products returned by the tool.',
    'Treat mentions of women, men, or kids as the shopper’s intended catalog category.',
    'Never invent product details, prices, sizes, or stock availability.',
    `Customer request: ${message}`,
  ].join('\n')

  try {
    const ai = new GoogleGenAI({ apiKey })
    const interaction = await ai.interactions.create({
      model,
      input: prompt,
      tools: [searchProductsTool],
      generation_config: { tool_choice: 'any' },
      store: false,
    })
    const functionCall = interaction.steps?.find(
      (step) => step.type === 'function_call' && step.name === 'search_products'
    )

    if (!functionCall) {
      if (audienceCategory) {
        const products = await findProducts({ category: audienceCategory, keywords: [] })
        return res.json({
          success: true,
          message: products.length
            ? `Here are a few picks from our ${audienceCategory} collection.`
            : `I could not find products in our ${audienceCategory} collection yet.`,
          products,
        })
      }

      if (!interaction.output_text) {
        throw new Error('Gemini returned neither a product search nor a text response.')
      }

      return res.json({
        success: true,
        message: interaction.output_text,
        products: [],
      })
    }

    const effectiveArguments = {
      ...functionCall.arguments,
      ...(audienceCategory ? { category: audienceCategory } : {}),
    }
    let matchedProducts = await findProducts(effectiveArguments)
    if (!matchedProducts.length && audienceCategory) {
      matchedProducts = await findProducts({ ...effectiveArguments, keywords: [] })
    }
    const finalInteraction = await ai.interactions.create({
      model,
      input: [
        { type: 'text', text: prompt },
        ...(interaction.steps || []),
        {
          type: 'function_result',
          name: functionCall.name,
          call_id: functionCall.id,
          result: [{ type: 'text', text: JSON.stringify({ products: matchedProducts }) }],
        },
      ],
      tools: [searchProductsTool],
      generation_config: { tool_choice: 'none' },
      store: false,
    })

    if (!finalInteraction.output_text) {
      throw new Error('Gemini returned no final response after product search.')
    }

    return res.json({
      success: true,
      message: finalInteraction.output_text,
      products: matchedProducts,
    })
  } catch (error) {
    console.error('Gemini shopping assistant request failed:', error.message)
    return res.status(502).json({
      success: false,
      message: 'The shopping assistant could not respond right now. Please try again.',
    })
  }
}

export { chatWithAssistant, inferAudienceCategory }
