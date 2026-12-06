import { Alert, Button, CircularProgress } from '@mui/material'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { paymentSuccessAction } from '../../Redux/Payment/paymentSuccessAction'

const PaymentSuccess = () => {
    const navigate = useNavigate()
    const dispatch = useDispatch()
    const location = useLocation()
    const { id: routeOrderId } = useParams()
    const payment = useSelector((state) => state.payment)
    const [verificationFailed, setVerificationFailed] = useState(false)

    const getQueryParam = (key) => {
        const params = new URLSearchParams(location.search)
        return params.get(key)
    }

    const razorpayPaymentId = getQueryParam('razorpay_payment_id')
    const paymentLinkId = getQueryParam('razorpay_payment_link_id')
    const paymentLinkReferenceId = getQueryParam('razorpay_payment_link_reference_id')
    const paymentLinkStatus = getQueryParam('razorpay_payment_link_status')
    const razorpaySignature = getQueryParam('razorpay_signature')
    const stripeSessionId = getQueryParam('session_id')
    const paymentId = razorpayPaymentId || stripeSessionId
    const missingParams = !paymentId && !paymentLinkId && !routeOrderId

    useEffect(() => {
        if (missingParams) {
            return
        }
        dispatch(
            paymentSuccessAction({
                paymentId,
                paymentLinkId,
                paymentOrderId: routeOrderId,
                paymentLinkReferenceId,
                paymentLinkStatus,
                signature: razorpaySignature,
                jwt: localStorage.getItem('jwt')
            })
        ).catch(() => {
            setVerificationFailed(true)
        })
    }, [missingParams, paymentId, paymentLinkId, paymentLinkReferenceId, paymentLinkStatus, razorpaySignature, routeOrderId, dispatch])

    return (
        <div className='min-h-[90vh] flex justify-center items-center px-4'>
            <div className="bg-white text-slate-800 p-8 w-full max-w-md border rounded-2xl shadow-xl flex flex-col gap-6 items-center justify-center text-center">
                {missingParams || verificationFailed || payment?.error ? (
                    <>
                        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-3xl font-bold">
                            !
                        </div>
                        <h1 className='text-2xl font-bold text-gray-900'>Payment Verification Failed</h1>
                        <Alert severity="error" className="w-full text-left">
                            {payment?.error || 'Could not confirm payment with the server.'}
                        </Alert>
                        <div className="flex gap-3 w-full">
                            <Button variant='outlined' fullWidth onClick={() => navigate('/bookings')}>
                                My Bookings
                            </Button>
                            <Button variant='contained' color='primary' fullWidth onClick={() => navigate('/')}>
                                Go Home
                            </Button>
                        </div>
                    </>
                ) : payment?.paymentSuccess ? (
                    <>
                        <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-3xl font-bold">
                            ✓
                        </div>
                        <h1 className='text-3xl font-bold text-gray-900'>Booking Confirmed!</h1>
                        <p className="text-gray-600">Your payment has been verified and your appointment is scheduled.</p>
                        <div className="flex gap-3 w-full">
                            <Button 
                                variant='outlined' 
                                fullWidth 
                                onClick={() => navigate('/bookings')}
                            >
                                View Bookings
                            </Button>
                            <Button 
                                variant='contained' 
                                color='primary' 
                                fullWidth 
                                onClick={() => navigate('/')}
                            >
                                Go To Home
                            </Button>
                        </div>
                    </>
                ) : (
                    <div className="space-y-4">
                        <CircularProgress color="secondary" />
                        <p className="text-gray-500">Verifying your payment with the salon...</p>
                    </div>
                )}
            </div>
        </div>
    )
}

export default PaymentSuccess
