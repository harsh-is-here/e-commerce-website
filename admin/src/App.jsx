import React, { useEffect, useState } from 'react'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import { Route, Routes } from 'react-router-dom'
import Add from './pages/add'
import List from './pages/list'
import Orders from './pages/orders'
import Categories from './pages/categories'
import Login from './components/Login'
import { ToastContainer} from 'react-toastify';

export const backendUrl = import.meta.env.VITE_BACKEND_URL;
export const currency = '$'

const App = () => {
  const [token, setToken] = useState(localStorage.getItem('token')?localStorage.getItem('token'):'')

  useEffect(()=>{

    localStorage.setItem('token',token)


  },[token])

  return (
    <div className='bg-gray-50 min-h-screen'>
      <ToastContainer/>

      { token === ""
      ? <Login setToken={setToken} />
      : <>
        <Navbar setToken={setToken} />
        <hr />
        <div className='flex w-full'>
          <Sidebar />
          <div className='w-[70%] mx-auto ml-[max(5vw,25px)] my-8 text-gray-600 text-base'>
            <Routes>
              <Route path='/add' element={<Add token={token} />}/>
              <Route path='/edit/:productId' element={<Add token={token} />}/>
              <Route path='/list' element={<List token={token} />}/>
              <Route path='/categories' element={<Categories token={token} />}/>
              <Route path='/orders' element={<Orders token={token} />}/>
            </Routes>

            

          </div>
        
          
        
        </div>

      </>
    }

      <div className='admin-watermark' aria-hidden='true'>
        {Array.from({ length: 12 }, (_, index) => <span key={index}>Admin</span>)}
      </div>
      
    </div>
  )
}

export default App
