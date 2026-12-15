import { useContext, useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import { assets } from '../assets/assets'

const suggestions = [
  'Show me new arrivals',
  'Find shirts under $50',
  'Show me size M',
]

const ShoppingAssistant = () => {
  const { currency, backendUrl } = useContext(ShopContext)
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: "Hi! Tell me what you're looking for, and I'll search our products by name, category, size, or budget.",
    },
  ])

  const sendMessage = async (message) => {
    const text = message.trim()
    if (!text || isLoading) return

    setMessages((currentMessages) => [...currentMessages, { role: 'user', text }])
    setInput('')
    setIsLoading(true)

    try {
      const response = await axios.post(`${backendUrl}/api/assistant/chat`, { message: text })
      if (!response.data.success) {
        throw new Error(response.data.message || 'The assistant could not respond.')
      }

      setMessages((currentMessages) => [
        ...currentMessages,
        {
          role: 'assistant',
          text: response.data.message,
          products: response.data.products || [],
        },
      ])
    } catch (error) {
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          role: 'assistant',
          text:
            error.response?.data?.message ||
            error.message ||
            'The shopping assistant could not respond right now. Please try again.',
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className='fixed bottom-5 right-5 z-[60]'>
      {isOpen && (
        <section
          aria-label='Shopping assistant'
          className='absolute bottom-16 right-0 flex h-[min(34rem,calc(100vh-7rem))] w-[calc(100vw-2.5rem)] max-w-96 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl'
        >
          <header className='flex items-center justify-between bg-black px-4 py-3 text-white'>
            <div>
              <p className='font-medium'>Shopping assistant</p>
              <p className='text-xs text-gray-300'>Find something you’ll love</p>
            </div>
            <button
              type='button'
              onClick={() => setIsOpen(false)}
              aria-label='Close shopping assistant'
              className='rounded-full px-2 py-1 text-xl leading-none hover:bg-white/20'
            >
              ×
            </button>
          </header>

          <div className='flex-1 space-y-3 overflow-y-auto p-4'>
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm ${
                    message.role === 'user'
                      ? 'bg-black text-white'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  <p>{message.text}</p>
                  {message.products?.length > 0 && (
                    <div className='mt-3 space-y-2'>
                      {message.products.map((product) => (
                        <Link
                          key={product._id}
                          to={`/product/${product._id}`}
                          onClick={() => setIsOpen(false)}
                          className='flex items-center gap-3 rounded-xl bg-white p-2 text-gray-800 transition hover:bg-gray-50'
                        >
                          <img
                            src={product.image?.[0] || assets.hero_img}
                            alt={product.name}
                            className='h-14 w-12 rounded-lg bg-gray-50 object-contain'
                          />
                          <span className='min-w-0'>
                            <span className='block truncate text-sm font-medium'>
                              {product.name}
                            </span>
                            <span className='text-xs text-gray-500'>
                              {currency}{product.price}
                            </span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {messages.length === 1 && (
              <div className='flex flex-wrap gap-2'>
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type='button'
                    onClick={() => sendMessage(suggestion)}
                    disabled={isLoading}
                    className='rounded-full border border-gray-200 px-3 py-2 text-left text-xs text-gray-600 transition hover:border-black hover:text-black disabled:opacity-50'
                  >
                    {suggestion}
                  </button>
                ))}

              </div>
            )}
            {isLoading && (
              <p className='text-sm text-gray-500' role='status'>
                Searching the catalog...
              </p>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              sendMessage(input)
            }}
            className='flex gap-2 border-t border-gray-200 p-3'
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={isLoading}
              placeholder='Ask about products...'
              aria-label='Ask about products'
              className='min-w-0 flex-1 rounded-full bg-gray-100 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-300'
            />
            <button
              type='submit'
              disabled={!input.trim() || isLoading}
              className='rounded-full bg-black px-4 py-2 text-sm text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40'
            >
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type='button'
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close shopping assistant' : 'Open shopping assistant'}
        className='flex items-center gap-2 rounded-full bg-black px-5 py-3 text-sm font-medium text-white shadow-lg transition hover:bg-gray-800'
      >
        <span aria-hidden='true'>?</span>
        <span>{isOpen ? 'Close' : 'Shop assistant'}</span>
      </button>
    </div>
  )
}

export default ShoppingAssistant
