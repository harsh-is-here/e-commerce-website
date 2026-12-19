import { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { useSearchParams } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'
import { assets } from '../assets/assets'
import Title from '../components/Title'
import ProductItem from '../components/ProductItem'

const PAGE_SIZE = 12
const getReferenceId = (reference) => String(reference?._id || reference || '')

const Collection = () => {
  const {products, productsLoading, search, showSearch, backendUrl} = useContext(ShopContext)
  const [searchParams, setSearchParams] = useSearchParams()
  const [showFilter,setShowFilter] = useState(false)
  const [categories,setCategories] = useState([])
  const [subcategories,setSubcategories] = useState([])
  const [isLoadingCategories,setIsLoadingCategories] = useState(true)
  const [isLoadingSubcategories,setIsLoadingSubcategories] = useState(false)
  const [categoryError,setCategoryError] = useState('')
  const [subcategoryError,setSubcategoryError] = useState('')
  const [sortType,setSortType] = useState('relevant')
  const [pagination,setPagination] = useState({filterKey: '', page: 1})
  const categoryId = searchParams.get('categoryId') || ''
  const subcategoryId = searchParams.get('subcategoryId') || ''
  const filterKey = JSON.stringify([categoryId, subcategoryId, search, showSearch, sortType])
  const selectedCategory = categories.find((category) => category._id === categoryId)
  const selectedSubcategory = subcategories.find((subcategory) => subcategory._id === subcategoryId)
  const currentPage = pagination.filterKey === filterKey ? pagination.page : 1

  useEffect(() => {
    let isCurrent = true
    const fetchCategories = async () => {
      setIsLoadingCategories(true)
      setCategoryError('')
      try {
        const response = await axios.get(`${backendUrl}/api/category/list`)
        if (!response.data.success) throw new Error(response.data.message)
        if (isCurrent) setCategories(response.data.categories)
      } catch (error) {
        if (!isCurrent) return
        console.error(error)
        const message = error.response?.data?.message || error.message || 'Could not load categories'
        setCategoryError(message)
      } finally {
        if (isCurrent) setIsLoadingCategories(false)
      }
    }

    fetchCategories()
    return () => {
      isCurrent = false
    }
  }, [backendUrl])

  useEffect(() => {
    if (!categoryId || !selectedCategory) {
      return
    }

    let isCurrent = true
    const fetchSubcategories = async () => {
      setIsLoadingSubcategories(true)
      setSubcategoryError('')
      try {
        const response = await axios.get(`${backendUrl}/api/category/${categoryId}/subcategories`)
        if (!response.data.success) throw new Error(response.data.message)
        if (!isCurrent) return
        setSubcategories(response.data.subcategories)
        if (subcategoryId && !response.data.subcategories.some((item) => item._id === subcategoryId)) {
          const nextParams = new URLSearchParams(searchParams)
          nextParams.delete('subcategoryId')
          setSearchParams(nextParams, {replace: true})
        }
      } catch (error) {
        if (!isCurrent) return
        console.error(error)
        setSubcategories([])
        setSubcategoryError(error.response?.data?.message || error.message || 'Could not load subcategories')
      } finally {
        if (isCurrent) setIsLoadingSubcategories(false)
      }
    }

    fetchSubcategories()
    return () => {
      isCurrent = false
    }
  }, [backendUrl, categoryId, selectedCategory, subcategoryId, searchParams, setSearchParams])

  const updateCatalogSelection = (nextCategoryId, nextSubcategoryId = '') => {
    const nextParams = new URLSearchParams(searchParams)
    if (nextCategoryId) nextParams.set('categoryId', nextCategoryId)
    else nextParams.delete('categoryId')
    if (nextSubcategoryId) nextParams.set('subcategoryId', nextSubcategoryId)
    else nextParams.delete('subcategoryId')
    setSearchParams(nextParams)
  }

  const filteredProducts = products.filter((product) => {
    const matchesSearch = !showSearch || !search
      || product.name.toLowerCase().includes(search.toLowerCase())
    const matchesCategory = !categoryId || getReferenceId(product.categoryId) === categoryId
    const matchesSubcategory = !subcategoryId || getReferenceId(product.subcategoryId) === subcategoryId
    return matchesSearch && matchesCategory && matchesSubcategory
  })

  if (sortType === 'low-high') filteredProducts.sort((first, second) => first.price - second.price)
  else if (sortType === 'high-low') filteredProducts.sort((first, second) => second.price - first.price)
  else filteredProducts.sort((first, second) => second.date - first.date)

  const pageCount = Math.ceil(filteredProducts.length / PAGE_SIZE)
  const visiblePage = Math.min(currentPage, Math.max(pageCount, 1))
  const visibleProducts = filteredProducts.slice((visiblePage - 1) * PAGE_SIZE, visiblePage * PAGE_SIZE)
  const isLoading = productsLoading || isLoadingCategories

  return (
    <div className='flex flex-col gap-6 border-t pt-8 sm:flex-row sm:gap-10'>
      <aside className='min-w-60 sm:w-60'>
        <button type='button' onClick={() => setShowFilter((visible) => !visible)} className='my-2 flex items-center gap-2 text-xl'>
          CATEGORIES
          <img className={`h-3 sm:hidden ${showFilter ? 'rotate-90' : ''}`} src={assets.dropdown_icon} alt='' />
        </button>
        <div className={`${showFilter ? '' : 'hidden'} sm:block`}>
          <div className='border border-gray-300 px-5 py-4'>
            <p className='mb-3 text-sm font-medium'>SHOP BY CATEGORY</p>
            {isLoadingCategories ? (
              <p className='text-sm text-gray-500'>Loading categories...</p>
            ) : categoryError ? (
              <p className='text-sm text-red-600' role='alert'>{categoryError}</p>
            ) : (
              <div className='flex flex-col gap-2 text-sm text-gray-700'>
                <button type='button' onClick={() => updateCatalogSelection('')} className={`text-left hover:text-black ${!categoryId ? 'font-semibold text-black' : ''}`}>All categories</button>
                {categories.map((category) => (
                  <button
                    type='button'
                    key={category._id}
                    onClick={() => updateCatalogSelection(category._id)}
                    aria-current={categoryId === category._id ? 'true' : undefined}
                    className={`text-left hover:text-black ${categoryId === category._id ? 'font-semibold text-black' : ''}`}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedCategory && (
            <div className='my-5 border border-gray-300 px-5 py-4'>
              <p className='mb-3 text-sm font-medium'>{selectedCategory.name.toUpperCase()}</p>
              {isLoadingSubcategories ? (
                <p className='text-sm text-gray-500'>Loading subcategories...</p>
              ) : subcategoryError ? (
                <p className='text-sm text-red-600' role='alert'>{subcategoryError}</p>
              ) : (
                <div className='flex flex-col gap-2 text-sm text-gray-700'>
                  <button type='button' onClick={() => updateCatalogSelection(categoryId)} className={`text-left hover:text-black ${!subcategoryId ? 'font-semibold text-black' : ''}`}>All in {selectedCategory.name}</button>
                  {subcategories.map((subcategory) => (
                    <button
                      type='button'
                      key={subcategory._id}
                      onClick={() => updateCatalogSelection(categoryId, subcategory._id)}
                      aria-current={subcategoryId === subcategory._id ? 'true' : undefined}
                      className={`text-left hover:text-black ${subcategoryId === subcategory._id ? 'font-semibold text-black' : ''}`}
                    >
                      {subcategory.name}
                    </button>
                  ))}
                  {subcategories.length === 0 && <p className='text-sm text-gray-500'>No active subcategories.</p>}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      <main className='min-w-0 flex-1'>
        <div className='mb-5 flex flex-wrap items-center justify-between gap-3'>
          <div>
            <Title text1={selectedCategory ? selectedCategory.name.toUpperCase() : 'ALL'} text2={selectedSubcategory?.name.toUpperCase() || 'COLLECTIONS'} />
            {(selectedCategory || selectedSubcategory) && (
              <p className='mt-1 text-sm text-gray-500'>
                {selectedCategory.name}{selectedSubcategory ? ` / ${selectedSubcategory.name}` : ''}
              </p>
            )}
          </div>
          <select aria-label='Sort products' value={sortType} onChange={(event) => setSortType(event.target.value)} className='max-w-56 text-sm'>
            <option value='relevant'>Sort by: Newest</option>
            <option value='low-high'>Price: Low to High</option>
            <option value='high-low'>Price: High to Low</option>
          </select>
        </div>

        {isLoading ? (
          <p className='py-12 text-center text-sm text-gray-500'>Loading products...</p>
        ) : visibleProducts.length > 0 ? (
          <>
            <div className='grid grid-cols-2 gap-4 gap-y-6 md:grid-cols-3 lg:grid-cols-4'>
              {visibleProducts.map((item) => (
                <ProductItem key={item._id} _id={item._id} image={item.image} name={item.name} price={item.price} />
              ))}
            </div>
            {pageCount > 1 && (
              <div className='mt-8 flex items-center justify-center gap-4 text-sm'>
                <button type='button' disabled={visiblePage === 1} onClick={() => setPagination({filterKey, page: visiblePage - 1})} className='rounded-lg border border-gray-300 px-3 py-2 transition hover:bg-gray-100 disabled:opacity-50'>Previous</button>
                <span>Page {visiblePage} of {pageCount}</span>
                <button type='button' disabled={visiblePage === pageCount} onClick={() => setPagination({filterKey, page: visiblePage + 1})} className='rounded-lg border border-gray-300 px-3 py-2 transition hover:bg-gray-100 disabled:opacity-50'>Next</button>
              </div>
            )}
          </>
        ) : (
          <p className='py-12 text-center text-sm text-gray-500'>
            {categoryId ? 'No products are available in this category yet.' : 'No products match your search.'}
          </p>
        )}
      </main>
    </div>
  )
}

export default Collection
