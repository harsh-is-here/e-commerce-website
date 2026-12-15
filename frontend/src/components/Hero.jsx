import { useContext, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { assets } from '../assets/assets'
import { ShopContext } from '../context/ShopContext'

const Hero = () => {
  const { products } = useContext(ShopContext)
  const [activeIndex, setActiveIndex] = useState(0)

  const featuredProducts = useMemo(
    () => [...products].sort((a, b) => b.date - a.date).slice(0, 3),
    [products]
  )

  useEffect(() => {
    if (featuredProducts.length < 2) return

    const timer = setInterval(() => {
      setActiveIndex((index) => (index + 1) % featuredProducts.length)
    }, 5000)

    return () => clearInterval(timer)
  }, [featuredProducts.length])

  const activeSlide = featuredProducts.length
    ? activeIndex % featuredProducts.length
    : 0
  const product = featuredProducts[activeSlide]
  const destination = product ? `/product/${product._id}` : '/collection'

  return (
    <section className='flex flex-col sm:flex-row border border-gray-200'>
      <div className='w-full sm:w-1/2 flex items-center justify-center py-10 sm:py-0'>
        <div className='text-[#414141] px-8'>
          <div className='flex items-center gap-2'>
            <p className='w-8 md:w-11 h-0.5 bg-[#414141]' />
            <p className='font-medium text-sm md:text-base'>NEW ARRIVALS</p>
          </div>
          <h1 className='prata-regular text-3xl sm:py-3 lg:text-5xl leading-relaxed'>
            {product?.name || 'Latest Arrivals'}
          </h1>
          <Link
            to={destination}
            className='inline-flex items-center gap-2 font-semibold text-sm md:text-base'
          >
            SHOP NOW
            <span className='w-8 md:w-11 h-0.5 bg-[#414141]' />
          </Link>

          {featuredProducts.length > 1 && (
            <div className='flex gap-2 mt-6' aria-label='Featured products'>
              {featuredProducts.map((item, index) => (
                <button
                  key={item._id}
                  type='button'
                  onClick={() => setActiveIndex(index)}
                  aria-label={`Show ${item.name}`}
                  aria-current={index === activeSlide}
                  className={`h-2 w-2 rounded-full ${
                    index === activeSlide ? 'bg-black' : 'bg-gray-300'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className='w-full sm:w-1/2 overflow-hidden bg-gray-50 aspect-[4/3] sm:aspect-square'>
        {featuredProducts.length > 0 ? (
          <div
            className='flex h-full transition-transform duration-700 ease-in-out'
            style={{
              width: `${featuredProducts.length * 100}%`,
              transform: `translateX(-${(activeSlide * 100) / featuredProducts.length}%)`,
            }}
          >
            {featuredProducts.map((item) => (
              <Link
                key={item._id}
                to={`/product/${item._id}`}
                className='h-full flex-shrink-0'
                style={{ width: `${100 / featuredProducts.length}%` }}
              >
                <img
                  className='w-full h-full object-contain'
                  src={item.image?.[0] || assets.hero_img}
                  alt={item.name}
                />
              </Link>
            ))}
          </div>
        ) : (
          <Link to={destination}>
            <img
              className='w-full h-full object-contain'
              src={assets.hero_img}
              alt='Featured collection'
            />
          </Link>
        )}
      </div>
    </section>
  )
}

export default Hero
