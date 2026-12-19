import {v2 as cloudinary} from "cloudinary";
import productModel from "../models/product_model.js";
import userModel from "../models/user_model.js";
import reviewUploadModel from "../models/reviewUploadModel.js";
import {MAX_REVIEW_IMAGES} from "../utils/reviewImageValidation.js";

// function for add product

const addProduct = async (req,res) =>{

  try {

    const {name,description,price,category,subCategory,sizes,bestseller} = req.body

    const normalizedCategory = typeof category === 'string' ? category.trim() : ''
    if (!normalizedCategory) {
      return res.status(400).json({success: false, message: 'Product category is required'})
    }

    let parsedSizes = []
    try {
      if (sizes) {
        parsedSizes = Array.isArray(sizes) ? sizes : JSON.parse(sizes)
      }
    } catch {
      return res.status(400).json({success: false, message: 'Product sizes must be a valid list'})
    }
    if (!Array.isArray(parsedSizes) || parsedSizes.some((size) => typeof size !== 'string')) {
      return res.status(400).json({success: false, message: 'Product sizes must be a valid list'})
    }

    const image1 = req.files.image1 && req.files.image1[0]
    const image2 = req.files.image2 && req.files.image2[0]
    const image3 = req.files.image3 && req.files.image3[0]
    const image4 = req.files.image4 && req.files.image4[0]

    const images = [image1,image2,image3,image4].filter((item)=> item!== undefined)

    let imagesUrl = await Promise.all(
      images.map(async (item) => {
        let result = await cloudinary.uploader.upload(item.path,{resource_type:'image'});
        return result.secure_url
      })

    )

    const productData = {
      name,
      description,
      category: normalizedCategory,
      price: Number(price),
      subCategory: typeof subCategory === 'string' ? subCategory.trim() : '',
      bestseller: bestseller==="true"?true:false,
      sizes: parsedSizes,
      image : imagesUrl,
      date: Date.now()

    }

    console.log(productData);

    const product = new productModel(productData);

    await product.save()

    
    

    res.json({success : true, message: "Product Added"})
    
    


    
  } catch (error) {
    console.log(error);
    

    res.json({success:false,message:error.message})
    
  }



}

//function for list product 

const listProducts = async (req,res) =>{

  try {

    const products = await productModel.find({});
    res.json({success:true,products})
    
  } catch (error) {
    console.log(error);
    res.json({success : false, message: error.message})
    
    
  }
  
}

//function for removing  product

const removeProduct = async (req,res) =>{

  try {

    await productModel.findByIdAndDelete(req.body.id)

    res.json({success:true , message:"Product Removed"})
    
  } catch (error) {
    console.log(error);
    res.json({success : false, message: error.message})
    
  }
  
}

//funtion for single product info

const singleProduct = async (req,res) =>{

  try {

    const {productId} = req.body
    const product = await productModel.findById(productId)
    res.json({success: true, product})
    
  } catch (error) {
    console.log(error);
    res.json({sucess:false , message:error.message})
    


    
  }
  
}

const addReview = async (req,res) => {
  try {
    const {productId, rating, comment, images = [], userId} = req.body
    const numericRating = Number(rating)
    const reviewComment = typeof comment === 'string' ? comment.trim() : ''

    if (!productId || !Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({success: false, message: 'Please provide a product and a rating from 1 to 5'})
    }

    if (!reviewComment || reviewComment.length > 1000) {
      return res.status(400).json({success: false, message: 'Review must be between 1 and 1000 characters'})
    }

    if (!Array.isArray(images) || images.length > MAX_REVIEW_IMAGES) {
      return res.status(400).json({success: false, message: 'A review can include up to 3 images'})
    }

    if (images.some((image) =>
      !image
      || typeof image.uploadToken !== 'string'
      || typeof image.fileId !== 'string'
      || typeof image.imageUrl !== 'string'
    )) {
      return res.status(400).json({success: false, message: 'Review images must be uploaded and verified first'})
    }

    const uploadTokens = images.map((image) => image.uploadToken)
    const fileIds = images.map((image) => image.fileId)
    if (new Set(uploadTokens).size !== uploadTokens.length || new Set(fileIds).size !== fileIds.length) {
      return res.status(400).json({success: false, message: 'Duplicate review images are not allowed'})
    }

    const [product, user] = await Promise.all([
      productModel.findById(productId),
      userModel.findById(userId).select('name')
    ])

    if (!product) {
      return res.status(404).json({success: false, message: 'Product not found'})
    }

    if (!user) {
      return res.status(401).json({success: false, message: 'User not found. Please sign in again'})
    }

    if (product.reviews.some((review) => review.userId === userId)) {
      return res.status(409).json({success: false, message: 'You have already reviewed this product'})
    }

    let verifiedImages = []
    if (images.length > 0) {
      const uploads = await reviewUploadModel.find({
        uploadToken: {$in: uploadTokens},
        userId,
        productId,
        status: 'uploaded',
        expiresAt: {$gt: new Date()}
      })

      if (uploads.length !== images.length) {
        return res.status(400).json({success: false, message: 'One or more review image uploads are invalid or expired'})
      }

      const uploadsByToken = new Map(uploads.map((upload) => [upload.uploadToken, upload]))
      verifiedImages = images.map((image) => {
        const upload = uploadsByToken.get(image.uploadToken)
        if (!upload || upload.fileId !== image.fileId || upload.imageUrl !== image.imageUrl) {
          throw new Error('Review image metadata does not match the verified upload')
        }

        return {imageUrl: upload.imageUrl, fileId: upload.fileId}
      })
    }

    product.reviews.push({
      userId,
      userName: user.name,
      rating: numericRating,
      comment: reviewComment,
      date: Date.now(),
      images: verifiedImages
    })
    await product.save()

    if (uploadTokens.length > 0) {
      try {
        await reviewUploadModel.deleteMany({uploadToken: {$in: uploadTokens}, userId})
      } catch (cleanupError) {
        console.error('Failed to remove completed review upload records:', cleanupError)
      }
    }

    const reviews = product.reviews
      .slice()
      .sort((first, second) => second.date - first.date)

    return res.json({success: true, reviews})
  } catch (error) {
    console.log(error)
    const isMetadataError = error.message === 'Review image metadata does not match the verified upload'
    return res.status(isMetadataError ? 400 : 500).json({
      success: false,
      message: isMetadataError ? error.message : 'Could not submit review'
    })
  }
}

export  {addProduct,listProducts,removeProduct,singleProduct,addReview}