import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import EarningChart from './chart/EarningChart'
import { AccountBalance, Cancel, EventAvailable, Replay } from '@mui/icons-material'
import ReportCard from './ReportCard'
import BookingCharts from './chart/BookingCharts'
import { fetchSalonBookings, getSalonReport } from '../../Redux/Booking/action'

const HomePage = () => {
  const dispatch = useDispatch()
  const report = useSelector((state) => state.booking?.report)

  useEffect(() => {
    const jwt = localStorage.getItem('jwt')
    if (jwt) {
      dispatch(getSalonReport(jwt))
      dispatch(fetchSalonBookings(jwt))
    }
  }, [dispatch])

  return (
    <div className='space-y-5'>
        <div className="lg:flex gap-5">
            <div className="space-y-10 rounded-md w-full lg:w-[70%]">
                <div className="border rounded-lg p-5 w-full bg-white">
                    <h1 className='text-lg font-bold pb-5 text-pink-600'>Total Revenue</h1>
                    <EarningChart/>
                </div>
            </div>
            <section className="space-y-5 w-full lg:w-[30%]">
                <ReportCard icon={<AccountBalance/>} value={`₹${report?.totalEarnings || 0}`} title={'Total Earnings'}/>
                <ReportCard icon={<EventAvailable/>} value={report?.totalBookings || 0} title={'Total Bookings'}/>
                <ReportCard icon={<Replay/>} value={`₹${report?.totalRefund || 0}`} title={'Total Refunds'}/>
                <ReportCard icon={<Cancel/>} value={report?.cancelledBookings || 0} title={'Cancelled Bookings'}/>
            </section>
        </div>
        <div className="space-y-10 rounded-md w-full">
            <div className="border rounded-lg p-5 w-full bg-white">
                <h1 className='text-lg font-bold pb-5 text-pink-600'>Total Bookings</h1>
                <BookingCharts/>
            </div>
        </div>
    </div>
  )
}

export default HomePage