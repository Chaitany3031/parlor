import { Route, Routes, Link } from 'react-router-dom'
import Booking from '../Customer/Booking/Booking'
import SalonDetails from '../Customer/Salon/SalonDetails/SalonDetails'
import Navbar from '../Customer/Navbar/Navbar'
import Home from '../Customer/Home/Home'
import Notifications from '../Customer/Notification/Notifications'
import NotFound from '../NotFound/NotFound'
import Auth from '../Auth/Auth'
import PaymentSuccess from '../Customer/Payment/PaymentSuccess'
import { Button } from '@mui/material'

const PaymentCancelled = () => (
  <div className='min-h-[80vh] flex justify-center items-center px-4'>
    <div className='bg-white p-8 max-w-md w-full rounded-2xl shadow-md border text-center space-y-4'>
      <h1 className='text-2xl font-bold text-gray-900'>Payment Cancelled</h1>
      <p className='text-gray-600'>Your payment was cancelled. No charges were made.</p>
      <div className='flex gap-3 justify-center'>
        <Button component={Link} to='/bookings' variant='outlined'>View Bookings</Button>
        <Button component={Link} to='/' variant='contained'>Back to Home</Button>
      </div>
    </div>
  </div>
)

const CustomerRoutes = () => {
  return (
    <div className='pb-20'>
        <Navbar/>
        <Routes>
        {/* <Route path='/salon-dashboard/*' element={<SalonDashboard/>} />  */}
        <Route path='/' element={<Home/>} />
        <Route path='/notifications' element={<Notifications/>} />
        <Route path='/bookings' element={<Booking/>} />
        <Route path='/salon/:id' element={<SalonDetails/>}/>
        <Route path='/login' element={<Auth/>}/>
        <Route path='/register' element={<Auth/>}/>
        <Route path='/payment-success/:id' element={<PaymentSuccess/>}/>
        <Route path='/payment/cancel' element={<PaymentCancelled/>}/>
        <Route path='*' element={<NotFound/>}/>
      </Routes>
        
    </div>
  )
}

export default CustomerRoutes