import { useEffect, useState } from 'react'
import Categorycard from './Categorycard'
import ServiceCard from './ServiceCard'
import { Alert, Button, Chip, CircularProgress, Divider, FormControl, InputLabel, MenuItem, Modal, Select } from '@mui/material'
import { RemoveShoppingCart, ShoppingCart } from '@mui/icons-material'
import SelectedServiceList from './SelectedServiceList'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useParams } from 'react-router-dom'
import { fetchServicesBySalonId } from '../../../Redux/ServiceOffering/action'
import { DateTimePicker, LocalizationProvider } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import { createBooking, fetchBookedSlots } from '../../../Redux/Booking/action'

const SalonServiceDetails = () => {
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [open, setOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('RAZORPAY')
  const [formError, setFormError] = useState('')
  const [bookingdata, setbookingdata] = useState({
    services: [],
    time: null
  })
  const { id } = useParams()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const service = useSelector((state) => state.service)
  const category = useSelector((state) => state.category)
  const booking = useSelector((state) => state.booking)
  const auth = useSelector((state) => state.auth)

  const handleCategoryClick = (cat) => () => {
    setSelectedCategory(cat ? cat.id : null)
  }

  const handleSelectService = (item) => {
    setbookingdata((prevState) => {
      if (prevState.services.some((s) => s.id === item.id)) {
        return prevState
      }
      return { ...prevState, services: [...prevState.services, item] }
    })
  }

  const handleRemoveService = (serviceId) => {
    setbookingdata((prevState) => ({
      ...prevState,
      services: prevState.services.filter((s) => s.id !== serviceId)
    }))
  }

  const handleModalClose = () => {
    setFormError('')
    setOpen(false)
  }

  const handleOpenModal = () => {
    setFormError('')
    setOpen(true)
  }

  useEffect(() => {
    if (id) {
      dispatch(fetchServicesBySalonId({
        salonId: id,
        jwt: localStorage.getItem('jwt'),
        categoryId: selectedCategory,
      }))
    }
  }, [id, selectedCategory, dispatch])

  const handleBooking = () => {
    setFormError('')
    const jwt = localStorage.getItem('jwt')
    if (!jwt || !auth.user?.id) {
      navigate('/login')
      return
    }
    if (!bookingdata.services.length) {
      setFormError('Please select at least one service.')
      return
    }
    if (!bookingdata.time) {
      setFormError('Please select a valid future date and time slot.')
      return
    }
    const serviceIds = bookingdata.services.map((s) => s.id)
    dispatch(createBooking({
      jwt,
      salonId: id,
      paymentMethod,
      bookingData: { serviceIds, startTime: bookingdata.time }
    }))
  }

  const totalPrice = bookingdata.services.reduce((sum, s) => sum + (Number(s.price) || 0), 0)
  const bookedSlots = Array.isArray(booking?.slots) ? booking.slots : []

  return (
    <div className='lg:flex gap-5 min-h-[70vh] mt-10'>
      <section className='space-y-3 border-r lg:w-[25%] pr-5'>
        <div
          onClick={handleCategoryClick(null)}
          className={`p-3 cursor-pointer rounded-md font-medium ${selectedCategory === null ? 'bg-pink-500 text-white' : 'bg-white text-gray-800 border'}`}
        >
          All Services
        </div>
        {(category?.categories || []).map((item, index) => <Categorycard
          key={item.id || index}
          selectedCategory={selectedCategory}
          item={item}
          handleCategoryClick={handleCategoryClick(item)}
        />)}
      </section>
      <section className="space-y-4 lg:w-[50%] px-5 lg:px-10">
        {(service?.services || []).length === 0 ? (
          <p className="text-gray-500 py-10 text-center">No services available in this category.</p>
        ) : (
          (service?.services || []).map((item, index) => <div key={item.id || index} className='space-y-4'>
            <ServiceCard
              onSelect={handleSelectService}
              onRemove={handleRemoveService}
              isSelected={bookingdata.services.some((s) => s.id === item.id)}
              item={item}
            />
            <Divider />
          </div>)
        )}
      </section>
      <section className="lg:w-[25%]">
        <div className="border rounded-md p-5 bg-white shadow-sm sticky top-5">
          {bookingdata.services.length > 0 ? <div className='space-y-3'>
            <div className="flex items-center gap-2">
              <ShoppingCart sx={{ fontSize: "30px", color: "pink" }} />
              <h1 className='font-semibold text-sm'>Selected Services ({bookingdata.services.length})</h1>
            </div>
            <SelectedServiceList selectedServices={bookingdata.services} onRemove={handleRemoveService} />
            <div className="flex justify-between font-bold text-gray-800 pt-2 border-t">
              <span>Total</span>
              <span>₹{totalPrice}</span>
            </div>
            <Button sx={{ py: ".7rem" }} onClick={handleOpenModal}
              fullWidth variant='contained'>Book Now</Button>
          </div>
            :
            <div className="flex flex-col gap-3 items-center justify-center py-6">
              <RemoveShoppingCart sx={{ fontSize: "30px", color: "pink" }} />
              <h1>No Services Selected</h1>
            </div>
          }
        </div>
      </section>
      <Modal open={open} onClose={handleModalClose} aria-labelledby='modal-modal-title' aria-describedby='modal-modal-description' >
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-[680px] bg-white text-slate-900 rounded-xl shadow-2xl lg:flex gap-5 p-6">
          <div className="lg:w-[45%] lg:border-r lg:pr-5 mb-4 lg:mb-0 space-y-3">
            <h1 className='text-lg font-semibold'>Booked Time Slots</h1>
            {bookedSlots.length === 0 ? (
              <p className="text-sm text-green-700">No booked slots yet for the selected date — all salon hours are open!</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {bookedSlots.map((slot, idx) => (
                  <Chip
                    key={idx}
                    size="small"
                    color="warning"
                    label={`${slot.startTime?.split('T')[1]?.slice(0, 5) || ''} - ${slot.endTime?.split('T')[1]?.slice(0, 5) || ''}`}
                  />
                ))}
              </div>
            )}
          </div>
          <div className='space-y-4 lg:w-[55%]'>
            <SelectedServiceList onRemove={handleRemoveService} selectedServices={bookingdata.services} />
            {(formError || booking?.error) && (
              <Alert severity="error">{formError || booking.error}</Alert>
            )}
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DateTimePicker
                disablePast
                sx={{ width: "100%" }}
                slotProps={{ textField: { fullWidth: true } }}
                onChange={(value) => {
                  if (value && value.isValid()) {
                    const localDate = value.format('YYYY-MM-DDTHH:mm:ss')
                    const dateOnly = value.format('YYYY-MM-DD')
                    setbookingdata((prevState) => ({
                      ...prevState,
                      time: localDate
                    }))
                    dispatch(fetchBookedSlots({ salonId: id, date: dateOnly, jwt: localStorage.getItem('jwt') }))
                  } else {
                    setbookingdata((prevState) => ({ ...prevState, time: null }))
                  }
                }}
                label="Select Date & Time Slot"
              />
            </LocalizationProvider>
            <FormControl fullWidth size="small">
              <InputLabel id="payment-method-label">Payment Method</InputLabel>
              <Select
                labelId="payment-method-label"
                value={paymentMethod}
                label="Payment Method"
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <MenuItem value="RAZORPAY">Razorpay (UPI / Cards / NetBanking)</MenuItem>
                <MenuItem value="STRIPE">Stripe (International Cards)</MenuItem>
              </Select>
            </FormControl>
            <div>
              <Button fullWidth variant='contained' onClick={handleBooking} disabled={booking?.loading}>
                {booking?.loading ? <CircularProgress size={22} color="inherit" /> : `Pay ₹${totalPrice} & Book`}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default SalonServiceDetails
