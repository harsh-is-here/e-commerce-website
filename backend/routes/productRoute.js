import express from "express"
import {addProduct,listProducts,removeProduct,singleProduct,addReview} from "../controllers/productController.js"
import upload from "../middleware/multer.js";
import adminAuth from "../middleware/adminAuth.js";
import authUser from "../middleware/auth.js";
import {
  requestReviewUploadAuth,
  completeReviewUpload,
  cancelReviewUpload
} from "../controllers/reviewUploadController.js";

const productRouter = express.Router();

productRouter.post('/add',adminAuth,upload.fields([{name:'image1',maxCount:1} , {name:'image2',maxCount:1} , {name:'image3',maxCount:1} , {name:'image4',maxCount:1}]),addProduct);
productRouter.post('/remove',adminAuth,removeProduct);
productRouter.post('/single',singleProduct);
productRouter.post('/review',authUser,addReview);
productRouter.post('/review-upload-auth',authUser,requestReviewUploadAuth);
productRouter.post('/review-upload-complete',authUser,completeReviewUpload);
productRouter.post('/review-upload-cancel',authUser,cancelReviewUpload);
productRouter.get('/list',listProducts);


export default productRouter
