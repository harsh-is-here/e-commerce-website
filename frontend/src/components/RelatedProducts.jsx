import { useContext } from 'react'
import { ShopContext } from '../context/ShopContext'
import Title from './Title'
import ProductItem from './ProductItem'

const getReferenceId = (reference) => String(reference?._id || reference || '')

const RelatedProducts = ({categoryId,subcategoryId,productId}) => {
  const {products} = useContext(ShopContext);
  const related = products
    .filter((item) => getReferenceId(item.categoryId) === categoryId)
    .filter((item) => !subcategoryId || getReferenceId(item.subcategoryId) === subcategoryId)
    .filter((item) => item._id !== productId)
    .slice(0, 5)

  return (
    <div className='my-24'>
      <div className='text-center text-3xl py-2'>
        <Title text1={'RELATED'} text2={'PRODUCTS'}/>
      </div>

      <div className='grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4 gap-y-6'>
        {related.map((item,index)=>(
          <ProductItem key={index} _id={item._id} name={item.name} price={item.price} image={item.image} />
        ))}

      </div>
      
    </div>
  )
}

export default RelatedProducts
