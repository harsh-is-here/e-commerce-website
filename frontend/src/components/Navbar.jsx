import { useContext, useState } from 'react'
import {assets} from '../assets/assets'
import { Link, NavLink } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'

const navLinkClass = ({ isActive }) =>
  `rounded-full px-4 py-2 transition-colors duration-200 ${
    isActive
      ? 'bg-black text-white'
      : 'text-gray-600 hover:bg-white hover:text-black'
  }`

const mobileNavLinkClass = ({ isActive }) =>
  `mx-4 rounded-lg px-4 py-3 transition-colors duration-200 ${
    isActive
      ? 'bg-black text-white'
      : 'text-gray-700 hover:bg-gray-100 hover:text-black'
  }`

const Navbar = () => {
  const [visible,setVisible]=useState()
  const {setShowSearch , getCartCount , navigate , token , setToken, setCartItems, userProfile, setUserProfile} =useContext(ShopContext);

  const logout = () =>{
    navigate('/login')

    localStorage.removeItem('token')
    setToken('')
    setCartItems({})
    setUserProfile(null)
    

  }

  return (
    <div className='relative z-50 flex items-center justify-between py-5 font-medium'>
      <Link to= '/'><img src={assets.logo} className='w-36' alt=''/></Link>
      <ul className='hidden sm:flex items-center gap-1 rounded-full bg-gray-100 p-1 text-sm'>
        <NavLink to='/' className={navLinkClass}>
          <p>HOME</p>
        </NavLink>
         <NavLink to='/collection' className={navLinkClass}>
          <p>COLLECTION</p>
        </NavLink>
         <NavLink to='/about' className={navLinkClass}>
          <p>ABOUT</p>
        </NavLink>
         <NavLink to='/contact' className={navLinkClass}>
          <p>CONTACT</p>
        </NavLink>

      </ul>

      <div className='flex items-center gap-6'>
        <img onClick={()=>setShowSearch(true)} src={assets.search_icon} className='w-5 cursor-pointer' alt="" />

        <div className='group relative'>
          <img
            onClick={()=> token ? null : navigate('/login')}
            className={`cursor-pointer object-cover ${userProfile?.profilePhotoUrl ? 'h-6 w-6 rounded-full' : 'w-5'}`}
            src={userProfile?.profilePhotoUrl || assets.profile_icon}
            alt={userProfile?.profilePhotoUrl ? 'My profile' : 'Profile'}
          />
          {/* ----------- Drop Down -------------- */}
          {token && 
          <div className='hidden group-hover:block absolute dropdown-menu right-0 pt-4'>
            <div className='flex flex-col gap-2 w-36 py-3 px-5 bg-slate-100 text-gray-500 rounded'>
              <p onClick={()=> navigate('/profile')} className='cursor-pointer hover:text-black'>My Profile</p>
              <p onClick={()=> navigate('/orders')} className='cursor-pointer hover:text-black'>Orders</p>
              <p onClick={logout} className='cursor-pointer hover:text-black'>Logout</p>
            </div>
          </div>}

        </div>
        <Link to='/cart' className='relative'>
          <img src={assets.cart_icon} className='w-5' alt="" />
          <p className='absolute -right-2 -bottom-1 w-4 text-center leading-4 bg-black text-white aspect-square rounded-full text-[8px]'>{getCartCount()}</p>
        </Link>
        <img onClick={()=>setVisible(true)} src={assets.menu_icon} className='w-5 cursor-pointer sm:hidden' alt="" />
      

      </div>
      {/* side bar menu for small screen */}
      <div className={`absolute top-0 right-0 bottom-0 overflow-hidden bg-white transition-all ${visible ? 'w-full' : 'w-0'} flex flex-col`}>
        <div onClick={()=>setVisible(false)} className='flex items-center gap-2 text-gray-600 cursor-pointer'>
          <p>&larr;</p>
          <p>Back</p>
        </div>
        <NavLink onClick={() => setVisible(false)} className={mobileNavLinkClass} to='/'>HOME</NavLink>
        <NavLink onClick={() => setVisible(false)} className={mobileNavLinkClass} to='/collection'>COLLECTION</NavLink>
        <NavLink onClick={() => setVisible(false)} className={mobileNavLinkClass} to='/about'>ABOUT</NavLink>
        <NavLink onClick={() => setVisible(false)} className={mobileNavLinkClass} to='/contact'>CONTACT</NavLink>
        {token && <NavLink onClick={() => setVisible(false)} className={mobileNavLinkClass} to='/profile'>MY PROFILE</NavLink>}
        {token && <NavLink onClick={() => setVisible(false)} className={mobileNavLinkClass} to='/orders'>MY ORDERS</NavLink>}
      </div>

      
    </div>
  )
}

export default Navbar
