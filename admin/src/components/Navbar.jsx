import React from 'react'
import {assets} from '../assets/assets'

const Navbar = ({setToken}) => {
  return (
    <div className='flex items-center border-b border-gray-200 py-2 px-[4%] justify-between'>
      <img className='w-[max(10%,80px)]' src={assets.Fitra_Admin_Pannel_LOGO} alt="" />
      <button onClick={()=>setToken('')} className='admin-button admin-button-secondary rounded-full px-5 py-2 sm:px-7'>Logout</button>
      
    </div>
  )
}

export default Navbar
