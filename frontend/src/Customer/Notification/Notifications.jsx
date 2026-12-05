import { useEffect } from 'react'
import NotificationCard from './NotificationCard'
import { useDispatch, useSelector } from 'react-redux'
import { fetchNotificationsBySalon, fetchNotificationsByUser } from '../../Redux/Notifications/action'

const Notifications = ({ mode = 'customer' }) => {
  const dispatch = useDispatch()
  const auth = useSelector((state) => state.auth)
  const salon = useSelector((state) => state.salon)
  const notification = useSelector((state) => state.notification)

  useEffect(() => {
    const jwt = localStorage.getItem('jwt')
    if (!jwt) return
    if (mode === 'salon' && salon.salon?.id) {
      dispatch(fetchNotificationsBySalon({
        jwt,
        salonId: salon.salon.id
      }))
    } else if (mode !== 'salon' && auth.user?.id) {
      dispatch(fetchNotificationsByUser({
        jwt,
        userId: auth.user.id
      }))
    }
  }, [mode, auth.user?.id, salon.salon?.id, dispatch])

  const list = notification?.notifications || []

  return (
    <div className='px-5 md:flex flex-col items-center mt-10 min-h-screen'>
      <div>
        <h1 className="text-3xl font-bold py-5">Notifications</h1>
      </div>
      <div className='space-y-4 w-full md:w-[35rem]'>
        {list.length === 0 ? (
          <p className="text-center text-gray-500 py-8">No notifications yet.</p>
        ) : (
          list.map((item, index) => (
            <NotificationCard key={item.id || index} item={item} mode={mode} />
          ))
        )}
      </div>
    </div>
  )
}

export default Notifications