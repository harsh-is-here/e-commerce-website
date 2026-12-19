import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { backendUrl } from '../App'
import { toast } from 'react-toastify'

const Categories = ({token}) => {
  const [categories, setCategories] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [categoryName, setCategoryName] = useState('')
  const [categoryDescription, setCategoryDescription] = useState('')
  const [editingCategoryId, setEditingCategoryId] = useState('')
  const [subcategoryName, setSubcategoryName] = useState('')
  const [subcategoryCategoryId, setSubcategoryCategoryId] = useState('')
  const [editingSubcategoryId, setEditingSubcategoryId] = useState('')
  const [editingSubcategoryName, setEditingSubcategoryName] = useState('')

  const fetchCategories = async () => {
    setIsLoading(true)
    try {
      const response = await axios.get(`${backendUrl}/api/category/admin-list`, {headers: {token}})
      if (!response.data.success) throw new Error(response.data.message)
      setCategories(response.data.categories)
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.message || error.message || 'Could not load categories')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchCategories()
  }, [token])

  const saveCategory = async (event) => {
    event.preventDefault()
    const editing = Boolean(editingCategoryId)
    try {
      const response = await axios.post(
        `${backendUrl}/api/category/${editing ? 'update' : 'add'}`,
        {
          ...(editing ? {categoryId: editingCategoryId} : {}),
          name: categoryName,
          description: categoryDescription
        },
        {headers: {token}}
      )
      if (!response.data.success) throw new Error(response.data.message)
      toast.success(editing ? 'Category updated' : 'Category added')
      setCategoryName('')
      setCategoryDescription('')
      setEditingCategoryId('')
      await fetchCategories()
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.message || error.message || 'Could not save category')
    }
  }

  const startCategoryEdit = (category) => {
    setEditingCategoryId(category._id)
    setCategoryName(category.name)
    setCategoryDescription(category.description || '')
  }

  const setCategoryStatus = async (category) => {
    try {
      const response = await axios.post(
        `${backendUrl}/api/category/status`,
        {categoryId: category._id, isActive: !category.isActive},
        {headers: {token}}
      )
      if (!response.data.success) throw new Error(response.data.message)
      toast.success(response.data.message)
      await fetchCategories()
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.message || error.message || 'Could not update category status')
    }
  }

  const saveSubcategory = async (event) => {
    event.preventDefault()
    try {
      const response = await axios.post(
        `${backendUrl}/api/category/subcategory/${editingSubcategoryId ? 'update' : 'add'}`,
        {
          ...(editingSubcategoryId ? {subcategoryId: editingSubcategoryId} : {categoryId: subcategoryCategoryId}),
          name: editingSubcategoryId ? editingSubcategoryName : subcategoryName
        },
        {headers: {token}}
      )
      if (!response.data.success) throw new Error(response.data.message)
      toast.success(editingSubcategoryId ? 'Subcategory updated' : 'Subcategory added')
      setSubcategoryName('')
      setSubcategoryCategoryId('')
      setEditingSubcategoryId('')
      setEditingSubcategoryName('')
      await fetchCategories()
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.message || error.message || 'Could not save subcategory')
    }
  }

  const setSubcategoryStatus = async (subcategory) => {
    try {
      const response = await axios.post(
        `${backendUrl}/api/category/subcategory/status`,
        {subcategoryId: subcategory._id, isActive: !subcategory.isActive},
        {headers: {token}}
      )
      if (!response.data.success) throw new Error(response.data.message)
      toast.success(response.data.message)
      await fetchCategories()
    } catch (error) {
      console.error(error)
      toast.error(error.response?.data?.message || error.message || 'Could not update subcategory status')
    }
  }

  return (
    <div className='flex flex-col gap-6'>
      <h1 className='text-lg font-semibold text-gray-800'>Category Management</h1>
      <p className='text-sm text-gray-500'>Deactivating a category or subcategory hides its products from shoppers but keeps existing product assignments.</p>

      <form onSubmit={saveCategory} className='flex max-w-2xl flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
        <h2 className='font-semibold text-gray-800'>{editingCategoryId ? 'Edit Category' : 'Add Category'}</h2>
        <label className='flex flex-col gap-1 text-sm' htmlFor='category-name'>Name
          <input id='category-name' value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required maxLength={80} />
        </label>
        <label className='flex flex-col gap-1 text-sm' htmlFor='category-description'>Description (optional)
          <textarea id='category-description' value={categoryDescription} onChange={(event) => setCategoryDescription(event.target.value)} maxLength={300} />
        </label>
        <div className='flex gap-2'>
          <button type='submit' className='admin-button admin-button-primary rounded-lg px-4 py-2'>{editingCategoryId ? 'Save Category' : 'Add Category'}</button>
          {editingCategoryId && <button type='button' onClick={() => {setEditingCategoryId(''); setCategoryName(''); setCategoryDescription('')}} className='admin-button admin-button-secondary rounded-lg px-4 py-2'>Cancel</button>}
        </div>
      </form>

      <form onSubmit={saveSubcategory} className='flex max-w-2xl flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
        <h2 className='font-semibold text-gray-800'>{editingSubcategoryId ? 'Edit Subcategory' : 'Add Subcategory'}</h2>
        {!editingSubcategoryId && (
          <label className='flex flex-col gap-1 text-sm' htmlFor='subcategory-parent'>Parent category
            <select id='subcategory-parent' value={subcategoryCategoryId} onChange={(event) => setSubcategoryCategoryId(event.target.value)} required>
              <option value=''>Select a category</option>
              {categories.filter((category) => category.isActive).map((category) => (
                <option key={category._id} value={category._id}>{category.name}</option>
              ))}
            </select>
          </label>
        )}
        <label className='flex flex-col gap-1 text-sm' htmlFor='subcategory-name'>Name
          <input
            id='subcategory-name'
            value={editingSubcategoryId ? editingSubcategoryName : subcategoryName}
            onChange={(event) => editingSubcategoryId ? setEditingSubcategoryName(event.target.value) : setSubcategoryName(event.target.value)}
            required
            maxLength={80}
          />
        </label>
        <div className='flex gap-2'>
          <button type='submit' className='admin-button admin-button-primary rounded-lg px-4 py-2'>{editingSubcategoryId ? 'Save Subcategory' : 'Add Subcategory'}</button>
          {editingSubcategoryId && <button type='button' onClick={() => {setEditingSubcategoryId(''); setEditingSubcategoryName('')}} className='admin-button admin-button-secondary rounded-lg px-4 py-2'>Cancel</button>}
        </div>
      </form>

      {isLoading ? (
        <p className='text-sm text-gray-500'>Loading categories...</p>
      ) : categories.length === 0 ? (
        <p className='text-sm text-gray-500'>No categories have been created yet.</p>
      ) : (
        <div className='flex flex-col gap-3'>
          {categories.map((category) => (
            <section key={category._id} className='rounded-xl border border-gray-200 bg-white p-4 shadow-sm'>
              <div className='flex flex-wrap items-center justify-between gap-3'>
                <div>
                  <h2 className='font-semibold text-gray-800'>{category.name}</h2>
                  <p className='text-xs text-gray-500'>{category.slug} · {category.isActive ? 'Active' : 'Inactive'}</p>
                  {category.description && <p className='mt-1 text-sm text-gray-600'>{category.description}</p>}
                </div>
                <div className='flex gap-2'>
                  <button type='button' onClick={() => startCategoryEdit(category)} className='admin-button admin-button-secondary rounded-lg px-3 py-2 text-sm'>Edit</button>
                  <button type='button' onClick={() => setCategoryStatus(category)} className='admin-button admin-button-danger rounded-lg px-3 py-2 text-sm'>{category.isActive ? 'Deactivate' : 'Activate'}</button>
                </div>
              </div>
              <div className='mt-4 flex flex-col gap-2 border-t border-gray-100 pt-3'>
                {category.subcategories.map((subcategory) => (
                  <div key={subcategory._id} className='flex flex-wrap items-center justify-between gap-2 text-sm'>
                    {editingSubcategoryId === subcategory._id ? (
                      <input value={editingSubcategoryName} onChange={(event) => setEditingSubcategoryName(event.target.value)} aria-label={`Edit ${subcategory.name}`} />
                    ) : (
                      <span className='text-gray-700'>{subcategory.name} <span className='text-xs text-gray-400'>({subcategory.isActive ? 'Active' : 'Inactive'})</span></span>
                    )}
                    <div className='flex gap-2'>
                      {editingSubcategoryId === subcategory._id ? (
                        <button type='button' onClick={saveSubcategory} className='admin-button admin-button-primary rounded-lg px-3 py-1 text-xs'>Save</button>
                      ) : (
                        <button type='button' onClick={() => {setEditingSubcategoryId(subcategory._id); setEditingSubcategoryName(subcategory.name)}} className='admin-button admin-button-secondary rounded-lg px-3 py-1 text-xs'>Edit</button>
                      )}
                      <button type='button' onClick={() => setSubcategoryStatus(subcategory)} className='admin-button admin-button-danger rounded-lg px-3 py-1 text-xs'>{subcategory.isActive ? 'Deactivate' : 'Activate'}</button>
                    </div>
                  </div>
                ))}
                {category.subcategories.length === 0 && <p className='text-xs text-gray-400'>No subcategories.</p>}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

export default Categories
