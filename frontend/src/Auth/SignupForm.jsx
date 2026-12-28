import { Alert, Button, CircularProgress, Container, TextField, Typography } from '@mui/material'
import { useFormik } from 'formik'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import * as Yup from 'yup'
import { registerUser } from '../Redux/Auth/action'

const SignupForm = () => {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const auth = useSelector((state) => state.auth)

  const formik = useFormik({
    initialValues:{
      fullName:"",
      email:"",
      password:"",
      role:"CUSTOMER"
    },
    validationSchema: Yup.object({
      fullName: Yup.string().trim().required("Full name is required"),
      email: Yup.string().email("Invalid email format").required("Email is required"),
      password: Yup.string().min(6, "At least 6 characters").required("Password is required"),
    }),
    onSubmit:(values)=>{
      const payload = {
        ...values,
        username: values.email
      };
      dispatch(registerUser({userData:payload,navigate}))
    },
  })
  return (
   <Container component={'main'} maxWidth='xs'>
    <div className='pt-5'>
      <Typography className='text-center' variant='h5'>
        Signup
      </Typography>
      <form className='pt-5 space-y-4' onSubmit={formik.handleSubmit}>
        {auth?.error && (
          <Alert severity="error">{auth.error}</Alert>
        )}
        <TextField
        variant='outlined'
        fullWidth
        name='fullName'
        id='fullName'
        label='Full Name'
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        value={formik.values.fullName}
        error={formik.touched.fullName && Boolean(formik.errors.fullName)}
        helperText={formik.touched.fullName && formik.errors.fullName}
        required
        />
        <TextField
        variant='outlined'
        fullWidth
        name='email'
        id='email'
        label='Email Address'
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        value={formik.values.email}
        error={formik.touched.email && Boolean(formik.errors.email)}
        helperText={formik.touched.email && formik.errors.email}
        required
        />
        <TextField
        variant='outlined'
        fullWidth
        name='password'
        id='password'
        label='Password'
        type='password'
        required
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        value={formik.values.password}
        error={formik.touched.password && Boolean(formik.errors.password)}
        helperText={formik.touched.password && formik.errors.password}
        />
        <Button sx={{py:'.7rem'}} fullWidth variant='contained' type='submit' disabled={auth?.isLoading}>
          {auth?.isLoading ? <CircularProgress size={22} color="inherit" /> : 'Signup'}
        </Button>
      </form>
    </div>
   </Container>
  )
}

export default SignupForm
