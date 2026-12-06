import { Container, Grid, TextField, Typography } from '@mui/material'

const SalonAddressForm = ({ formik }) => {
  return (
    <Container component={'main'}>
      <div className='pt-5'>
        <Typography
          className='text-center pb-4'
          variant='h5'
        >
          Salon Address
        </Typography>
        <form onSubmit={formik.handleSubmit} className="space-y-4 p-6 w-full ">
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                id='salonAddress.address'
                name='salonAddress.address'
                label='Address'
                value={formik.values.salonAddress?.address || ''}
                onChange={formik.handleChange}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                id='salonAddress.city'
                name='salonAddress.city'
                label='City'
                value={formik.values.salonAddress?.city || ''}
                onChange={formik.handleChange}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                id='salonAddress.state'
                name='salonAddress.state'
                label='State'
                value={formik.values.salonAddress?.state || ''}
                onChange={formik.handleChange}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                id='salonAddress.pincode'
                name='salonAddress.pincode'
                label='Pincode'
                value={formik.values.salonAddress?.pincode || ''}
                onChange={formik.handleChange}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                id='salonAddress.phoneNumber'
                name='salonAddress.phoneNumber'
                label='Phone Number'
                value={formik.values.salonAddress?.phoneNumber || ''}
                onChange={formik.handleChange}
                required
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                type='email'
                id='salonAddress.email'
                name='salonAddress.email'
                label='Salon Email'
                value={formik.values.salonAddress?.email || ''}
                onChange={formik.handleChange}
                required
              />
            </Grid>
          </Grid>
        </form>
      </div>
    </Container>
  )
}

export default SalonAddressForm