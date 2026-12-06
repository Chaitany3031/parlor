import { NotificationsActive } from '@mui/icons-material'
import { Card } from '@mui/material'
import { useDispatch } from 'react-redux'
import { markNotificationAsRead } from '../../Redux/Notifications/action'
import { useNavigate } from 'react-router-dom'

const NotificationCard = ({ item, mode = 'customer' }) => {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const handleReadNotification = () => {
    dispatch(markNotificationAsRead({
      jwt: localStorage.getItem('jwt'),
      notificationId: item.id
    }))
    navigate(mode === 'salon' ? '/salon-dashboard/bookings' : '/bookings')
  }
  return (
    <Card
      onClick={handleReadNotification}
      sx={{ bgcolor: item.isRead ? "#f3e8ff" : "#fce7f3", color: "#1f2937" }}
      className={`cursor-pointer p-5 flex items-center gap-5 border`}
    >
      <NotificationsActive color="primary" />
      <div>
        <p className="font-medium">{item.description}</p>
        <p className="text-xs text-gray-500">
          Booking #{item.bookingId || 'N/A'} • Salon #{item.salonId}
        </p>
      </div>
    </Card>
  )
}

export default NotificationCard