import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import FormControl from '@mui/material/FormControl'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import TextField from '@mui/material/TextField'
import { useFormik } from 'formik'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate'
import CloseIcon from '@mui/icons-material/Close'
import { uploadToCloudinary } from '../../util/uploadToCloudnary'
import { createServiceAction } from '../../Redux/Salon Services/action'
import { getCategoriesBySalon } from '../../Redux/Category/action'
import { fetchSalonByOwner } from '../../Redux/Salon/action'

const CreateServiceForm = () => {
  const category = useSelector((state) => state.category)
  const salon = useSelector((state) => state.salon)
  const service = useSelector((state) => state.service)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [uploadImage, setUploadImage] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const formik = useFormik({
    initialValues: {
      name: '',
      image: '',
      description: '',
      price: '',
      duration: '',
      category: ''
    },
    onSubmit: (values) => {
      const jwt = localStorage.getItem('jwt')
      const serviceData = {
        name: values.name,
        image: values.image,
        description: values.description,
        price: Number(values.price),
        duration: Number(values.duration),
        categoryId: Number(values.category),
        category: Number(values.category),
        salonId: salon.salon?.id ? Number(salon.salon.id) : undefined
      }

      dispatch(createServiceAction({
        serviceData,
        service: serviceData,
        jwt,
        navigate
      }))
    }
  })

  const handleImageChange = async (event) => {
    const file = event.target.files[0]
    if (!file) return
    setUploadImage(true)
    setUploadError('')
    try {
      const image = await uploadToCloudinary(file)
      formik.setFieldValue('image', image)
    } catch (err) {
      setUploadError(err?.message || 'Image upload failed')
    } finally {
      setUploadImage(false)
    }
  }

  useEffect(() => {
    const jwt = localStorage.getItem('jwt')
    if (salon.salon?.id) {
      dispatch(getCategoriesBySalon({
        jwt,
        salonId: salon.salon.id
      }))
    } else if (jwt && !salon.salon && !salon.loading && !salon.error) {
      dispatch(fetchSalonByOwner(jwt))
    }
  }, [salon.salon, salon.loading, salon.error, dispatch])

  const categories = category?.categories || []

  return (
    <div className='flex justify-center items-center py-6'>
      <form onSubmit={formik.handleSubmit} className="space-y-4 p-6 w-full lg:w-2/3 border rounded-xl shadow-md bg-white">
        <h1 className="text-2xl font-bold text-gray-800 pb-2 border-b">Add New Service</h1>
        {(uploadError || service?.error) && (
          <Alert severity="error">{uploadError || service.error}</Alert>
        )}

        <Grid container spacing={2}>
          {/* Image Upload */}
          <Grid size={{ xs: 12 }}>
            <div className='flex flex-col gap-1'>
              <span className='text-sm font-semibold text-gray-700'>Service Image</span>
              {formik.values.image ? (
                <div className="relative w-28 h-28 border rounded-md overflow-hidden">
                  <img src={formik.values.image} alt="Service" className="w-full h-full object-cover" />
                  <IconButton
                    size='small'
                    onClick={() => formik.setFieldValue('image', '')}
                    sx={{ position: "absolute", top: 2, right: 2, bgcolor: "rgba(0,0,0,0.6)", color: "white", "&:hover": { bgcolor: "rgba(0,0,0,0.8)" } }}
                  >
                    <CloseIcon fontSize='small' />
                  </IconButton>
                </div>
              ) : (
                <>
                  <input
                    type="file"
                    accept='image/*'
                    id="serviceImageInput"
                    style={{ display: "none" }}
                    onChange={handleImageChange}
                  />
                  <label htmlFor="serviceImageInput" className='cursor-pointer w-28 h-28 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-md hover:border-pink-500 transition-colors'>
                    {uploadImage ? (
                      <CircularProgress size={24} />
                    ) : (
                      <>
                        <AddPhotoAlternateIcon className='text-gray-400' />
                        <span className='text-xs text-gray-500 mt-1'>Upload</span>
                      </>
                    )}
                  </label>
                </>
              )}
            </div>
          </Grid>

          {/* Name */}
          <Grid size={{ xs: 12 }}>
            <TextField
              fullWidth
              id='name'
              name='name'
              label='Service Name'
              value={formik.values.name}
              onChange={formik.handleChange}
              required
            />
          </Grid>

          {/* Description */}
          <Grid size={{ xs: 12 }}>
            <TextField
              fullWidth
              multiline
              rows={3}
              id='description'
              name='description'
              label='Description'
              value={formik.values.description}
              onChange={formik.handleChange}
              required
            />
          </Grid>

          {/* Category */}
          <Grid size={{ xs: 12 }}>
            <FormControl fullWidth required>
              <InputLabel id="category-select-label">Category</InputLabel>
              <Select
                labelId="category-select-label"
                id="category-select"
                value={formik.values.category}
                label="Category"
                name='category'
                onChange={formik.handleChange}
              >
                {categories.length > 0 ? (
                  categories.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))
                ) : (
                  <MenuItem disabled value="">
                    No categories found (Create a category first)
                  </MenuItem>
                )}
              </Select>
            </FormControl>
          </Grid>

          {/* Duration */}
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              type='number'
              id='duration'
              name='duration'
              label='Duration (Minutes)'
              value={formik.values.duration}
              onChange={formik.handleChange}
              required
              slotProps={{ htmlInput: { min: 1 } }}
            />
          </Grid>

          {/* Price */}
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              type='number'
              id='price'
              name='price'
              label='Price (₹)'
              value={formik.values.price}
              onChange={formik.handleChange}
              required
              slotProps={{ htmlInput: { min: 0 } }}
            />
          </Grid>

          {/* Submit */}
          <Grid size={{ xs: 12 }}>
            <Button
              type='submit'
              variant='contained'
              fullWidth
              disabled={service?.loading || uploadImage}
              sx={{ py: "0.8rem", mt: 1 }}
            >
              {service?.loading ? <CircularProgress size={24} color="inherit" /> : 'Create Service'}
            </Button>
          </Grid>
        </Grid>
      </form>
    </div>
  )
}

export default CreateServiceForm