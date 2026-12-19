import { useContext, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext';
import { assets } from '../assets/assets';
import RelatedProducts from '../components/RelatedProducts';
import axios from 'axios';
import { toast } from 'react-toastify';

const MAX_REVIEW_IMAGES = 3
const MAX_REVIEW_IMAGE_SIZE = 5 * 1024 * 1024
const REVIEW_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

const getFileFingerprint = async (file) => {
  if (!globalThis.crypto?.subtle) {
    throw new Error('This browser cannot check duplicate photos')
  }

  const digest = await globalThis.crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

const Product = () => {
  const {productId} = useParams();
  const { products, setProducts, currency , addToCart, backendUrl, token, navigate } = useContext(ShopContext);
  const productData = products.find((productItem) => productItem._id === productId);
  const [selectedImageState,setSelectedImageState] = useState({productId: null, image: ''});
  const [size,setSize] = useState('');
  const [activeTabState,setActiveTabState] = useState({productId: null, tab: 'description'});
  const [reviewForm,setReviewForm] = useState({productId: null, rating: 0, comment: ''});
  const [reviewPhotosState,setReviewPhotosState] = useState({productId: null, photos: []});
  const [photoErrorState,setPhotoErrorState] = useState({productId: null, message: ''});
  const [uploadProgress,setUploadProgress] = useState(null);
  const [isPreparingPhotos,setIsPreparingPhotos] = useState(false);
  const [reviewImageViewer,setReviewImageViewer] = useState('');
  const [isSubmittingReview,setIsSubmittingReview] = useState(false);
  const reviewPhotosRef = useRef(reviewPhotosState);
  const image = selectedImageState.productId === productId
    ? selectedImageState.image
    : productData?.image?.[0] || ''
  const activeTab = activeTabState.productId === productId
    ? activeTabState.tab
    : 'description'
  const reviewRating = reviewForm.productId === productId ? reviewForm.rating : 0
  const reviewComment = reviewForm.productId === productId ? reviewForm.comment : ''
  const selectedPhotos = reviewPhotosState.productId === productId ? reviewPhotosState.photos : []
  const photoError = photoErrorState.productId === productId ? photoErrorState.message : ''

  const reviews = Array.isArray(productData?.reviews) ? productData.reviews : []
  const averageRating = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : 0
  const selectTab = (tab) => setActiveTabState({productId, tab})
  const updateReviewRating = (rating) =>
    setReviewForm({productId, rating, comment: reviewComment})
  const updateReviewComment = (comment) =>
    setReviewForm({productId, rating: reviewRating, comment})

  useEffect(() => {
    reviewPhotosRef.current = reviewPhotosState
  }, [reviewPhotosState])

  useEffect(() => () => {
    reviewPhotosRef.current.photos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl))
  }, [])

  const selectReviewPhotos = async (event) => {
    const files = Array.from(event.currentTarget.files || [])
    event.currentTarget.value = ''
    if (files.length === 0) return

    setIsPreparingPhotos(true)
    const previousPhotos = reviewPhotosState.productId === productId
      ? reviewPhotosState.photos
      : []
    const nextPhotos = [...previousPhotos]
    const newPhotos = []
    const errors = []

    try {
      for (const file of files) {
        if (!REVIEW_IMAGE_MIME_TYPES.has(file.type)) {
          errors.push(`${file.name}: use a JPG, PNG, or WebP image.`)
          continue
        }

        if (file.size <= 0 || file.size > MAX_REVIEW_IMAGE_SIZE) {
          errors.push(`${file.name}: each image must be no larger than 5 MB.`)
          continue
        }

        if (nextPhotos.length >= MAX_REVIEW_IMAGES) {
          errors.push('You can add up to 3 photos per review.')
          break
        }

        const fingerprint = await getFileFingerprint(file)
        if (nextPhotos.some((photo) => photo.fingerprint === fingerprint)) {
          errors.push(`${file.name}: this photo has already been selected.`)
          continue
        }

        const photo = {
          file,
          fingerprint,
          previewUrl: URL.createObjectURL(file)
        }
        nextPhotos.push(photo)
        newPhotos.push(photo)
      }

      if (reviewPhotosState.productId !== productId) {
        reviewPhotosState.photos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl))
      }
      setReviewPhotosState({productId, photos: nextPhotos})
      setPhotoErrorState({productId, message: errors.join(' ')})
    } catch (error) {
      newPhotos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl))
      const message = error.message || 'Could not prepare the selected photos.'
      setPhotoErrorState({productId, message})
      toast.error(message)
    } finally {
      setIsPreparingPhotos(false)
    }
  }

  const removeReviewPhoto = (fingerprint) => {
    const removedPhoto = selectedPhotos.find((photo) => photo.fingerprint === fingerprint)
    if (removedPhoto) URL.revokeObjectURL(removedPhoto.previewUrl)
    setReviewPhotosState({
      productId,
      photos: selectedPhotos.filter((photo) => photo.fingerprint !== fingerprint)
    })
    setPhotoErrorState({productId, message: ''})
  }

  const cancelReviewUpload = async (uploadToken) => {
    try {
      await axios.post(
        backendUrl + '/api/product/review-upload-cancel',
        {uploadToken},
        {headers: {token}}
      )
    } catch (error) {
      console.error('Could not clean up an abandoned review photo:', error)
    }
  }

  const submitReview = async (event) => {
    event.preventDefault()

    if (!token) {
      navigate('/login')
      return
    }

    setIsSubmittingReview(true)
    setUploadProgress(selectedPhotos.length > 0 ? 0 : null)
    setPhotoErrorState({productId, message: ''})
    const completedUploads = []
    try {
      for (const [index, photo] of selectedPhotos.entries()) {
        let uploadToken

        try {
          const authResponse = await axios.post(
            backendUrl + '/api/product/review-upload-auth',
            {
              productId,
              fileName: photo.file.name,
              mimeType: photo.file.type,
              fileSize: photo.file.size
            },
            {headers: {token}}
          )

          if (!authResponse.data.success) {
            throw new Error(authResponse.data.message)
          }

          const {
            publicKey,
            folder,
            fileName,
            uploadToken: authorizedUploadToken,
            token: imageKitToken,
            signature,
            expire
          } = authResponse.data
          uploadToken = authorizedUploadToken
          const formData = new FormData()
          formData.append('file', photo.file)
          formData.append('fileName', fileName)
          formData.append('publicKey', publicKey)
          formData.append('token', imageKitToken)
          formData.append('signature', signature)
          formData.append('expire', String(expire))
          formData.append('folder', folder)
          formData.append('useUniqueFileName', 'false')

          const uploadResponse = await axios.post(
            'https://upload.imagekit.io/api/v1/files/upload',
            formData,
            {
              onUploadProgress: (progressEvent) => {
                if (progressEvent.total) {
                  const imageProgress = progressEvent.loaded / progressEvent.total
                  setUploadProgress(((index + imageProgress) / selectedPhotos.length) * 100)
                }
              }
            }
          )

          const completeResponse = await axios.post(
            backendUrl + '/api/product/review-upload-complete',
            {uploadToken, fileId: uploadResponse.data.fileId},
            {headers: {token}}
          )

          if (!completeResponse.data.success) {
            throw new Error(completeResponse.data.message)
          }

          completedUploads.push({
            uploadToken,
            fileId: completeResponse.data.fileId,
            imageUrl: completeResponse.data.imageUrl
          })
          setUploadProgress(((index + 1) / selectedPhotos.length) * 100)
        } catch (error) {
          if (uploadToken) await cancelReviewUpload(uploadToken)
          throw error
        }
      }

      const response = await axios.post(
        backendUrl + '/api/product/review',
        {
          productId: productData._id,
          rating: reviewRating,
          comment: reviewComment,
          images: completedUploads
        },
        {headers: {token}}
      )

      if (!response.data.success) {
        throw new Error(response.data.message)
      }

      setProducts((currentProducts) =>
        currentProducts.map((product) =>
          product._id === productData._id
            ? {...product, reviews: response.data.reviews}
            : product
        )
      )
      selectedPhotos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl))
      setReviewPhotosState({productId, photos: []})
      setReviewForm({productId, rating: 0, comment: ''})
      setUploadProgress(null)
      toast.success('Review submitted')
    } catch (error) {
      console.log(error)
      const message = error.response?.data?.message || error.message || 'Could not submit review.'
      setPhotoErrorState({productId, message})
      toast.error(message)
      await Promise.all(completedUploads.map((upload) => cancelReviewUpload(upload.uploadToken)))
    } finally {
      setIsSubmittingReview(false)
    }
  }
  
  return productData?(
    <div className='border-t-2 pt-10 transition-opacity ease-in duration-500 opacity-100 '>
      <nav aria-label='Breadcrumb' className='mb-6 flex flex-wrap items-center gap-2 text-sm text-gray-500'>
        <Link to='/' className='hover:text-black'>Home</Link>
        {productData.categoryId && (
          <>
            <span aria-hidden='true'>/</span>
            <Link to={`/collection?categoryId=${encodeURIComponent(productData.categoryId._id)}`} className='hover:text-black'>
              {productData.categoryId.name}
            </Link>
          </>
        )}
        {productData.subcategoryId && (
          <>
            <span aria-hidden='true'>/</span>
            <Link
              to={`/collection?categoryId=${encodeURIComponent(productData.categoryId?._id)}&subcategoryId=${encodeURIComponent(productData.subcategoryId._id)}`}
              className='hover:text-black'
            >
              {productData.subcategoryId.name}
            </Link>
          </>
        )}
        <span aria-hidden='true'>/</span>
        <span className='text-gray-800'>{productData.name}</span>
      </nav>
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
          {productData.sizes?.length > 0 && (
            <div className='flex flex-col gap-4 my-8'>
              <p>Select Size</p>
              <div className='flex gap-2'>
                {productData.sizes.map((item, index) => (
                  <button type='button' onClick={() => setSize(item)} key={index} className={`border py-2 px-4 bg-gray-100 ${item === size ? 'border-orange-500' : ''}`}>{item}</button>
                ))}
              </div>
            </div>
          )}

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
                        {Array.isArray(review.images) && review.images.length > 0 && (
                          <div className='mt-3 flex flex-wrap gap-3'>
                            {review.images.map((reviewImage) => (
                              <button
                                key={reviewImage.fileId}
                                type='button'
                                onClick={() => setReviewImageViewer(reviewImage.imageUrl)}
                                aria-label='View review photo'
                                className='overflow-hidden rounded-md border'
                              >
                                <img
                                  src={reviewImage.imageUrl}
                                  alt={`Photo shared by ${review.userName}`}
                                  loading='lazy'
                                  className='h-20 w-20 object-cover transition hover:scale-105 sm:h-24 sm:w-24'
                                />
                              </button>
                            ))}
                          </div>
                        )}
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
                            disabled={isSubmittingReview}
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
                  <div>
                    <label htmlFor='review-photos' className='mb-2 block'>
                      Product photos <span className='text-gray-500'>(up to 3, 5 MB each)</span>
                    </label>
                    <input
                      id='review-photos'
                      type='file'
                      accept='.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
                      multiple
                      disabled={isSubmittingReview || isPreparingPhotos}
                      onChange={selectReviewPhotos}
                      className='block w-full text-sm file:mr-3 file:cursor-pointer file:border-0 file:bg-gray-100 file:px-4 file:py-2'
                    />
                    {selectedPhotos.length > 0 && (
                      <div className='mt-3 flex flex-wrap gap-3'>
                        {selectedPhotos.map((photo) => (
                          <div key={photo.fingerprint} className='relative'>
                            <img
                              src={photo.previewUrl}
                              alt={`Preview of ${photo.file.name}`}
                              className='h-20 w-20 rounded-md border object-cover'
                            />
                            <button
                              type='button'
                              aria-label={`Remove ${photo.file.name}`}
                              disabled={isSubmittingReview}
                              onClick={() => removeReviewPhoto(photo.fingerprint)}
                              className='absolute -right-2 -top-2 rounded-full bg-black px-2 py-1 text-xs text-white disabled:opacity-50'
                            >
                              ×
                            </button>
                            <p className='mt-1 max-w-20 truncate text-xs text-gray-500'>{photo.file.name}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {isPreparingPhotos && <p className='mt-2 text-sm text-gray-500'>Preparing photos...</p>}
                    {uploadProgress !== null && isSubmittingReview && (
                      <div className='mt-3'>
                        <div className='mb-1 flex justify-between text-xs text-gray-500'>
                          <span>Uploading photos</span>
                          <span>{Math.round(uploadProgress)}%</span>
                        </div>
                        <progress value={uploadProgress} max='100' className='h-2 w-full accent-black' />
                      </div>
                    )}
                    {photoError && <p role='alert' className='mt-2 text-sm text-red-600'>{photoError}</p>}
                  </div>
                  <textarea
                    value={reviewComment}
                    onChange={(event) => updateReviewComment(event.target.value)}
                    disabled={isSubmittingReview}
                    maxLength={1000}
                    required
                    rows={4}
                    placeholder='Share your experience with this product'
                    className='w-full border px-3 py-2'
                  />
                  <button
                    type='submit'
                    disabled={isSubmittingReview || isPreparingPhotos || reviewRating === 0}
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
       <RelatedProducts
         categoryId={productData.categoryId?._id}
         subcategoryId={productData.subcategoryId?._id}
         productId={productData._id}
       />

      {reviewImageViewer && (
        <div
          role='dialog'
          aria-modal='true'
          aria-label='Review photo'
          onClick={() => setReviewImageViewer('')}
          className='fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4'
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className='relative max-h-full max-w-full'
          >
            <button
              type='button'
              onClick={() => setReviewImageViewer('')}
              className='absolute -right-3 -top-3 rounded-full bg-white px-3 py-1 text-lg'
              aria-label='Close photo'
            >
              ×
            </button>
            <img
              src={reviewImageViewer}
              alt='Enlarged customer review'
              className='max-h-[85vh] max-w-[90vw] rounded object-contain'
            />
          </div>
        </div>
      )}
    </div>
  ): <div className='opacity-0'></div>
}

export default Product
