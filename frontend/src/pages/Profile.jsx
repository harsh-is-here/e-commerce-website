import { useContext, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'

const MAX_PROFILE_PHOTO_SIZE = 5 * 1024 * 1024
const PROFILE_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const EMPTY_ADDRESS = {
  firstName: '',
  lastName: '',
  email: '',
  street: '',
  city: '',
  state: '',
  zipCode: '',
  country: '',
  phone: ''
}
const ADDRESS_FIELDS = [
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['email', 'Email address'],
  ['phone', 'Phone'],
  ['street', 'Street address'],
  ['city', 'City'],
  ['state', 'State / Province'],
  ['zipCode', 'ZIP / Postal code'],
  ['country', 'Country']
]
const ADDRESS_AUTOCOMPLETE = {
  firstName: 'given-name',
  lastName: 'family-name',
  email: 'email',
  phone: 'tel',
  street: 'street-address',
  city: 'address-level2',
  state: 'address-level1',
  zipCode: 'postal-code',
  country: 'country-name'
}

const getInitials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')

const formatDate = (date) => {
  const parsedDate = new Date(date)
  return Number.isNaN(parsedDate.getTime())
    ? 'Date unavailable'
    : parsedDate.toLocaleDateString(undefined, {year: 'numeric', month: 'short', day: 'numeric'})
}

const getDeliveryAddress = (address = {}) => [
  [address.firstName, address.lastName].filter(Boolean).join(' '),
  address.street,
  [address.city, address.state, address.zipCode].filter(Boolean).join(', '),
  address.country,
  address.phone
].filter(Boolean)

const Profile = () => {
  const {backendUrl, token, navigate, currency, setUserProfile} = useContext(ShopContext)
  const [profile, setProfile] = useState(null)
  const [formData, setFormData] = useState({name: '', email: ''})
  const [addressData, setAddressData] = useState(EMPTY_ADDRESS)
  const [orders, setOrders] = useState([])
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [profileLoading, setProfileLoading] = useState(true)
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [profileError, setProfileError] = useState('')
  const [addressError, setAddressError] = useState('')
  const [ordersError, setOrdersError] = useState('')
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isSavingAddress, setIsSavingAddress] = useState(false)
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const photoInput = useRef(null)

  useEffect(() => {
    if (!photoPreview) return undefined
    return () => URL.revokeObjectURL(photoPreview)
  }, [photoPreview])

  useEffect(() => {
    if (!token) return undefined

    let active = true

    axios.get(`${backendUrl}/api/user/profile`, {headers: {token}})
      .then((response) => {
        if (!response.data.success) throw new Error(response.data.message || 'Could not load your profile.')
        if (active) {
          setProfile(response.data.profile)
          setUserProfile(response.data.profile)
          setFormData({name: response.data.profile.name, email: response.data.profile.email})
          setAddressData({...EMPTY_ADDRESS, ...response.data.profile.address})
        }
      })
      .catch((error) => {
        if (active) {
          setProfileError(error.response?.data?.message || error.message || 'Could not load your profile.')
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false)
      })

    axios.post(`${backendUrl}/api/order/userorders`, {}, {headers: {token}})
      .then((response) => {
        if (!response.data.success) throw new Error(response.data.message || 'Could not load your orders.')
        const sortedOrders = (Array.isArray(response.data.orders) ? response.data.orders : [])
          .sort((first, second) => Number(second.date) - Number(first.date))
        if (active) setOrders(sortedOrders)
      })
      .catch((error) => {
        if (active) {
          setOrdersError(error.response?.data?.message || error.message || 'Could not load your orders.')
        }
      })
      .finally(() => {
        if (active) setOrdersLoading(false)
      })

    return () => {
      active = false
    }
  }, [backendUrl, setUserProfile, token])

  const onProfileSubmit = async (event) => {
    event.preventDefault()
    setIsSavingProfile(true)
    setProfileError('')
    try {
      const response = await axios.put(`${backendUrl}/api/user/profile`, formData, {headers: {token}})
      if (!response.data.success) throw new Error(response.data.message || 'Could not update your profile.')
      setProfile(response.data.profile)
      setUserProfile(response.data.profile)
      setFormData({name: response.data.profile.name, email: response.data.profile.email})
    } catch (error) {
      setProfileError(error.response?.data?.message || error.message || 'Could not update your profile.')
    } finally {
      setIsSavingProfile(false)
    }
  }

  const onPhotoSelect = (event) => {
    const selectedPhoto = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!selectedPhoto) return

    if (!PROFILE_PHOTO_TYPES.has(selectedPhoto.type)) {
      setProfileError('Choose a JPG, PNG, or WebP photo.')
      return
    }
    if (selectedPhoto.size <= 0 || selectedPhoto.size > MAX_PROFILE_PHOTO_SIZE) {
      setProfileError('Profile photos must be 5 MB or smaller.')
      return
    }

    setProfileError('')
    setPhoto(selectedPhoto)
    setPhotoPreview(URL.createObjectURL(selectedPhoto))
  }

  const onAddressSubmit = async (event) => {
    event.preventDefault()
    setIsSavingAddress(true)
    setAddressError('')
    try {
      const response = await axios.put(
        `${backendUrl}/api/user/profile/address`,
        {address: addressData},
        {headers: {token}}
      )
      if (!response.data.success) throw new Error(response.data.message || 'Could not update your delivery address.')
      setProfile(response.data.profile)
      setUserProfile(response.data.profile)
      setAddressData({...EMPTY_ADDRESS, ...response.data.profile.address})
    } catch (error) {
      setAddressError(error.response?.data?.message || error.message || 'Could not update your delivery address.')
    } finally {
      setIsSavingAddress(false)
    }
  }

  const onPhotoUpload = async () => {
    if (!photo) return
    setIsUploadingPhoto(true)
    setProfileError('')
    const formData = new FormData()
    formData.append('profilePhoto', photo)
    try {
      const response = await axios.post(`${backendUrl}/api/user/profile/photo`, formData, {headers: {token}})
      if (!response.data.success) throw new Error(response.data.message || 'Could not upload your profile photo.')
      setProfile(response.data.profile)
      setUserProfile(response.data.profile)
      setPhoto(null)
      setPhotoPreview('')
    } catch (error) {
      setProfileError(error.response?.data?.message || error.message || 'Could not upload your profile photo.')
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  if (!token) {
    return (
      <main className='mx-auto my-16 max-w-xl rounded-2xl border border-gray-200 p-8 text-center'>
        <h1 className='prata-regular text-3xl text-gray-900'>Your account</h1>
        <p className='mt-3 text-sm text-gray-600'>Sign in to view and manage your profile.</p>
        <button
          onClick={() => navigate('/login')}
          className='mt-6 rounded-full bg-black px-6 py-3 text-sm text-white transition hover:bg-gray-800'
        >
          Sign in
        </button>
      </main>
    )
  }

  if (profileLoading) {
    return <p className='py-20 text-center text-sm text-gray-500' role='status'>Loading your profile...</p>
  }

  if (!profile) {
    return (
      <main className='mx-auto my-12 max-w-xl rounded-2xl border border-gray-200 p-8 text-center'>
        <p className='text-sm text-gray-700'>{profileError || 'Your profile could not be loaded.'}</p>
        <button onClick={() => window.location.reload()} className='mt-4 text-sm underline'>Try again</button>
      </main>
    )
  }

  const latestOrder = orders[0]
  const addressLines = getDeliveryAddress(latestOrder?.address)
  const orderTotal = orders.reduce((total, order) => total + (Number(order.amount) || 0), 0)
  const avatarSource = photoPreview || profile.profilePhotoUrl

  return (
    <main className='mx-auto max-w-6xl pb-16 pt-8'>
      <div className='mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between'>
        <div>
          <p className='text-xs font-medium uppercase tracking-[0.22em] text-gray-500'>Account</p>
          <h1 className='prata-regular mt-2 text-3xl text-gray-900 sm:text-4xl'>My profile</h1>
        </div>
        <button
          onClick={() => navigate('/orders')}
          className='w-fit text-sm font-medium text-gray-700 underline underline-offset-4 hover:text-black'
        >
          View all orders
        </button>
      </div>

      {profileError && (
        <p className='mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700' role='alert'>
          {profileError}
        </p>
      )}

      <section className='grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]'>
        <article className='rounded-2xl border border-gray-200 bg-white p-5 sm:p-8'>
          <div className='flex flex-col gap-6 border-b border-gray-100 pb-7 sm:flex-row sm:items-center'>
            <div className='relative h-28 w-28 shrink-0 self-center overflow-hidden rounded-full bg-gray-100 sm:self-auto'>
              {avatarSource ? (
                <img src={avatarSource} alt={`${profile.name}'s profile`} className='h-full w-full object-cover' />
              ) : (
                <div className='flex h-full w-full items-center justify-center text-3xl font-medium text-gray-500'>
                  {getInitials(profile.name) || '?'}
                </div>
              )}
            </div>
            <div className='min-w-0 flex-1 text-center sm:text-left'>
              <p className='text-xs font-medium uppercase tracking-[0.18em] text-gray-500'>Your account</p>
              <h2 className='mt-2 truncate text-2xl font-medium text-gray-900'>{profile.name}</h2>
              <p className='mt-1 truncate text-sm text-gray-500'>{profile.email}</p>
              <p className='mt-3 text-xs text-gray-500'>Member since {formatDate(profile.createdAt)}</p>
              <div className='mt-4 flex flex-wrap justify-center gap-3 sm:justify-start'>
                <button
                  type='button'
                  onClick={() => photoInput.current?.click()}
                  className='rounded-full border border-gray-300 px-4 py-2 text-xs font-medium transition hover:border-black'
                >
                  {avatarSource ? 'Choose new photo' : 'Add profile photo'}
                </button>
                <input
                  ref={photoInput}
                  type='file'
                  accept='image/jpeg,image/png,image/webp'
                  onChange={onPhotoSelect}
                  className='hidden'
                  aria-label='Choose a profile photo'
                />
                {photo && (
                  <button
                    type='button'
                    onClick={onPhotoUpload}
                    disabled={isUploadingPhoto}
                    className='rounded-full bg-black px-4 py-2 text-xs font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60'
                  >
                    {isUploadingPhoto ? 'Uploading...' : 'Save photo'}
                  </button>
                )}
              </div>
              <p className='mt-3 text-xs text-gray-400'>JPG, PNG, or WebP · Up to 5 MB</p>
            </div>
          </div>

          <form onSubmit={onProfileSubmit} className='pt-7'>
            <div className='mb-5'>
              <h3 className='text-lg font-medium text-gray-900'>Personal information</h3>
              <p className='mt-1 text-sm text-gray-500'>Keep your account details up to date.</p>
            </div>
            <div className='grid gap-4 sm:grid-cols-2'>
              <label className='text-sm text-gray-700'>
                Full name
                <input
                  value={formData.name}
                  onChange={(event) => setFormData((current) => ({...current, name: event.target.value}))}
                  maxLength={80}
                  required
                  className='mt-2 w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none transition focus:border-black'
                />
              </label>
              <label className='text-sm text-gray-700'>
                Email address
                <input
                  type='email'
                  value={formData.email}
                  onChange={(event) => setFormData((current) => ({...current, email: event.target.value}))}
                  required
                  className='mt-2 w-full rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none transition focus:border-black'
                />
              </label>
            </div>
            <button
              type='submit'
              disabled={isSavingProfile || (formData.name === profile.name && formData.email === profile.email)}
              className='mt-5 rounded-full bg-black px-6 py-3 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-300'
            >
              {isSavingProfile ? 'Saving...' : 'Save changes'}
            </button>
          </form>
        </article>

        <div className='space-y-6'>
          <article className='rounded-2xl bg-gray-950 p-6 text-white'>
            <p className='text-xs uppercase tracking-[0.2em] text-gray-400'>Your shopping</p>
            <div className='mt-6 grid grid-cols-2 gap-4'>
              <div>
                <p className='text-3xl font-medium'>{ordersLoading ? '—' : orders.length}</p>
                <p className='mt-1 text-sm text-gray-400'>Orders placed</p>
              </div>
              <div>
                <p className='text-3xl font-medium'>{ordersLoading ? '—' : `${currency}${orderTotal.toFixed(2)}`}</p>
                <p className='mt-1 text-sm text-gray-400'>Total spent</p>
              </div>
            </div>
          </article>

          <article className='rounded-2xl border border-gray-200 p-6'>
            <div className='flex items-center justify-between gap-3'>
              <h2 className='text-lg font-medium text-gray-900'>Recent order</h2>
              {latestOrder && (
                <button onClick={() => navigate('/orders')} className='text-xs underline underline-offset-4'>
                  All orders
                </button>
              )}
            </div>
            {ordersLoading ? (
              <p className='mt-5 text-sm text-gray-500' role='status'>Loading orders...</p>
            ) : ordersError ? (
              <p className='mt-5 text-sm text-red-700' role='alert'>{ordersError}</p>
            ) : latestOrder ? (
              <div className='mt-5'>
                <div className='flex items-start justify-between gap-3'>
                  <div>
                    <p className='text-sm font-medium text-gray-900'>
                      Order #{String(latestOrder._id).slice(-8).toUpperCase()}
                    </p>
                    <p className='mt-1 text-xs text-gray-500'>{formatDate(Number(latestOrder.date))}</p>
                  </div>
                  <span className='rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700'>
                    {latestOrder.status || 'Order Placed'}
                  </span>
                </div>
                <p className='mt-4 border-t border-gray-100 pt-4 text-sm font-medium text-gray-900'>
                  {currency}{Number(latestOrder.amount || 0).toFixed(2)}
                </p>
                <button
                  onClick={() => navigate(`/track-order/${latestOrder._id}`)}
                  className='mt-4 rounded-full border border-gray-300 px-4 py-2 text-xs font-medium transition hover:border-black'
                >
                  Track order
                </button>
              </div>
            ) : (
              <div className='mt-4'>
                <p className='text-sm text-gray-500'>Your orders will appear here after checkout.</p>
                <button onClick={() => navigate('/collection')} className='mt-3 text-sm underline underline-offset-4'>
                  Explore the collection
                </button>
              </div>
            )}
          </article>

          <article className='rounded-2xl border border-gray-200 p-6'>
            <div className='mb-5'>
              <h2 className='text-lg font-medium text-gray-900'>Saved delivery address</h2>
              <p className='mt-1 text-sm text-gray-500'>This address will be ready to use at checkout.</p>
            </div>
            {addressError && (
              <p className='mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700' role='alert'>
                {addressError}
              </p>
            )}
            {latestOrder?.address && (
              <button
                type='button'
                onClick={() => setAddressData({...EMPTY_ADDRESS, ...latestOrder.address})}
                className='mb-4 text-xs font-medium text-gray-600 underline underline-offset-4 hover:text-black'
              >
                Use details from your latest order
              </button>
            )}
            <form onSubmit={onAddressSubmit}>
              <div className='grid grid-cols-2 gap-3'>
                {ADDRESS_FIELDS.map(([field, label]) => (
                  <label
                    key={field}
                    className={`text-xs text-gray-600 ${field === 'street' ? 'col-span-2' : ''}`}
                  >
                    {label}
                    <input
                      type={field === 'email' ? 'email' : field === 'phone' ? 'tel' : 'text'}
                      value={addressData[field]}
                      onChange={(event) => setAddressData((current) => ({...current, [field]: event.target.value}))}
                      required
                      maxLength={
                        field === 'firstName' || field === 'lastName' ? 80
                          : field === 'street' ? 200
                            : field === 'email' ? 254
                              : field === 'phone' ? 32
                                : field === 'zipCode' ? 20
                                  : 100
                      }
                      autoComplete={ADDRESS_AUTOCOMPLETE[field]}
                      className='mt-1.5 w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-black'
                    />
                  </label>
                ))}
              </div>
              <button
                type='submit'
                disabled={isSavingAddress}
                className='mt-4 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60'
              >
                {isSavingAddress ? 'Saving...' : 'Save address'}
              </button>
            </form>
          </article>

          {latestOrder && (
            <article className='rounded-2xl border border-gray-200 p-6'>
              <h2 className='text-lg font-medium text-gray-900'>Latest delivery details</h2>
              {addressLines.length ? (
                <address className='mt-4 space-y-1 not-italic text-sm leading-6 text-gray-600'>
                  {addressLines.map((line, index) => <p key={`${line}-${index}`}>{line}</p>)}
                </address>
              ) : (
                <p className='mt-3 text-sm text-gray-500'>No delivery details available.</p>
              )}
            </article>
          )}
        </div>
      </section>
    </main>
  )
}

export default Profile
