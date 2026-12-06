import { useEffect } from 'react'
import SalonCard from './SalonCard'
import { useDispatch, useSelector } from 'react-redux'
import { fetchSalons } from '../../Redux/Salon/action'

const SalonList = ({ searchActive = false }) => {
  const dispatch = useDispatch()
  const salon = useSelector((state) => state.salon)
  useEffect(() => {
    dispatch(fetchSalons())
  }, [dispatch])
  const list = searchActive ? (salon?.searchSalons || []) : (salon?.salons || [])
  return (
    <div className='flex gap-5 flex-wrap'>
      {list.length === 0 ? (
        <p className='text-gray-700 py-6'>No salons found.</p>
      ) : (
        list.map((item, index) => (
          <SalonCard key={item.id || index} item={item} />
        ))
      )}
    </div>
  )
}
export default SalonList
