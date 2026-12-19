import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import { backendUrl, currency } from '../App'
import { toast } from 'react-toastify'

const getReferenceId = (reference) => String(reference?._id || reference || '')

const List = ({token}) => {
  const [list,setList] = useState([])
  const [categories,setCategories] = useState([])
  const [selectedCategory,setSelectedCategory] = useState('')
  const [selectedSubcategory,setSelectedSubcategory] = useState('')
  const [searchText,setSearchText] = useState('')
  const [sortBy,setSortBy] = useState('newest')
  const [isLoading,setIsLoading] = useState(true)

  const fetchList = async () => {
    try {
      const response = await axios.get(`${backendUrl}/api/product/admin-list`, {headers: {token}})
      if (!response.data.success) throw new Error(response.data.message)
      setList(response.data.products)
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.message || error.message || 'Could not load products')
    }
  }

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${backendUrl}/api/category/admin-list`, {headers: {token}})
      if (!response.data.success) throw new Error(response.data.message)
      setCategories(response.data.categories)
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.message || error.message || 'Could not load categories')
    }
  }

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true)
      await Promise.all([fetchList(), fetchCategories()])
      setIsLoading(false)
    }
    loadData()
  }, [token])

  const removeProduct = async (id) => {
    try {
      const response = await axios.post(`${backendUrl}/api/product/remove`, {id}, {headers: {token}})
      if (!response.data.success) throw new Error(response.data.message)
      toast.success(response.data.message)
      await fetchList()
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.message || error.message || 'Could not remove product')
    }
  }

  const selectedCategoryData = categories.find((category) => category._id === selectedCategory)
  const filteredProducts = list
    .filter((product) => !selectedCategory || getReferenceId(product.categoryId) === selectedCategory)
    .filter((product) => !selectedSubcategory || getReferenceId(product.subcategoryId) === selectedSubcategory)
    .filter((product) => product.name.toLowerCase().includes(searchText.trim().toLowerCase()))
    .sort((first, second) => {
      if (sortBy === 'name') return first.name.localeCompare(second.name)
      if (sortBy === 'price-low') return first.price - second.price
      if (sortBy === 'price-high') return second.price - first.price
      return second.date - first.date
    })

  return (
    <div className='flex flex-col gap-4'>
      <h1 className='text-lg font-semibold text-gray-800'>All Products List</h1>

      <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <label className='flex flex-col gap-1 text-sm font-medium text-gray-700' htmlFor='admin-category-filter'>
          Category
          <select id='admin-category-filter' value={selectedCategory} onChange={(event) => {
            setSelectedCategory(event.target.value)
            setSelectedSubcategory('')
          }}>
            <option value=''>All categories</option>
            {categories.map((category) => <option value={category._id} key={category._id}>{category.name}{category.isActive ? '' : ' (Inactive)'}</option>)}
          </select>
        </label>

        <label className='flex flex-col gap-1 text-sm font-medium text-gray-700' htmlFor='admin-subcategory-filter'>
          Subcategory
          <select
            id='admin-subcategory-filter'
            value={selectedSubcategory}
            onChange={(event) => setSelectedSubcategory(event.target.value)}
            disabled={!selectedCategory}
          >
            <option value=''>All subcategories</option>
            {(selectedCategoryData?.subcategories || []).map((subcategory) => (
              <option value={subcategory._id} key={subcategory._id}>{subcategory.name}{subcategory.isActive ? '' : ' (Inactive)'}</option>
            ))}
          </select>
        </label>

        <label className='flex flex-col gap-1 text-sm font-medium text-gray-700' htmlFor='admin-product-search'>
          Search
          <input id='admin-product-search' type='search' value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder='Search product names' />
        </label>

        <label className='flex flex-col gap-1 text-sm font-medium text-gray-700' htmlFor='admin-product-sort'>
          Sort by
          <select id='admin-product-sort' value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value='newest'>Newest</option>
            <option value='name'>Name</option>
            <option value='price-low'>Price: low to high</option>
            <option value='price-high'>Price: high to low</option>
          </select>
        </label>
      </div>

      {isLoading ? (
        <p className='rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500'>Loading products...</p>
      ) : filteredProducts.length === 0 ? (
        <p className='rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500'>No products match these filters.</p>
      ) : (
        <div className='flex flex-col gap-2'>
          <div className='hidden md:grid md:grid-cols-[72px_minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(80px,.7fr)_140px] items-center gap-2 rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-600'>
            <b>Image</b>
            <b>Name</b>
            <b>Category</b>
            <b>Subcategory</b>
            <b>Price</b>
            <b className='text-center'>Actions</b>
          </div>
          {filteredProducts.map((item) => (
            <div key={item._id} className='grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-pink-200 hover:shadow-md md:grid-cols-[72px_minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(80px,.7fr)_140px] md:gap-2 md:py-2'>
              <img className='row-span-3 h-14 w-14 rounded-lg bg-gray-100 object-cover md:row-span-1 md:h-16 md:w-16' src={item.image?.[0]} alt={item.name} />
              <p className='min-w-0 truncate font-medium text-gray-800 md:whitespace-normal'>{item.name}</p>
              <p className='col-start-2 text-xs text-gray-500 md:col-auto md:text-sm'>{item.categoryId?.name || 'Unknown category'}{item.categoryId?.isActive === false ? ' (Inactive)' : ''}</p>
              <p className='col-start-2 text-xs text-gray-500 md:col-auto md:text-sm'>{item.subcategoryId?.name || 'Unknown subcategory'}{item.subcategoryId?.isActive === false ? ' (Inactive)' : ''}</p>
              <p className='col-start-3 row-start-1 font-semibold text-gray-700 md:col-auto md:row-auto'>{currency}{item.price}</p>
              <div className='col-start-3 row-start-2 flex flex-col gap-1 md:col-auto md:row-auto md:flex-row md:justify-center'>
                <Link to={`/edit/${item._id}`} className='admin-button admin-button-secondary rounded-lg px-3 py-1 text-xs'>Edit</Link>
                <button type='button' onClick={() => removeProduct(item._id)} aria-label={`Remove ${item.name}`} className='admin-button admin-button-danger rounded-lg px-3 py-1 text-xs'>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default List
