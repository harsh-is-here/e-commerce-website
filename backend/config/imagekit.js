import ImageKit from '@imagekit/nodejs'

let imageKitClient
let configuredPrivateKey

const getImageKitConfig = () => {
  const {IMAGEKIT_PRIVATE_KEY, IMAGEKIT_PUBLIC_KEY, IMAGEKIT_URL_ENDPOINT} = process.env

  if (!IMAGEKIT_PRIVATE_KEY || !IMAGEKIT_PUBLIC_KEY || !IMAGEKIT_URL_ENDPOINT) {
    throw new Error('ImageKit is not configured correctly')
  }

  let endpoint
  try {
    endpoint = new URL(IMAGEKIT_URL_ENDPOINT)
  } catch {
    throw new Error('ImageKit is not configured correctly')
  }

  if (endpoint.protocol !== 'https:') {
    throw new Error('ImageKit is not configured correctly')
  }

  if (!imageKitClient || configuredPrivateKey !== IMAGEKIT_PRIVATE_KEY) {
    imageKitClient = new ImageKit({privateKey: IMAGEKIT_PRIVATE_KEY})
    configuredPrivateKey = IMAGEKIT_PRIVATE_KEY
  }

  return {
    client: imageKitClient,
    publicKey: IMAGEKIT_PUBLIC_KEY,
    urlEndpoint: endpoint.toString().replace(/\/+$/, '')
  }
}

export default getImageKitConfig
