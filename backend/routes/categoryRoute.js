import express from 'express'
import {
  createCategory,
  createSubcategory,
  listActiveSubcategories,
  listAdminCategories,
  listAdminSubcategories,
  listCategories,
  updateCategory,
  updateCategoryStatus,
  updateSubcategory,
  updateSubcategoryStatus
} from '../controllers/categoryController.js'
import adminAuth from '../middleware/adminAuth.js'

const categoryRouter = express.Router()

categoryRouter.get('/list', listCategories)
categoryRouter.get('/admin-list', adminAuth, listAdminCategories)
categoryRouter.get('/:categoryId/subcategories', listActiveSubcategories)
categoryRouter.get('/admin/:categoryId/subcategories', adminAuth, listAdminSubcategories)
categoryRouter.post('/add', adminAuth, createCategory)
categoryRouter.post('/update', adminAuth, updateCategory)
categoryRouter.post('/status', adminAuth, updateCategoryStatus)
categoryRouter.post('/subcategory/add', adminAuth, createSubcategory)
categoryRouter.post('/subcategory/update', adminAuth, updateSubcategory)
categoryRouter.post('/subcategory/status', adminAuth, updateSubcategoryStatus)

export default categoryRouter
