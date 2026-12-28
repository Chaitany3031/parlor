import { useState } from 'react'
import { useDispatch } from 'react-redux'
import ImageBanner from './ImageBanner'
import HomeServiceCard from './HomeServiceCard'
import { services } from '../../Data/services'
import SalonList from '../Salon/SalonList'
import { fetchSalons, searchSalons } from '../../Redux/Salon/action'

const Home = () => {
  const dispatch = useDispatch()
  const [searchQuery, setSearchQuery] = useState('')

  const handleSearch = (query) => {
    const trimmed = (query || '').trim()
    setSearchQuery(trimmed)
    if (trimmed) {
      dispatch(searchSalons({ city: trimmed }))
    } else {
      dispatch(fetchSalons())
    }
    const el = document.getElementById('salon-list-section')
    el?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
   <>
   <div className="space-y-20 bg-pink-300">
    <section>
        <ImageBanner onSearch={handleSearch} />
    </section>
    <section className='space-y-10 lg:space-y-0 lg:flex items-center gap-5 px-6 lg:px-20 '>
      <div className='w-full lg:w-1/2'>
        <h1 className='text-2xl font-semibold pb-9'>
          What are you looking for, Bestie ?
        </h1>
        <div className='flex flex-wrap justify-center items-center gap-5'>
          {
            services.map((item)=><HomeServiceCard key={item.id} item={item} />)
          }
        </div>
      </div>
      <div className="w-full lg:w-1/2 border-none grid gap-3 grid-cols-2 grid-rows-12 h-[45vh] md:h-[90vh]">
      <div className="row-span-7">
        <img className='h-full w-full object-cover rounded-md' src="https://images.pexels.com/photos/7755216/pexels-photo-7755216.jpeg" alt="work1" />
      </div>
      <div className="row-span-5">
        <img className='h-full w-full object-cover rounded-md' src="https://images.pexels.com/photos/3993449/pexels-photo-3993449.jpeg?auto=compress&cs=tinysrgb&w=600" alt="work2" />
      </div>
      <div className="row-span-7">
        <img className='h-full w-full object-cover rounded-md' src="https://images.pexels.com/photos/3992874/pexels-photo-3992874.jpeg?auto=compress&cs=tinysrgb&w=600" alt="work3" />
      </div>
      <div className="row-span-5">
        <img className='h-full w-full object-cover rounded-md' src="https://images.pexels.com/photos/3997381/pexels-photo-3997381.jpeg?auto=compress&cs=tinysrgb&w=600" alt="work4" />
      </div>
      </div>
    </section>
    <div id="salon-list-section" className="px-6 lg:px-20">
      <div className="flex items-center justify-between pb-10">
        <h1 className='text-3xl font-bold'>Book ur slot! ASAP</h1>
        {searchQuery && (
          <button
            type="button"
            onClick={() => handleSearch('')}
            className="text-sm font-semibold underline text-pink-900 cursor-pointer"
          >
            Clear search ({searchQuery})
          </button>
        )}
      </div>
      <SalonList searchActive={Boolean(searchQuery)} />
    </div>
   </div>
   </>
  )
}

export default Home
