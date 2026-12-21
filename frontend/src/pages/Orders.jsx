import { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'
import Title from '../components/Title'

const Orders = () => {
  const { backendUrl, token, currency, navigate } = useContext(ShopContext)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!token) return

    let active = true
    axios
      .post(
        `${backendUrl}/api/order/userorders`,
        {},
        { headers: { token } }
      )
      .then((response) => {
        if (!response.data.success) {
          throw new Error(response.data.message || 'Could not load your orders.')
        }

        const loadedOrders = Array.isArray(response.data.orders) ? response.data.orders : []
        if (active) {
          setOrders(loadedOrders.sort((first, second) => Number(second.date) - Number(first.date)))
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || requestError.message || 'Could not load your orders.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [backendUrl, reloadKey, token])

  return (
    <main className='pt-8 pb-16'>
      <div className='mb-6 text-2xl'>
        <Title text1='MY' text2='ORDERS' />
      </div>

      {!token ? (
        <div className='rounded-lg border border-gray-200 p-6 text-center'>
          <p className='text-gray-700'>Please sign in to view your orders.</p>
          <button
            onClick={() => navigate('/login')}
            className='mt-4 rounded border px-5 py-2 text-sm font-medium hover:bg-gray-50'
          >
            Sign in
          </button>
        </div>
      ) : loading ? (
        <p className='py-10 text-center text-gray-500' role='status'>Loading your orders...</p>
      ) : error ? (
        <div className='rounded-lg border border-gray-200 p-6 text-center'>
          <p className='text-gray-700'>{error}</p>
          <button
            onClick={() => {
              setLoading(true)
              setError('')
              setReloadKey((key) => key + 1)
            }}
            className='mt-4 rounded border px-5 py-2 text-sm font-medium hover:bg-gray-50'
          >
            Try again
          </button>
        </div>
      ) : orders.length === 0 ? (
        <p className='py-10 text-center text-gray-500'>You have no orders yet.</p>
      ) : (
        <div className='space-y-5'>
          {orders.map((order) => (
            <article key={order._id} className='rounded-lg border border-gray-200 p-4 sm:p-6'>
              <div className='flex flex-col gap-2 border-b pb-4 sm:flex-row sm:items-center sm:justify-between'>
                <div>
                  <p className='font-medium text-gray-900'>Order #{String(order._id).slice(-8).toUpperCase()}</p>
                  <p className='mt-1 text-sm text-gray-500'>
                    Placed {new Date(Number(order.date)).toLocaleDateString()}
                  </p>
                </div>
                <p className='text-sm font-medium text-gray-700'>{order.status || 'Order Placed'}</p>
              </div>

              <div className='divide-y'>
                {(Array.isArray(order.items) ? order.items : []).map((item, index) => {
                  const image = Array.isArray(item.image) ? item.image[0] : item.image
                  return (
                    <div key={`${item._id || item.name}-${index}`} className='flex items-center gap-4 py-4'>
                      {image ? (
                        <img src={image} alt={item.name || 'Ordered product'} className='h-16 w-16 rounded object-cover' />
                      ) : (
                        <div className='h-16 w-16 rounded bg-gray-100' aria-hidden='true' />
                      )}
                      <div className='min-w-0 flex-1'>
                        <p className='truncate text-sm font-medium text-gray-900'>{item.name}</p>
                        <p className='mt-1 text-sm text-gray-500'>
                          Qty {item.quantity}{item.size ? ` · Size ${item.size}` : ''}
                        </p>
                      </div>
                      <p className='text-sm text-gray-700'>{currency}{item.price}</p>
                    </div>
                  )
                })}
              </div>

              <div className='flex flex-col gap-4 border-t pt-4 sm:flex-row sm:items-center sm:justify-between'>
                <div className='text-sm text-gray-600'>
                  <p>{order.paymentMethod || 'Payment method unavailable'} · {order.payment ? 'Paid' : 'Payment pending'}</p>
                  <p className='mt-1 font-semibold text-gray-900'>Order total: {currency}{order.amount}</p>
                </div>
                <button
                  onClick={() => navigate(`/track-order/${order._id}`)}
                  className='rounded border border-black px-5 py-2 text-sm font-medium transition-colors hover:bg-black hover:text-white'
                >
                  Track order
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}

export default Orders
