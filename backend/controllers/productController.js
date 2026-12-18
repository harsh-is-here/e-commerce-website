import {v2 as cloudinary} from "cloudinary";
import productModel from "../models/product_model.js";
import userModel from "../models/user_model.js";

// function for add product

const addProduct = async (req,res) =>{

  try {

    const {name,description,price,category,subCategory,sizes,bestseller} = req.body

    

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
      category,
      price: Number(price),
      subCategory,
      bestseller: bestseller==="true"?true:false,
      sizes:JSON.parse(sizes),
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
    const {productId, rating, comment, userId} = req.body
    const numericRating = Number(rating)
    const reviewComment = typeof comment === 'string' ? comment.trim() : ''

    if (!productId || !Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.json({success: false, message: 'Please provide a product and a rating from 1 to 5'})
    }

    if (!reviewComment || reviewComment.length > 1000) {
      return res.json({success: false, message: 'Review must be between 1 and 1000 characters'})
    }

    const [product, user] = await Promise.all([
      productModel.findById(productId),
      userModel.findById(userId).select('name')
    ])

    if (!product) {
      return res.json({success: false, message: 'Product not found'})
    }

    if (!user) {
      return res.json({success: false, message: 'User not found. Please sign in again'})
    }

    if (product.reviews.some((review) => review.userId === userId)) {
      return res.json({success: false, message: 'You have already reviewed this product'})
    }

    product.reviews.push({
      userId,
      userName: user.name,
      rating: numericRating,
      comment: reviewComment,
      date: Date.now()
    })
    await product.save()

    const reviews = product.reviews
      .slice()
      .sort((first, second) => second.date - first.date)

    return res.json({success: true, reviews})
  } catch (error) {
    console.log(error)
    return res.json({success: false, message: error.message})
  }
}

export  {addProduct,listProducts,removeProduct,singleProduct,addReview}