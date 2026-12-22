import { createContext, useEffect, useState } from "react";

import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import axios from 'axios'

export const ShopContext= createContext();

const ShopContextProvider = (props) => {

  const currency='$';
  const delivery_fee=10;
  const backendUrl = import.meta.env.VITE_BACKEND_URL
  const [search,setSearch] = useState('');
  const [showSearch,setShowSearch] = useState(false);
  const [cartItems,setCartItems] = useState({});
  const [products,setProducts] = useState([]);
  const [productsLoading,setProductsLoading] = useState(true);
  const [token,setToken] = useState('');
  const [userProfile,setUserProfile] = useState(null);
  const navigate = useNavigate();

  



  const addToCart = async (itemId,size)=>{

    const product = products.find((item) => item._id === itemId)
    if (!product) {
      toast.error('Product is not available')
      return
    }

    const sizeOptions = Array.isArray(product.sizes) ? product.sizes : []
    if (sizeOptions.length > 0 && !sizeOptions.includes(size)) {
      toast.error('Select Product Size');
      return
    }
    const selectedSize = sizeOptions.length > 0 ? size : ''

    let cartData = structuredClone(cartItems);

    if (cartData[itemId]) {
      if (cartData[itemId][selectedSize]) {
        cartData[itemId][selectedSize]+=1;
        
      }
      else{
        cartData[itemId][selectedSize]=1;
      }
      
    }
    else{
      cartData[itemId]={};
      cartData[itemId][selectedSize]=1;
    }
    setCartItems(cartData);

    if (token) {
      try {
        await axios.post(backendUrl + '/api/cart/add',{itemId,size:selectedSize},{headers:{token}})

        
      } catch (error) {
        console.log(error);
        toast.error(error.message)
        
      }
      
    }

  }

  const getCartCount = ()=> {
    let totalCount =0;
    for(const items in cartItems){
      for(const item in cartItems[items]){
        try{
          if (cartItems[items][item]>0) {
            totalCount+=cartItems[items][item];
            
          }

        } catch(error){

        }
      }


    }
    return totalCount;
  }

  const updateQuantity = async (itemId,size,quantity)=>{
    let cartData = structuredClone(cartItems);

    cartData[itemId][size] = quantity;

    setCartItems(cartData);

    if (token) {
      try {
        await axios.post(backendUrl + '/api/cart/update',{itemId,size,quantity} , {headers:{token}})

        
      } catch (error) {
        console.log(error);
        toast.error(error.message)
        
        
      }
      
    }
    
  }


  const getCartAmount = ()=>{
    let totalAmount =0;
    for(const items in cartItems){
      let itemInfo = products.find((product)=> product._id === items);
      for(const item in cartItems[items]){
        try{
          if(cartItems[items][item] > 0){
            totalAmount += itemInfo.price * cartItems[items][item];
          }
        } catch(error){

        }
      }
    }
    return totalAmount;

  }

  const getProductsData = async () =>{

    setProductsLoading(true)
    try {

      const response = await axios.get(backendUrl + '/api/product/list')
      if (response.data.success) {
        setProducts(response.data.products)
        
      }else{
        toast.error(response.data.message)
      }
      
      
      
    } catch (error) {
      console.log(error);
      toast.error(error.message)
      
      
    } finally {
      setProductsLoading(false)
    }

  }

  const getUserCart = async (token)=>{

    try {
      const response = await axios.post(backendUrl + '/api/cart/get' , {} , {headers : {token}})
      if (response.data.success) {

        setCartItems(response.data.cartData)
        
      }
    } catch (error) {
      console.log(error);
      toast.error(error.message)
      
    }


  }

  useEffect(()=>{
    getProductsData()

  },[])

  useEffect(()=>{
    if (!token && localStorage.getItem('token')) {
      setToken(localStorage.getItem('token'))
      getUserCart(localStorage.getItem('token'))
      
    }

  },[])

  useEffect(() => {
    if (!token) return undefined

    let active = true
    axios.get(backendUrl + '/api/user/profile', {headers: {token}})
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || 'Could not load your profile')
        }
        if (active) setUserProfile(response.data.profile)
      })
      .catch((error) => {
        if (active) {
          toast.error(error.response?.data?.message || error.message || 'Could not load your profile')
        }
      })

    return () => {
      active = false
    }
  },[backendUrl,token])



  const value ={
    products , setProducts, productsLoading, currency , delivery_fee,
    search , setSearch, showSearch,setShowSearch,
    cartItems,setCartItems,addToCart,getCartCount,updateQuantity,
    getCartAmount,navigate,backendUrl,token,setToken,userProfile,setUserProfile

    

  }

  return (
    <ShopContext.Provider value={value}>
      {props.children}
    </ShopContext.Provider>
  )

}

export default ShopContextProvider;