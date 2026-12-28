import { Close } from '@mui/icons-material'
import { IconButton } from '@mui/material'

const SelectedServiceList = ({onRemove,selectedServices}) => {
  return (
    <div className='my-5 space-y-2 '>
       {selectedServices.map((item, index)=>( <div key={index} className="py-2 px-4 rounded-md bg-slate-100 border border-slate-200 text-slate-900 flex justify-between items-center">
        <h1 className='font-medium'>{item.name}</h1>
        <p className='font-semibold'>₹{item.price}</p>
        <IconButton size="small" onClick={()=>onRemove(item.id)}>
            <Close/>
        </IconButton>
        </div>))}
    </div>
  )
}

export default SelectedServiceList
