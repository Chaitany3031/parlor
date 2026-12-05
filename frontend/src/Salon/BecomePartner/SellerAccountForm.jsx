import { Alert, Button, CircularProgress, Step, StepLabel, Stepper } from '@mui/material'
import { useState } from 'react'
import OwnerDetailsForm from './OwnerDetailsForm'
import { useFormik } from 'formik'
import SalonDetailsForm from './SalonDetailsForm'
import SalonAddressForm from './SalonAddressForm'
import { useDispatch, useSelector } from 'react-redux'
import { createSalon } from '../../Redux/Salon/action'
import { useNavigate } from 'react-router-dom'
import dayjs from 'dayjs'

const getLocalTime = (time) => {
  const parsed = dayjs(time)
  if (!time || !parsed.isValid()) return null
  return parsed.format('HH:mm:ss')
}

const steps = ['Owner details', 'Salon details', 'Salon address']
const SellerAccountForm = () => {
  const [activeStep, setActiveStep] = useState(0)
  const [stepError, setStepError] = useState('')
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const salon = useSelector((state) => state.salon)

  const formik = useFormik({
    initialValues: {
      email: "",
      fullName: "",
      password: "",
      salonAddress: {
        phoneNumber: "",
        pincode: "",
        address: "",
        city: "",
        state: "",
        email: ""
      },
      salonDetails: {
        name: "",
        openTime: null,
        closeTime: null,
        images: []
      }
    },
    onSubmit: (values) => {
      setStepError('')
      const openTime = getLocalTime(values.salonDetails.openTime)
      const closeTime = getLocalTime(values.salonDetails.closeTime)
      if (!openTime || !closeTime) {
        setStepError('Please select valid open and close times.')
        return
      }
      const { address, city, phoneNumber, email: salonEmail } = values.salonAddress
      if (!address?.trim() || !city?.trim() || !phoneNumber?.trim()) {
        setStepError('Please fill out address, city, and phone number.')
        return
      }

      const ownerDetails = {
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        role: 'SALON_OWNER',
        username: values.email
      }

      const validImages = (values.salonDetails.images || []).filter(
        (img) => typeof img === 'string' && !img.startsWith('blob:')
      )

      const salonDetails = {
        ...values.salonDetails,
        images: validImages,
        openTime,
        closeTime,
        ...values.salonAddress,
        email: salonEmail || values.email
      }

      dispatch(createSalon({ salonDetails, ownerDetails, navigate }))
    }
  })

  const handleNext = () => {
    setStepError('')
    if (activeStep === 0) {
      const { fullName, email, password } = formik.values
      if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
        setStepError('Full name, valid email, and password (min 6 chars) are required.')
        return
      }
    } else if (activeStep === 1) {
      const { name, openTime, closeTime } = formik.values.salonDetails
      if (!name?.trim() || !getLocalTime(openTime) || !getLocalTime(closeTime)) {
        setStepError('Salon name, open time, and close time are required.')
        return
      }
    }
    setActiveStep((prev) => prev + 1)
  }

  return (
    <div>
      <Stepper activeStep={activeStep}>
        {steps.map((item) => <Step key={item}>
          <StepLabel>{item}</StepLabel>
        </Step>)}
      </Stepper>
      <div className='mt-10 space-y-6'>
        {(stepError || salon?.error) && (
          <Alert severity="error">{stepError || salon.error}</Alert>
        )}
        <div>
          {activeStep === 0 ? <OwnerDetailsForm formik={formik} /> : activeStep === 1 ? <SalonDetailsForm formik={formik} /> : <SalonAddressForm formik={formik} />}
        </div>
        <div className='flex items-center justify-between'>
          <Button disabled={activeStep < 1 || salon?.loading} onClick={() => { setStepError(''); setActiveStep((prev) => prev - 1); }} variant='contained'>Back</Button>
          <Button
            onClick={activeStep === 2 ? formik.handleSubmit : handleNext}
            variant='contained'
            disabled={salon?.loading}
          >
            {salon?.loading ? <CircularProgress size={22} color="inherit" /> : activeStep === 2 ? "Create Account" : "Continue"}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default SellerAccountForm