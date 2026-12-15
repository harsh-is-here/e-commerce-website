import React from 'react'
import { assets } from '../assets/assets'
import Title from '../components/Title'
import NewsletterBox from '../components/NewsletterBox'

const About = () => {
  return (
    <div>
      <div className='text-2xl text-center pt-8 border-t' >
        <Title text1={'ABOUT'} text2={'US'} />
      </div>

      <div className='my-10 flex flex-col md:flex-row gap-16'>
        <img className='w-full md:max-w-112.5' src={assets.about_img} alt="" />
        <div className='flex flex-col justify-center gap-6 md:w-2/4 text-gray-600'>
        <p>Fitra brings a curated clothing collection together in one place, making it easy to browse styles for everyday wear.</p>
        <p>Explore product photos, descriptions, and available sizes to find the pieces that suit your style.</p>
        <b className='text-gray-800'>Our Mission</b>
        <p>Our mission is to make discovering and shopping for clothing straightforward, with useful product details and a smooth online experience.</p>

        </div>

      </div>
      <div className='text-xl py-4'>
        <Title text1={'WHY'} text2={'CHOOSE US'}/>

      </div>

      <div className='flex flex-col md:flex-row text-sm mb-20'>
        <div className='border border-gray-300 px-10 md:px-16 py-8 sm:py-20 flex flex-col gap-5'>
          <b>Quality Assurance:</b>
          <p className='text-gray-600'>Review each item's photos, description, and available sizes to make an informed choice before ordering.</p>

        </div>
        <div className='border border-gray-300 px-10 md:px-16 py-8 sm:py-20 flex flex-col gap-5'>
          <b>Convenience:</b>
          <p className='text-gray-600'>Browse the collection, choose a size, and add your selections to the cart whenever you're ready.</p>

        </div>
        <div className='border border-gray-300 px-10 md:px-16 py-8 sm:py-20 flex flex-col gap-5'>
          <b>Exceptional Customer Service:</b>
          <p className='text-gray-600'>Have a question about an item or order? Visit our Contact page to get in touch with Fitra.</p>

        </div>

      </div>
      <NewsletterBox/>
      
    </div>
  )
}

export default About
