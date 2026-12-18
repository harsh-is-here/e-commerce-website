import { useContext, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext';
import { assets } from '../assets/assets';
import RelatedProducts from '../components/RelatedProducts';
import axios from 'axios';
import { toast } from 'react-toastify';

const Product = () => {
  const {productId} = useParams();
  const { products, setProducts, currency , addToCart, backendUrl, token, navigate } = useContext(ShopContext);
  const productData = products.find((productItem) => productItem._id === productId);
  const [selectedImageState,setSelectedImageState] = useState({productId: null, image: ''});
  const [size,setSize] = useState('');
  const [activeTabState,setActiveTabState] = useState({productId: null, tab: 'description'});
  const [reviewForm,setReviewForm] = useState({productId: null, rating: 0, comment: ''});
  const [isSubmittingReview,setIsSubmittingReview] = useState(false);
  const image = selectedImageState.productId === productId
    ? selectedImageState.image
    : productData?.image?.[0] || ''
  const activeTab = activeTabState.productId === productId
    ? activeTabState.tab
    : 'description'
  const reviewRating = reviewForm.productId === productId ? reviewForm.rating : 0
  const reviewComment = reviewForm.productId === productId ? reviewForm.comment : ''

  const reviews = Array.isArray(productData?.reviews) ? productData.reviews : []
  const averageRating = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : 0
  const selectTab = (tab) => setActiveTabState({productId, tab})
  const updateReviewRating = (rating) =>
    setReviewForm({productId, rating, comment: reviewComment})
  const updateReviewComment = (comment) =>
    setReviewForm({productId, rating: reviewRating, comment})

  const submitReview = async (event) => {
    event.preventDefault()

    if (!token) {
      navigate('/login')
      return
    }

    setIsSubmittingReview(true)
    try {
      const response = await axios.post(
        backendUrl + '/api/product/review',
        {productId: productData._id, rating: reviewRating, comment: reviewComment},
        {headers: {token}}
      )

      if (!response.data.success) {
        toast.error(response.data.message)
        return
      }

      setProducts((currentProducts) =>
        currentProducts.map((product) =>
          product._id === productData._id
            ? {...product, reviews: response.data.reviews}
            : product
        )
      )
      setReviewForm({productId, rating: 0, comment: ''})
      toast.success('Review submitted')
    } catch (error) {
      console.log(error)
      toast.error(error.response?.data?.message || error.message)
    } finally {
      setIsSubmittingReview(false)
    }
  }
  
  return productData?(
    <div className='border-t-2 pt-10 transition-opacity ease-in duration-500 opacity-100 '>
      {/* Product Data */}
      <div className='flex gap-12 sm:gap-12 flex-col sm:flex-row'>
        
        {/* Product Images */}
        <div className='flex-1 flex flex-col-reverse gap-4 sm:flex-row'>
          <div className='flex sm:flex-col overflow-x-auto sm:overflow-y-auto justify-start sm:justify-start sm:w-[18%] w-full gap-3'>
            {
              productData.image.map((item,index)=>(
                <img 
                  src={item} 
                  key={index} 
                  onClick={()=>setSelectedImageState({productId, image: item})}
                  className={`w-20 h-20 sm:w-full sm:aspect-square shrink-0 cursor-pointer object-cover rounded-md border-2 ${image===item ? 'border-black' : 'border-transparent'}`} 
                  alt="" 
                />


              ))
            }
          </div>

          <div className='w-full sm:w-[80%]'>
            <div className='w-full aspect-square rounded-lg bg-gray-50 overflow-hidden flex items-center justify-center'>
              <img 
                src={image || productData.image[0]} 
                alt={productData.name} 
                className='w-full h-full object-contain'
              />
            </div>
          </div>
        </div>
        {/* -----Product INfo-----  */}
        <div className='flex-1'>
          <h1 className='font-medium text-2xl mt-2'>{productData.name}</h1>
          <div className='flex items-center gap-1 mt-2'>
            {Array.from({length: 5}, (_, index) => (
              <img
                key={index}
                src={index < Math.round(averageRating) ? assets.star_icon : assets.star_dull_icon}
                alt=""
                className='w-3.5'
              />
            ))}
            <p className='pl-2 text-sm'>
              {reviews.length ? `${averageRating.toFixed(1)} (${reviews.length})` : 'No ratings'}
            </p>

          </div>
          <p className='mt-5 text-3xl font-medium'>{currency}{productData.price}</p>
          <div className='flex flex-col gap-4 my-8'>
            <p>Select Size</p>
            <div className='flex gap-2'>
              {productData.sizes?.map((item, index) => (
                <button onClick={() => setSize(item)} key={index} className={`border py-2 px-4 bg-gray-100 ${item === size ? 'border-orange-500' : ''}`}>{item}</button>
              ))}
            </div>
          </div>

          <button className='bg-black text-white px-8 py-3 text-sm active:bg-gray-700' onClick={()=>addToCart(productData._id,size)}>ADD TO CART</button>
          <hr className='mt-8 sm:w-4/5'/>
          <div className='text-sm text-gray-500 mt-5 flex flex-col gap-1'>
            <p>100% Original Product</p>
            <p>Cash on delivery is available on this product</p>
            <p>Easy return and exhange within 7 days.</p>

          </div>

        </div>
      </div>
      {/* ----------- Description and Review Section---------------- */}
      <div className='mt-20'>
        <div className='flex border-b' role='tablist' aria-label='Product information'>
          <button
            type='button'
            role='tab'
            aria-selected={activeTab === 'description'}
            onClick={() => selectTab('description')}
            className={`border border-b-0 px-5 py-3 text-sm ${activeTab === 'description' ? 'font-medium text-black' : 'text-gray-500'}`}
          >
            Description
          </button>
          <button
            type='button'
            role='tab'
            aria-selected={activeTab === 'reviews'}
            onClick={() => selectTab('reviews')}
            className={`border border-b-0 border-l-0 px-5 py-3 text-sm ${activeTab === 'reviews' ? 'font-medium text-black' : 'text-gray-500'}`}
          >
            Reviews ({reviews.length})
          </button>
        </div>
        <div className='border border-t-0 px-6 py-6 text-sm text-gray-700' role='tabpanel'>
          {activeTab === 'description' ? (
            <p className='whitespace-pre-line'>{productData.description}</p>
          ) : (
            <div className='space-y-6'>
              {reviews.length === 0 ? (
                <p className='text-gray-500'>No reviews yet.</p>
              ) : (
                <div className='space-y-5'>
                  {reviews
                    .slice()
                    .sort((first, second) => second.date - first.date)
                    .map((review) => (
                      <article key={review.userId} className='border-b pb-5 last:border-b-0'>
                        <div className='flex flex-wrap items-center gap-3'>
                          <p className='font-medium'>{review.userName}</p>
                          <div className='flex gap-1' aria-label={`${review.rating} out of 5 stars`}>
                            {Array.from({length: 5}, (_, index) => (
                              <img
                                key={index}
                                src={index < review.rating ? assets.star_icon : assets.star_dull_icon}
                                alt=""
                                className='w-3'
                              />
                            ))}
                          </div>
                          <time className='text-xs text-gray-500'>
                            {new Date(review.date).toLocaleDateString()}
                          </time>
                        </div>
                        <p className='mt-2 whitespace-pre-line text-gray-600'>{review.comment}</p>
                      </article>
                    ))}
                </div>
              )}

              {token ? (
                <form onSubmit={submitReview} className='space-y-3 border-t pt-5'>
                  <h3 className='font-medium'>Write a review</h3>
                  <div>
                    <p className='mb-2'>Your rating</p>
                    <div className='flex gap-1'>
                      {Array.from({length: 5}, (_, index) => {
                        const rating = index + 1
                        return (
                          <button
                            key={rating}
                            type='button'
                            aria-label={`Rate ${rating} out of 5 stars`}
                            aria-pressed={reviewRating === rating}
                            onClick={() => updateReviewRating(rating)}
                          >
                            <img
                              src={rating <= reviewRating ? assets.star_icon : assets.star_dull_icon}
                              alt=""
                              className='w-5'
                            />
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <textarea
                    value={reviewComment}
                    onChange={(event) => updateReviewComment(event.target.value)}
                    maxLength={1000}
                    required
                    rows={4}
                    placeholder='Share your experience with this product'
                    className='w-full border px-3 py-2'
                  />
                  <button
                    type='submit'
                    disabled={isSubmittingReview || reviewRating === 0}
                    className='bg-black px-5 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50'
                  >
                    {isSubmittingReview ? 'Submitting...' : 'Submit review'}
                  </button>
                </form>
              ) : (
                <div className='border-t pt-5'>
                  <p className='mb-3 text-gray-600'>Sign in to write a review.</p>
                  <button
                    type='button'
                    onClick={() => navigate('/login')}
                    className='bg-black px-5 py-2 text-white'
                  >
                    Sign in
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ---------display related products------------- */}
       <RelatedProducts category={productData.category} subCategory={productData.subCategory}/>

      
    </div>
  ): <div className='opacity-0'></div>
}

export default Product
