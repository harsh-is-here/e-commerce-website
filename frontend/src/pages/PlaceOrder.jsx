import React, { useContext, useEffect, useState } from 'react'
import Title from '../components/Title'
import CartTotal from '../components/CartTotal'
import { assets } from '../assets/assets'
import { ShopContext } from '../context/ShopContext'
import { toast } from 'react-toastify'
import axios from 'axios'

const PlaceOrder = () => {

  const [method,setMethod] = useState('cod');
  const {
    navigate,
    backendUrl,
    token,
    cartItems,
    setCartItems,
    getCartAmount,
    delivery_fee,
    products,
    userProfile,
    setUserProfile
  } = useContext(ShopContext)
  const [formData,setFormData] = useState({
    firstName:'',
    lastName:'',
    email:'',
    street:'',
    city:'',
    state:'',
    zipCode:'',
    country:'',
    phone:''

  })

  const onChangeHandler = (event)=>{

    const name = event.target.name;
    const value = event.target.value;

    setFormData(data=>({...data,[name]:value}))





  }

  useEffect(() => {
    let active = true
    const fillAddress = (address = {}) => {
      const savedFields = {
        firstName: address.firstName || '',
        lastName: address.lastName || '',
        email: address.email || '',
        street: address.street || '',
        city: address.city || '',
        state: address.state || '',
        zipCode: address.zipCode || '',
        country: address.country || '',
        phone: address.phone || ''
      }

      if (!Object.values(savedFields).some(Boolean)) return
      setFormData((current) => Object.values(current).some((value) => value.trim())
        ? current
        : savedFields
      )
    }

    if (!token) return undefined
    if (userProfile) {
      fillAddress(userProfile.address)
      return () => {
        active = false
      }
    }

    axios.get(`${backendUrl}/api/user/profile`, {headers: {token}})
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || 'Could not load your saved delivery address.')
        }
        if (active) {
          setUserProfile(response.data.profile)
          fillAddress(response.data.profile.address)
        }
      })
      .catch((error) => {
        if (active) toast.error(error.response?.data?.message || error.message)
      })

    return () => {
      active = false
    }
  }, [backendUrl, setUserProfile, token, userProfile])

  const onSubmitHandler = async (event)=>{
    event.preventDefault()
    try {

      let orderItems = []

      for(const items in cartItems){
        for(const item in cartItems[items]){
          if(cartItems[items][item] > 0){
            const itemInfo = structuredClone(products.find(product => product._id === items))
            if (itemInfo) {
              itemInfo.size = item
              itemInfo.quantity = cartItems[items][item]
              orderItems.push(itemInfo)
              
            }


          }
        }

      }
      
      let orderData = {
        address : formData,
        items: orderItems,
        amount: getCartAmount() + delivery_fee

      }
      switch (method) {
        // API calls for COD
        case 'cod':
          const response = await axios.post(backendUrl + '/api/order/place', orderData, {headers:{token}});
          console.log(response.data);
          
          if (response.data.success) {

            setCartItems({})

            navigate('/orders')
            
          }else{
            toast.error(response.data.message)

          }
          
          break;
        
        case 'stripe':
          
          
          const responseStripe = await axios.post(backendUrl + '/api/order/stripe',orderData,{headers:{token}});
          console.log(responseStripe.data.success);
          
          if(responseStripe.data.success){
            const {session_url} = responseStripe.data
            window.location.replace(session_url)
          } else{
            toast.error(responseStripe.data.message)
          }




          break;

        case 'razorpay':

        const responseRazorpay = await axios.post(backendUrl + '/api/order/razorpay',orderData,{headers:{token}});

        if (responseRazorpay.data.success) {
          if (!window.Razorpay) {
            throw new Error('Razorpay Checkout failed to load. Please refresh and try again.')
          }

          const {order, key} = responseRazorpay.data
          if (!key || !order?.id) {
            throw new Error('Razorpay order or key is missing from the backend response. Restart the backend and try again.')
          }

          const razorpayCheckout = new window.Razorpay({
            key,
            amount: order.amount,
            currency: order.currency,
            name: 'Fitra',
            description: 'Order payment',
            order_id: order.id,
            prefill: {
              name: `${formData.firstName} ${formData.lastName}`.trim(),
              email: formData.email,
              contact: formData.phone,
            },
            handler: async (paymentResponse) => {
              try {
                const verificationResponse = await axios.post(
                  backendUrl + '/api/order/verifyRazorpay',
                  paymentResponse,
                  {headers:{token}}
                )
                if (verificationResponse.data.success) {
                  setCartItems({})
                  navigate('/orders')
                } else {
                  toast.error(verificationResponse.data.message)
                }
              } catch (error) {
                console.log(error)
                toast.error(error.message)
              }
            },
          })
          razorpayCheckout.open()
        }else{
          toast.error(responseRazorpay.data.message)
        }


      
        default:
          break;
      }
      


      
    } catch (error) {
      console.log(error)
      toast.error(error.message)
    }
     

  }

  



  
  return (
    <form onSubmit = {onSubmitHandler} className='flex flex-col sm:flex-row justify-between gap-4 pt-5 sm:pt-14 min-h-[80vh] border-t'>

      {/* ---------------------left side-------------------------- */}
      <div className='flex flex-col gap-4 w-full sm:max-w-120'>
        <div className='text-xl sm:text-2xl my-3'>
          <Title text1={'DELIVERY'} text2={'INFORMATION'}/>

          


        </div>
        <div className='flex gap-3'>
          <input required onChange={onChangeHandler} name='firstName' value={formData.firstName} type="text" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='First name' />
          <input required onChange={onChangeHandler} name='lastName' value={formData.lastName} type="text" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='Last name' />

        </div>
        <input required onChange={onChangeHandler} name='email' value={formData.email} type="email" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='Email' />
        <input required onChange={onChangeHandler} name='street' value={formData.street} type="text" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='Street' />
        <div className='flex gap-3'>
          <input required onChange={onChangeHandler} name='city' value={formData.city} type="text" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='City' />
          <input required onChange={onChangeHandler} name='state' value={formData.state} type="text" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='State' />

        </div>
        <div className='flex gap-3'>
          <input required onChange={onChangeHandler} name='zipCode' value={formData.zipCode} type="number" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='Zipcode' />
          <input required onChange={onChangeHandler} name='country' value={formData.country} type="text" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='Country' />

        </div>
        <input required onChange={onChangeHandler} name='phone' value={formData.phone}required  type="number" className='border border-gray-300 rounded py-1.5 px-3.5 w-full' placeholder='Phone' />
        


      </div>

      {/* -------------------Right Side------------------- */}
      <div className='mt-8'>

        <div className='mt-8 min-w-80'>
          <CartTotal/>

        </div>

        <div className='mt-12'>
          <Title text1={"PAYMENT"} text2={"METHOD"}/>
          {/* -----------------------------Payement Method Selection ---------------------------  */}
          <div className='flex gap-3 flex-col sm:flex-row flex-wrap'>

            <div onClick={()=> setMethod('stripe')} className='flex items-center gap-3 border p-2 px-3 cursor-pointer '>
              <p className={`min-w-3.5 h-3.5 border rounded-full ${method === 'stripe' ? 'bg-green-400' : '' }`}></p>
              <img className='h-5 mx-4' src={assets.stripe_logo} alt="" />

            </div>

            <div onClick={()=> setMethod('razorpay')} className='flex items-center gap-3 border p-2 px-3 cursor-pointer '>
              <p className={`min-w-3.5 h-3.5 border rounded-full ${method === 'razorpay' ? 'bg-green-400' : '' }`}></p>
              <img className='h-5 mx-4' src={assets.razorpay_logo} alt="" />

            </div>

            <div onClick={()=> setMethod('cod')} className='flex items-center gap-3 border p-2 px-3 cursor-pointer '>
              <p className={`min-w-3.5 h-3.5 border rounded-full ${method === 'cod' ? 'bg-green-400' : '' }`}></p>
              <p className='text-gray-500 text-sm font-medium mx-4' >CASH ON DELIVERY</p>

            </div>

          </div>

          <div className='w-full text-end mt-8' >
            <button type='submit'  className='bg-black text-white px-16 py-3 text-sm'>PLACE ORDER</button>

          </div>

        </div>

      </div>
    
    </form>
  )
}

export default PlaceOrder
