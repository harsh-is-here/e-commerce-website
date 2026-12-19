import React, { useContext, useEffect, useState } from 'react'
import { ShopContext } from '../context/ShopContext'
import { assets } from '../assets/assets';
import Title from '../components/Title';
import ProductItem from '../components/ProductItem';

const Collection = () => {
  const { products, search, showSearch}= useContext(ShopContext);
  const [showFilter,setShowFilter] = useState(false);
  const [filterProducts,setFilterProducts] = useState([]);
  const [category,setCategory]= useState([]);
  const [subCategory,setSubCategory] = useState([]);
  const [sortType,setSortType] = useState('relavent');
  const availableCategories = [...new Set(products.map((product) => product.category?.trim()).filter(Boolean))]
    .sort((first, second) => first.localeCompare(second))
  const availableSubCategories = [...new Set(
    products
      .filter((product) => category.length === 0 || category.includes(product.category))
      .map((product) => product.subCategory?.trim())
      .filter(Boolean)
  )].sort((first, second) => first.localeCompare(second))

  const toggleCategory = (e) => {
    const value = e.target.value;

    setCategory((prev) => {
      const nextCategory = prev.includes(value)
        ? prev.filter((item) => item !== value)
        : [...prev, value];

      return nextCategory;
    });
  }
  const toggleSubcategory= (e)=>{
    const value = e.target.value
    setSubCategory((previous) =>
      previous.includes(value)
        ? previous.filter((item) => item !== value)
        : [...previous, value]
    )
  }

  

  const applyFilter = ()=>{
    let productsCopy = products ? products.slice() : [];

    if (showSearch && search) {
      productsCopy = productsCopy.filter(item=> item.name.toLowerCase().includes(search.toLowerCase()))
      
    }

    if (category.length>0) {
      productsCopy = productsCopy.filter(item => category.includes(item.category));
      
    }

    if (subCategory.length>0) {
      productsCopy=productsCopy.filter(item=> subCategory.includes(item.subCategory))
      
    }

    setFilterProducts(productsCopy)

  }

  const sortProduct = () =>{

    let fpCopy = filterProducts.slice();
    switch(sortType){
      case 'low-high':
        setFilterProducts(fpCopy.sort((a,b)=>(a.price-b.price)))
        break;
      case 'high-low':
        setFilterProducts(fpCopy.sort((a,b)=>(b.price-a.price)));
        break;
      default:
        applyFilter();
        break;
    }

  }

  

  useEffect(()=>{
    applyFilter();

  },[category,subCategory,products,search,showSearch])

  useEffect(()=>{
    sortProduct();


  },[sortType])

  return (
    <div className='flex flex-col sm:flex-row gap-1 sm:gap-10 pt-10 border-t'>
      <div className='min-w-60'>
        <p onClick={()=>setShowFilter(!showFilter)} className='my-2 text-xl flex items-center cursor-pointer gap-2'>FILTERS
          <img className={`h-3 sm:hidden ${showFilter ? 'rotate-90' :''}`} src={assets.dropdown_icon} alt="" />
        </p>
        {/* Category Filter */}
        <div className={`border border-gray-300 pl-5 py-3 mt-6 ${showFilter ? '' : 'hidden'} sm:block`}>
          <p   className='mb-3 text-sm font-medium'>CATEGORY</p>
          <div className='flex flex-col gap-2 text-sm font-light text-gray-700'>
            {availableCategories.map((item) => (
              <label className='flex items-center gap-2' key={item}>
                <input className='w-3' type='checkbox' value={item} onChange={toggleCategory} checked={category.includes(item)} />
                {item}
              </label>
            ))}
          </div>
        </div>

        {/* Subcategory Filter */}
        {availableSubCategories.length > 0 && (
          <div className={`border border-gray-300 pl-5 py-3 my-5 ${showFilter ? '' : 'hidden'} sm:block`}>
            <p className='mb-3 text-sm font-medium'>TYPE</p>
            <div className='flex flex-col gap-2 text-sm font-light text-gray-700'>
              {availableSubCategories.map((item) => (
                <label className='flex items-center gap-2' key={item}>
                  <input className='w-3' type='checkbox' value={item} onChange={toggleSubcategory} checked={subCategory.includes(item)} />
                  {item}
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Side */}

      <div className='flex-1'>
        <div className='flex justify-between text-base sm:text-2xl mb-4'>
          <Title text1={'ALL'} text2={'COLLECTIONS'} />
          {/* Product Sort  */}
          <select onChange={(e)=>setSortType(e.target.value)} className='border-2 border-gray-300 text-sm px-2'>
            <option value="relavent">Sort by : Relavent</option>
            <option value="low-high">Sort by : Low to High</option>

            <option value="high-low">Sort by :High to Low</option>
          </select>

        </div>

        {/* Map Products */}
        <div className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 gap-y-6'>
          {
            filterProducts.map((item)=>(
              <ProductItem key={item._id} _id={item._id} image={item.image} name={item.name} price={item.price} />

            ))
          }

        </div>
      </div>
      
    </div>
  )
}

export default Collection
