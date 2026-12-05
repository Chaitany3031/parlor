import { useEffect } from 'react'
import SalonDrawerList from './components/SalonDrawerList'
import Navbar from '../Admin Salon/Navbar'
import SalonRoutes from '../Routes/SalonRoutes'
import { fetchSalonByOwner } from '../Redux/Salon/action'
import { getUser } from '../Redux/Auth/action'
import { useDispatch, useSelector } from 'react-redux'
import { fetchNotificationsBySalon } from '../Redux/Notifications/action'
import { Navigate } from 'react-router-dom'
import { CircularProgress } from '@mui/material'

const SalonDashboard = () => {
  const dispatch = useDispatch()
  const salon = useSelector((state) => state.salon)
  const auth = useSelector((state) => state.auth)
  const jwt = localStorage.getItem('jwt')

  useEffect(() => {
    if (jwt && jwt !== 'null' && jwt !== 'undefined') {
      dispatch(fetchSalonByOwner(jwt))
      dispatch(getUser(jwt))
    }
  }, [dispatch, jwt])

  useEffect(() => {
    if (salon.salon?.id && jwt) {
      dispatch(fetchNotificationsBySalon({
        jwt,
        salonId: salon.salon.id
      }))
    }
  }, [salon.salon, dispatch, jwt])

  if (!jwt || jwt === 'null' || jwt === 'undefined') {
    return <Navigate to="/login" replace />
  }

  if (auth.isLoading && !auth.user) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        <CircularProgress />
      </div>
    )
  }

  if (auth.user && auth.user.role !== 'SALON_OWNER' && auth.user.role !== 'ROLE_SALON_OWNER' && auth.user.role !== 'ADMIN' && auth.user.role !== 'ROLE_ADMIN') {
    return <Navigate to="/" replace />
  }

  return (
    <div className='min-h-screen'>
      <Navbar DrawerList={SalonDrawerList} />
      <section className="lg:flex lg:h-[90vh]">
        <div className="hidden lg:block h-full">
          <SalonDrawerList />
        </div>
        <div className='p-6 lg:p-10 w-full lg:w-[80%] overflow-y-auto'>
          <SalonRoutes />
        </div>
      </section>
    </div>
  )
}

export default SalonDashboard
