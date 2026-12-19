import mongoose from "mongoose";

const reviewImageSchema = new mongoose.Schema({
  imageUrl: {type: String, required: true},
  fileId: {type: String, required: true}
}, {_id: false})

const reviewSchema = new mongoose.Schema({
  userId: {type: String, required: true},
  userName: {type: String, required: true},
  rating: {type: Number, required: true, min: 1, max: 5},
  comment: {type: String, required: true, trim: true, maxlength: 1000},
  date: {type: Number, default: Date.now},
  images: {type: [reviewImageSchema], default: []}
}, {_id: false})

const productSchema = new mongoose.Schema({
  name: {type:String , required :true},
  description: {type : String, required: true},
  price : {type : Number , required: true},
  image : {type : Array , required: true},
  category : {type : String, required : true, trim: true},
  subCategory: {type : String, default: ''},
  sizes : {type : [String], default: []},
  bestseller : {type : Boolean},
  date : {type : Number , required : true},
  reviews: {type: [reviewSchema], default: []}

})

const productModel = mongoose.models.product || mongoose.model("product",productSchema);

export default productModel