import { Alert, Box, Button, CircularProgress, InputLabel, Rating, TextField } from '@mui/material'
import { useFormik } from 'formik'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useParams } from 'react-router-dom'
import * as Yup from 'yup'
import { createReview } from '../../Redux/Review/action'

const CreateReviewForm = () => {
    const dispatch = useDispatch()
    const navigate = useNavigate()
    const { id } = useParams()
    const review = useSelector((state) => state.review)
    const auth = useSelector((state) => state.auth)

    const formik = useFormik({
        initialValues: {
            reviewText: "",
            rating: 0,
        },
        validationSchema: Yup.object({
            reviewText: Yup.string().trim().min(3, "Please enter at least 3 characters").required("Review text is required"),
            rating: Yup.number().min(1, "Please select a rating of at least 1 star").max(5).required("Rating is required"),
        }),
        onSubmit: async (values, { resetForm }) => {
            const jwt = localStorage.getItem('jwt')
            if (!jwt || !auth.user?.id) {
                navigate('/login')
                return
            }
            try {
                await dispatch(createReview({
                    salonId: id,
                    jwt,
                    reviewData: values
                }))
                resetForm()
            } catch {
                // error displayed via Redux state
            }
        }
    })
  return (
   <Box component={"form"}
   onSubmit={formik.handleSubmit}
   sx={{mt:3}}
   className='space-y-5 w-full lg:w-1/2 bg-white p-6 rounded-xl shadow-sm border'
   >
    {review?.error && (
        <Alert severity="error">{review.error}</Alert>
    )}
    <TextField
    fullWidth
    id='reviewText'
    name='reviewText'
    label='Write your review'
    variant='outlined'
    multiline
    rows={4}
    value={formik.values.reviewText}
    onChange={formik.handleChange}
    onBlur={formik.handleBlur}
    error={formik.touched.reviewText && Boolean(formik.errors.reviewText)}
    helperText={formik.touched.reviewText && formik.errors.reviewText}
    />
    <div className="space-y-2">
        <InputLabel>Rating</InputLabel>
        <Rating
        id="rating"
        name='rating'
        value={formik.values.rating}
        onChange={(_e, newValue) => formik.setFieldValue("rating", newValue || 0)}
        precision={0.5}
        />
        {formik.touched.rating && formik.errors.rating && (
            <p className="text-xs text-red-600">{formik.errors.rating}</p>
        )}
    </div>
    <Button variant="contained" color="primary" type="submit" disabled={review?.loading}>
        {review?.loading ? <CircularProgress size={22} color="inherit" /> : "Submit Review"}
    </Button>
   </Box>
  )
}

export default CreateReviewForm
