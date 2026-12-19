import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { backendUrl } from '../App'
import { currency } from '../App'
import { toast } from 'react-toastify'

const List = ({token}) => {

  const [list,setList] = useState([])
  const [selectedCategory,setSelectedCategory] = useState('')

  const fetchList = async ()=> {
    try {

      const response = await axios.get(backendUrl + '/api/product/list')
      if (response.data.success) {

        setList(response.data.products);

        
      }else{
        toast.error(response.data.message);
      }
      
      
    } catch (error) {
      console.log(error);
      toast.error(error.message);
      
      
    }

  }

  const removeProduct = async (id) => {
    try {
      const response = await axios.post(backendUrl + '/api/product/remove', {id} , {headers : {token}});
      
      if (response.data.success) {
        toast.success(response.data.message);
        await fetchList();
        
      }else{
        toast.error(response.data.message)
        
      }
    } catch (error) {
      console.log(error);
      toast.error(error.message);
      
      
    }

  }

  useEffect(()=>{
    fetchList()

  },[])

  const groupedProducts = list.reduce((groups, item) => {
    const category = item.category?.trim() || 'Uncategorized'
    const products = groups.get(category) || []
    products.push(item)
    groups.set(category, products)
    return groups
  }, new Map())
  const categories = [...groupedProducts.keys()].sort((first, second) => first.localeCompare(second))
  const activeCategory = categories.includes(selectedCategory) ? selectedCategory : ''
  const selectedProducts = groupedProducts.get(activeCategory) || []

  return (
    <>
    <p className='mb-4 text-lg font-semibold text-gray-800'>All Products List</p>

    <div className='flex flex-col gap-3'>
      {list.length > 0 && (
        <div className='flex flex-col gap-2 sm:max-w-sm'>
          <label className='text-sm font-medium text-gray-700' htmlFor='product-category-filter'>Select a category</label>
          <select id='product-category-filter' value={activeCategory} onChange={(event) => setSelectedCategory(event.target.value)} className='w-full'>
            <option value=''>Choose a category</option>
            {categories.map((category) => <option value={category} key={category}>{category}</option>)}
          </select>
        </div>
      )}
      {activeCategory ? (
        <section className='flex flex-col gap-2'>
          <div className='flex items-center justify-between'>
            <h2 className='text-base font-semibold text-gray-800'>{activeCategory}</h2>
            <span className='text-xs text-gray-500'>{selectedProducts.length} {selectedProducts.length === 1 ? 'product' : 'products'}</span>
          </div>
          <div className='hidden md:grid grid-cols-[minmax(90px,1fr)_minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-600'>
            <b>Image</b>
            <b>Name</b>
            <b>Type</b>
            <b>Price</b>
            <b className='text-center'>Action</b>
          </div>
          {selectedProducts.map((item) => (
            <div className='grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-pink-200 hover:shadow-md md:grid-cols-[minmax(90px,1fr)_minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-2 md:py-2' key={item._id}>
              <img className='row-span-2 h-14 w-14 rounded-lg bg-gray-100 object-cover md:row-span-1 md:h-16 md:w-16' src={item.image[0]} alt={item.name} />
              <p className='min-w-0 truncate font-medium text-gray-800 md:whitespace-normal'>{item.name}</p>
              <p className='col-start-2 text-xs text-gray-500 md:col-auto md:text-sm'>{item.subCategory || '-'}</p>
              <p className='col-start-3 row-start-1 font-semibold text-gray-700 md:col-auto md:row-auto'>{currency}{item.price}</p>
              <button type='button' onClick={()=> removeProduct(item._id)} aria-label={`Remove ${item.name}`} title={`Remove ${item.name}`} className='admin-button admin-button-danger col-start-3 row-start-2 h-9 w-9 justify-self-end rounded-full text-lg md:col-auto md:row-auto md:justify-self-center'>×</button>
            </div>
          ))}
        </section>
      ) : list.length > 0 ? (
        <p className='rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500'>Select a category to view its products.</p>
      ) : (
        <p className='rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500'>No products have been added yet.</p>
      )}

    </div>

      
    </>
  )
}

export default List
