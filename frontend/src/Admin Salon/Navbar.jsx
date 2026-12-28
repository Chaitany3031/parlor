import { Menu as MenuIcon, NotificationsActive } from '@mui/icons-material'
import { Badge, Drawer, IconButton } from '@mui/material'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'

const Navbar = ({ DrawerList: DrawerComponent }) => {
    const [open, setOpen] = useState(false)
    const navigate = useNavigate()
    const notification = useSelector((state) => state.notification)
    const toggleDrawer = (newOpen) => () => {
        setOpen(newOpen)
    }

  return (
    <div className='h-[10vh] flex items-center justify-between px-5 border-b bg-white'>
        <div className="flex items-center gap-3 ">
            <IconButton onClick={toggleDrawer(true)}>
                <MenuIcon color='primary'/>
            </IconButton>
            <h1 onClick={() => navigate('/salon-dashboard')} className="cursor-pointer font-bold text-xl">
                Angels Parlor
            </h1>
        </div>
        <IconButton onClick={() => navigate('/salon-dashboard/notifications')} aria-label="Salon Notifications">
            <Badge badgeContent={notification?.unreadCount || 0} color='secondary'>
                <NotificationsActive color='primary' />
            </Badge>
        </IconButton>
        <Drawer open={open} onClose={toggleDrawer(false)}>
            {DrawerComponent && <DrawerComponent toggleDrawer={toggleDrawer} />}
        </Drawer>
    </div>
  )
}

export default Navbar