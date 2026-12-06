import { Button } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import SellerAccountForm from './SellerAccountForm'

const BecomePartner = () => {
    const navigate = useNavigate()
  return (
    <div className='grid md:gap-10 grid-cols-3 min-h-screen'>
        <section className="lg:col-span-1 md:col-span-2 col-span-3 p-10 shadow-lg rounded-md">
        <SellerAccountForm/>
        <div className='mt-10 space-y-2'>
            <h1 className='text-center text-sm font-medium'>have account</h1>
            <Button variant='outlined' fullWidth onClick={()=>navigate('/login')}>login</Button>
        </div>
        </section>

    </div>
  )
}

export default BecomePartner