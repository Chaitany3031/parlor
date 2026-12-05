import { FiberManualRecord } from '@mui/icons-material'
import { Button } from '@mui/material'

const ServiceCard = ({ item, onSelect, onRemove, isSelected }) => {
  return (
    <div className='w-full'>
      <div className="flex items-center justify-between gap-5">
        <div className="space-y-1 w-[60%]">
          <h1 className='text-2xl font-semibold'>{item.name}</h1>
          <p className='text-gray-500 text-sm'>{item.description}</p>
          <div className="flex items-center gap-3">
            <p>₹{item.price}</p>
            <FiberManualRecord sx={{fontSize:"10px",color:"gray"}} />
            <p>{item.duration} mins</p>
          </div>
        </div>
        <div className="space-y-3">
          <img
           className='w-32 h-32 object-cover rounded-md'
           src={item.image || 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=300&q=80'}
           alt={item.name}
           onError={(e) => {
             e.currentTarget.onerror = null;
             e.currentTarget.src = 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=300&q=80';
           }} />
          {isSelected ? (
            <Button onClick={() => onRemove(item.id)} fullWidth variant='contained' color='secondary'>Added (Remove)</Button>
          ) : (
            <Button onClick={() => onSelect(item)} fullWidth variant='outlined'>Add</Button>
          )}
        </div>
      </div>
    </div>
  )
}

export default ServiceCard
