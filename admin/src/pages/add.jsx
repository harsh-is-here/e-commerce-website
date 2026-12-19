import React, { useEffect, useRef, useState } from 'react'
import { assets } from '../assets/assets'
import axios from 'axios'
import { backendUrl } from '../App'
import { toast } from 'react-toastify'
import { useNavigate, useParams } from 'react-router-dom'

const Add = ({token}) => {
  const {productId} = useParams()
  const navigate = useNavigate()
  const subcategoryRequestId = useRef(0)
  const [image1,setImage1] = useState(false)
  const [image2,setImage2] = useState(false)
  const [image3,setImage3] = useState(false)
  const [image4,setImage4] = useState(false)

  const [name,setName] = useState("");
  const [description,setDescription] = useState("");
  const [price,setPrice] = useState("");
  const [categoryId,setCategoryId] = useState("");
  const [subcategoryId,setSubcategoryId] = useState("");
  const [categories,setCategories] = useState([]);
  const [subcategories,setSubcategories] = useState([]);
  const [currentImages,setCurrentImages] = useState([]);
  const [isLoadingCategories,setIsLoadingCategories] = useState(true);
  const [isLoadingSubcategories,setIsLoadingSubcategories] = useState(false);
  const [isLoadingProduct,setIsLoadingProduct] = useState(Boolean(productId));
  const [isSubmitting,setIsSubmitting] = useState(false);
  const [categoryError,setCategoryError] = useState('');
  const [subcategoryError,setSubcategoryError] = useState('');
  const [bestseller, setBestseller] = useState(false);
  const [sizes,setSizes] = useState([]);

  useEffect(() => {
    let isCurrent = true
    const loadFormData = async () => {
      setIsLoadingCategories(true)
      setIsLoadingProduct(Boolean(productId))
      setCategoryError('')
      try {
        const categoryResponse = await axios.get(
          `${backendUrl}/api/category/${productId ? 'admin-list' : 'list'}`,
          productId ? {headers: {token}} : undefined
        )
        if (!categoryResponse.data.success) throw new Error(categoryResponse.data.message)
        const availableCategories = productId
          ? categoryResponse.data.categories
          : categoryResponse.data.categories.filter((category) => category.isActive)
        if (isCurrent) setCategories(availableCategories)

        if (productId) {
          const productResponse = await axios.get(`${backendUrl}/api/product/admin/${productId}`, {headers: {token}})
          if (!productResponse.data.success) throw new Error(productResponse.data.message)
          const product = productResponse.data.product
          const selectedCategoryId = String(product.categoryId?._id || product.categoryId)
          const selectedSubcategoryId = String(product.subcategoryId?._id || product.subcategoryId)
          const selectedCategory = availableCategories.find((category) => category._id === selectedCategoryId)

          if (!isCurrent) return
          setName(product.name || '')
          setDescription(product.description || '')
          setPrice(String(product.price ?? ''))
          setCategoryId(selectedCategoryId)
          setSubcategoryId(selectedSubcategoryId)
          setSubcategories(selectedCategory?.subcategories || [])
          setCurrentImages(product.image || [])
          setSizes(product.sizes || [])
          setBestseller(Boolean(product.bestseller))
        }
      } catch (error) {
        if (!isCurrent) return
        console.error(error)
        const message = error.response?.data?.message || error.message || 'Could not load product categories'
        setCategoryError(message)
        toast.error(message)
      } finally {
        if (isCurrent) {
          setIsLoadingCategories(false)
          setIsLoadingProduct(false)
        }
      }
    }

    loadFormData()
    return () => {
      isCurrent = false
    }
  }, [backendUrl, productId, token])

  const onCategoryChange = async (event) => {
    const nextCategoryId = event.target.value
    const requestId = ++subcategoryRequestId.current
    setCategoryId(nextCategoryId)
    setSubcategoryId('')
    setSubcategories([])
    setSubcategoryError('')
    if (!nextCategoryId) {
      setIsLoadingSubcategories(false)
      return
    }

    setIsLoadingSubcategories(true)
    try {
      const endpoint = productId
        ? `${backendUrl}/api/category/admin/${nextCategoryId}/subcategories`
        : `${backendUrl}/api/category/${nextCategoryId}/subcategories`
      const response = await axios.get(endpoint, productId ? {headers: {token}} : undefined)
      if (!response.data.success) throw new Error(response.data.message)
      if (requestId === subcategoryRequestId.current) setSubcategories(response.data.subcategories)
    } catch (error) {
      if (requestId === subcategoryRequestId.current) {
        console.error(error)
        const message = error.response?.data?.message || error.message || 'Could not load subcategories'
        setSubcategoryError(message)
        toast.error(message)
      }
    } finally {
      if (requestId === subcategoryRequestId.current) setIsLoadingSubcategories(false)
    }
  }

  const onSubmitHandler = async (e)=> {
    e.preventDefault();

    if (!categoryId || !subcategoryId) {
      toast.error('Select a category and subcategory')
      return
    }
    if (currentImages.length + [image1, image2, image3, image4].filter(Boolean).length > 4) {
      toast.error('A product can have up to 4 images')
      return
    }

    setIsSubmitting(true)
    try {
      const formData = new FormData()

      formData.append("name",name)
      formData.append("description",description)
      formData.append("price",price)
      formData.append("categoryId",categoryId)
      formData.append("subcategoryId",subcategoryId)
      formData.append("bestseller",bestseller)
      formData.append("sizes",JSON.stringify(sizes))

      image1 && formData.append("image1",image1)
      image2 && formData.append("image2",image2)
      image3 && formData.append("image3",image3)
      image4 && formData.append("image4",image4)

      const response = await axios.post(
        `${backendUrl}/api/product/${productId ? `update/${productId}` : 'add'}`,
        formData,
        {headers:{token}}
      )

      if(response.data.success){
        toast.success(response.data.message)
        if (productId) {
          navigate('/list')
          return
        }
        setName('')
        setDescription('')
        setImage1(false)
        setImage2(false)
        setImage3(false)
        setImage4(false)
        setPrice('')
        setCategoryId('')
        setSubcategoryId('')
        setSubcategories([])
        setCurrentImages([])
        setSizes([])
      }else {
        toast.error(response.data.message)

      }
      

      
      
    } catch (error) {
      console.log(error);
      toast.error(error.response?.data?.message || error.message)
      
      
    } finally {
      setIsSubmitting(false)
    }

  }

  return (
    <form onSubmit={onSubmitHandler} className='flex flex-col w-full items-start gap-3'>
      <div>
        <p className='mb-2'>Upload Image</p>
        {currentImages.length > 0 && (
          <div className='mb-3 flex flex-wrap gap-2'>
            {currentImages.map((image, index) => <img className='h-20 w-20 rounded-lg object-cover' key={`${image}-${index}`} src={image} alt={`Current product image ${index + 1}`} />)}
          </div>
        )}

        <div className='flex gap-2'>
          <label htmlFor="image1">
            <img className='w-20' src={!image1? assets.upload_area: URL.createObjectURL(image1)} alt="" />
            <input onChange={(e)=>setImage1(e.target.files[0])} type="file" id='image1' hidden/>

          </label>
          <label htmlFor="image2">
            <img className='w-20' src={!image2? assets.upload_area: URL.createObjectURL(image2)} alt="" />
            <input onChange={(e)=>setImage2(e.target.files[0])} type="file" id='image2' hidden/>

          </label>
          <label htmlFor="image3">
            <img className='w-20' src={!image3? assets.upload_area: URL.createObjectURL(image3)} alt="" />
            <input onChange={(e)=>setImage3(e.target.files[0])} type="file" id='image3' hidden/>

          </label>
          <label htmlFor="image4">
            <img className='w-20' src={!image4? assets.upload_area: URL.createObjectURL(image4)} alt="" />
            <input onChange={(e)=>setImage4(e.target.files[0])} type="file" id='image4' hidden/>

          </label>
          
        </div>
      </div>

      <div className='w-full'>
        <p className='mb-2'>Product Name</p>
        <input onChange={(e)=>setName(e.target.value)} value={name} className='w-full max-w-125 px-3 py-2' type="text" placeholder='Type here' required/>

      </div>

      <div className='w-full'>
        <p className='mb-2'>Product Description</p>
        <textarea onChange={(e)=>setDescription(e.target.value)} value={description} className='w-full max-w-125 px-3 py-2' type="text" placeholder='Write content here..' required/>

      </div>

      <div className='flex flex-col sm:flex-row gap-2 w-full sm:gap-8'>
        <div className='w-full sm:w-44'>
          <label className='mb-2 block' htmlFor='product-category'>Product category</label>
          <select id='product-category' onChange={onCategoryChange} value={categoryId} className='w-full' required disabled={isLoadingCategories || isLoadingProduct}>
            <option value=''>{isLoadingCategories ? 'Loading categories...' : 'Select a category'}</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id} disabled={!category.isActive && category._id !== categoryId}>
                {category.name}{category.isActive ? '' : ' (Inactive)'}
              </option>
            ))}
          </select>
          {categoryError && <p className='mt-1 text-xs text-red-600' role='alert'>{categoryError}</p>}
        </div>

        <div className='w-full sm:w-44'>
          <label className='mb-2 block' htmlFor='product-subcategory'>Product subcategory</label>
          <select
            id='product-subcategory'
            onChange={(event) => setSubcategoryId(event.target.value)}
            value={subcategoryId}
            className='w-full'
            required
            disabled={!categoryId || isLoadingSubcategories || isLoadingCategories || isLoadingProduct}
          >
            <option value=''>
              {isLoadingSubcategories ? 'Loading subcategories...' : categoryId ? 'Select a subcategory' : 'Select a category first'}
            </option>
            {subcategories.map((subcategory) => (
              <option key={subcategory._id} value={subcategory._id} disabled={!subcategory.isActive && subcategory._id !== subcategoryId}>
                {subcategory.name}{subcategory.isActive ? '' : ' (Inactive)'}
              </option>
            ))}
          </select>
          {subcategoryError && <p className='mt-1 text-xs text-red-600' role='alert'>{subcategoryError}</p>}
        </div>

        <div>
          <p className='mb-2'>Product Price</p>
          <input onChange={(e)=>setPrice(e.target.value)} value={price} className='w-full px-3 py-2 sm:w-30' type="Number" placeholder='25' />
        </div>

      </div>

      <div>
        <p className='mb-2'>Size options (optional)</p>
        <div className='flex gap-3'>
          <div onClick={()=> setSizes(prev => prev.includes("S") ? prev.filter( item => item!== "S") : [...prev,"S"])}>
            <p className={`${sizes.includes("S") ? "bg-pink-100":"bg-slate-200"} px-3 py-1 cursor-pointer`}>S</p>
          </div>

          <div onClick={()=> setSizes(prev => prev.includes("M") ? prev.filter( item => item!== "M") : [...prev,"M"])}>
            <p className={`${sizes.includes("M") ? "bg-pink-100":"bg-slate-200"} px-3 py-1 cursor-pointer`}>M</p>
          </div>

          <div onClick={()=> setSizes(prev => prev.includes("L") ? prev.filter( item => item!== "L") : [...prev,"L"])}>
            <p className={`${sizes.includes("L") ? "bg-pink-100":"bg-slate-200"} px-3 py-1 cursor-pointer`}>L</p>
          </div>

          <div onClick={()=> setSizes(prev => prev.includes("XL") ? prev.filter( item => item!== "XL") : [...prev,"XL"])}>
            <p className={`${sizes.includes("XL") ? "bg-pink-100":"bg-slate-200"} px-3 py-1 cursor-pointer`}>XL</p>
          </div>

          <div onClick={()=> setSizes(prev => prev.includes("XXL") ? prev.filter( item => item!== "XXL") : [...prev,"XXL"])}> 
            <p className={`${sizes.includes("XXL") ? "bg-pink-100":"bg-slate-200"} px-3 py-1 cursor-pointer`}>XXL</p>
          </div>

        </div>
      </div>

      <div className='flex items-center gap-2 mt-2'>
        <input onChange={()=> setBestseller(prev=>!prev)} checked={bestseller} className='h-5 w-5' type="checkbox" id='bestseller' />
        <label className='cursor-pointer text-sm' htmlFor="bestseller">Add to bestseller</label>

      </div>

      <button type="submit" disabled={isSubmitting || isLoadingCategories || isLoadingProduct} className='admin-button admin-button-primary mt-4 w-28 rounded-lg py-3 disabled:cursor-not-allowed disabled:opacity-60'>
        {isSubmitting ? 'Saving...' : productId ? 'UPDATE' : 'ADD'}
      </button>


      
    </form>
  )
}

export default Add
