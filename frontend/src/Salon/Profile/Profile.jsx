import ProfileCard from './ProfileCard'
import { Divider } from '@mui/material'
import { useSelector } from 'react-redux'

const Profile = () => {
    const salon = useSelector((state) => state.salon)
    const auth = useSelector((state) => state.auth)
    
  return (
    <div className='lg:px-20 lg:bottom-20 space-y-20'>
        <div className="w-full lg:w-[70%]">
            <h1 className="text-5xl font-bold pb-5">{salon.salon?.name || 'Salon Profile'}</h1>
            <section className='grid grid-cols-2 gap-3'>
            {salon.salon?.images?.[0] && (
              <div className='col-span-2'>
                  <img className='w-full rounded-md h-[15rem] object-cover ' src={salon.salon.images[0]} alt={salon.salon?.name || "Salon"} />
              </div>
            )}
            {salon.salon?.images?.[1] && (
              <div className='col-span-1'>
                  <img className='w-full rounded-md h-[15rem] object-cover ' src={salon.salon.images[1]} alt={salon.salon?.name || "Salon"} />
              </div>
            )}
            {salon.salon?.images?.[2] && (
              <div className='col-span-1'>
                  <img className='w-full rounded-md h-[15rem] object-cover ' src={salon.salon.images[2]} alt={salon.salon?.name || "Salon"} />
              </div>
            )}
        </section>
        </div>
        <div className="mt-10 lg:w-[70%]">
            <div className="flex items-center pb-3 justify-between">
                <h1 className="text-2xl font-bold text-gray-500">
                    Owner Details
                </h1>
            </div>
            <div>
                <ProfileCard keys={"owner name"} value={auth.user?.fullName || 'N/A'}/>
                <Divider/>
                <ProfileCard keys={"email"} value={auth.user?.email || 'N/A'}/>
                <Divider/>
                <ProfileCard keys={"role"} value={auth.user?.role || 'SALON_OWNER'}/>
            </div>
        </div>
        <div className="mt-10 lg:w-[70%]">
            <div className="flex items-center pb-3 justify-between">
                <h1 className="text-2xl font-bold text-gray-500">
                    Salon Details
                </h1>
            </div>
            <div>
                <ProfileCard keys={"salon name"} value={salon.salon?.name}/>
                <Divider/>
                <ProfileCard keys={"salon address"} value={salon.salon?.address}/>
                <Divider/>
                <ProfileCard keys={"open time"} value={salon.salon?.openTime || 'N/A'}/>
                <Divider/>
                <ProfileCard keys={"close time"} value={salon.salon?.closeTime || 'N/A'}/>
            </div>
        </div>
    </div>
  )
}

export default Profile