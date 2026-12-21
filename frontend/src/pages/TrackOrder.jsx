import { useContext, useEffect, useState } from 'react'
import axios from 'axios'
import { useParams } from 'react-router-dom'
import { ShopContext } from '../context/ShopContext'

const orderStatuses = ['Order Placed', 'Packing', 'Shipped', 'Out for Delivery', 'Delivered']

const formatDate = (timestamp) => {
  const date = new Date(Number(timestamp))
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString()
}

const TrackOrder = () => {
  const { orderId } = useParams()
  const { backendUrl, token, currency, navigate } = useContext(ShopContext)
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return

    let active = true
    const loadOrder = async () => {
      try {
        const response = await axios.post(
          `${backendUrl}/api/order/userorders`,
          {},
          { headers: { token } }
        )
        if (!response.data.success) {
          throw new Error(response.data.message || 'Could not load this order.')
        }

        const trackedOrder = response.data.orders?.find(
          (userOrder) => String(userOrder._id) === orderId
        )
        if (!trackedOrder) {
          throw new Error('Order not found in your account.')
        }
        if (active) setOrder(trackedOrder)
        if (active) setError('')
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || requestError.message || 'Could not load this order.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadOrder()
    return () => {
      active = false
    }
  }, [backendUrl, orderId, token])

  const currentStatus = order?.status || 'Order Placed'
  const statusIndex = orderStatuses.findIndex(
    (status) => status.toLowerCase() === currentStatus.toLowerCase()
  )
  const address = order?.address || {}
  const addressName = [address.firstName, address.lastName].filter(Boolean).join(' ')
  const addressLines = [
    address.street,
    [address.city, address.state, address.zipCode].filter(Boolean).join(', '),
    address.country,
  ].filter(Boolean)

  return (
    <main className='mx-auto max-w-5xl py-8 pb-16'>
      <button onClick={() => navigate('/orders')} className='mb-6 text-sm text-gray-600 hover:text-black'>
        &larr; Back to orders
      </button>
      <h1 className='mb-6 text-2xl font-medium'>Track your order</h1>

      {!token ? (
        <div className='rounded-lg border border-gray-200 p-6 text-center'>
          <p className='text-gray-700'>Sign in to view your order tracking details.</p>
          <button
            onClick={() => navigate('/login')}
            className='mt-4 rounded border px-5 py-2 text-sm font-medium hover:bg-gray-50'
          >
            Sign in
          </button>
        </div>
      ) : loading ? (
        <p className='py-10 text-center text-gray-500' role='status'>Loading order details...</p>
      ) : error ? (
        <div className='rounded-lg border border-gray-200 p-6 text-center'>
          <p className='text-gray-700'>{error}</p>
          <button onClick={() => navigate('/orders')} className='mt-4 rounded border px-5 py-2 text-sm font-medium hover:bg-gray-50'>
            View my orders
          </button>
        </div>
      ) : order ? (
        <div className='space-y-6'>
          <section className='rounded-lg border border-gray-200 p-5 sm:p-7'>
            <div className='flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
              <div>
                <p className='text-sm text-gray-500'>Order number</p>
                <p className='mt-1 break-all font-medium text-gray-900'>{order._id}</p>
                <p className='mt-2 text-sm text-gray-500'>Placed {formatDate(order.date)}</p>
              </div>
              <div className='rounded-md bg-emerald-50 px-4 py-3 text-emerald-800'>
                <p className='text-xs uppercase tracking-wide'>Current status</p>
                <p className='mt-1 font-semibold'>{currentStatus}</p>
              </div>
            </div>

            {statusIndex === -1 && (
              <p className='mt-5 rounded bg-amber-50 p-3 text-sm text-amber-800'>
                The order has a status not represented in the standard delivery timeline.
              </p>
            )}

            <div className='mt-8 overflow-x-auto pb-2'>
              <div className='relative min-w-[680px]'>
                <div className='absolute left-[10%] right-[10%] top-4 h-0.5 bg-gray-200' aria-hidden='true'>
                  <div
                    className='h-full bg-emerald-500 transition-all'
                    style={{ width: statusIndex < 0 ? '0%' : `${(statusIndex / (orderStatuses.length - 1)) * 100}%` }}
                  />
                </div>
                <ol className='relative grid grid-cols-5' aria-label='Order progress'>
                  {orderStatuses.map((status, index) => {
                    const complete = statusIndex >= 0 && index < statusIndex
                    const current = index === statusIndex
                    return (
                      <li
                        key={status}
                        aria-current={current ? 'step' : undefined}
                        className='relative flex flex-col items-center px-1 text-center'
                      >
                        <span
                          className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold ${
                            current
                              ? 'motion-safe:animate-pulse border-emerald-600 bg-emerald-600 text-white ring-4 ring-emerald-100'
                              : complete
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-gray-300 bg-white text-gray-500'
                          }`}
                        >
                          {complete ? '✓' : index + 1}
                        </span>
                        <span className={`mt-3 text-xs font-medium sm:text-sm ${current ? 'text-emerald-700' : complete ? 'text-gray-800' : 'text-gray-500'}`}>
                          {status}
                        </span>
                        <span className='mt-1 text-xs text-gray-400'>
                          {current ? 'Current' : complete ? 'Completed' : 'Upcoming'}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </div>
          </section>

          <section className='grid gap-6 md:grid-cols-2'>
            <div className='rounded-lg border border-gray-200 p-5'>
              <h2 className='font-medium text-gray-900'>Delivery address</h2>
              <div className='mt-3 space-y-1 text-sm text-gray-600'>
                {addressName && <p className='font-medium text-gray-800'>{addressName}</p>}
                {addressLines.map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
                {address.phone && <p>Phone: {address.phone}</p>}
                {address.email && <p>Email: {address.email}</p>}
                {!addressName && addressLines.length === 0 && !address.phone && !address.email && (
                  <p>Address details are unavailable.</p>
                )}
              </div>
            </div>
            <div className='rounded-lg border border-gray-200 p-5'>
              <h2 className='font-medium text-gray-900'>Payment summary</h2>
              <dl className='mt-3 space-y-2 text-sm'>
                <div className='flex justify-between gap-4'>
                  <dt className='text-gray-500'>Method</dt>
                  <dd className='text-right text-gray-800'>{order.paymentMethod || 'Unavailable'}</dd>
                </div>
                <div className='flex justify-between gap-4'>
                  <dt className='text-gray-500'>Payment status</dt>
                  <dd className='text-right text-gray-800'>{order.payment ? 'Paid' : 'Pending'}</dd>
                </div>
                <div className='flex justify-between gap-4 border-t pt-2 font-semibold'>
                  <dt className='text-gray-900'>Order total</dt>
                  <dd className='text-gray-900'>{currency}{order.amount}</dd>
                </div>
              </dl>
            </div>
          </section>

          <section className='rounded-lg border border-gray-200 p-5 sm:p-6'>
            <h2 className='font-medium text-gray-900'>Items in this order</h2>
            <div className='mt-3 divide-y'>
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
                      <p className='font-medium text-gray-900'>{item.name}</p>
                      <p className='mt-1 text-sm text-gray-500'>
                        Quantity: {item.quantity}{item.size ? ` · Size: ${item.size}` : ''}
                      </p>
                    </div>
                    <p className='text-right text-sm text-gray-700'>
                      {currency}{item.price}
                      {item.quantity > 1 && <span className='block text-xs text-gray-500'>each</span>}
                    </p>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  )
}

export default TrackOrder
