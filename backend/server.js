import express from 'express'
import cors from 'cors'
import './config/env.js'
import connectDB from './config/mongodb.js'
import connectCloudinary from './config/cloudinary.js'
import userRouter from './routes/userRoute.js'
import productRouter from './routes/productRoute.js'
import cartRouter from './routes/cartRoute.js'
import orderRouter from './routes/orderRoute.js'
import assistantRouter from './routes/assistantRoute.js'
import categoryRouter from './routes/categoryRoute.js'
import {startReviewUploadCleanup} from './services/reviewUploadCleanup.js'

// App config

const app = express()
const port = process.env.PORT || 4000
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map((origin) => new URL(origin).origin)

connectDB()
  .then(startReviewUploadCleanup)
  .catch((error) => console.error('Database connection failed:', error))
connectCloudinary()

// middlewares

app.use(express.json())
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.includes(origin))
  }
}))

//api endpoints

app.use('/api/user',userRouter)

app.use('/api/product',productRouter)

app.use('/api/category',categoryRouter)

app.use('/api/cart',cartRouter)

app.use('/api/order',orderRouter)

app.use('/api/assistant', assistantRouter)

app.get('/',(req,res)=>{
  res.send("API Working")
})

app.listen(port,()=>{
  console.log('Server started on PORT : '+ port);
  
})

