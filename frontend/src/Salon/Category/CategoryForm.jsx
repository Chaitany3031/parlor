import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import TextField from '@mui/material/TextField'
import { useFormik } from 'formik'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate'
import CloseIcon from '@mui/icons-material/Close'
import { uploadToCloudinary } from '../../util/uploadToCloudnary'
import { createCategory } from '../../Redux/Category/action'

const CategoryForm = () => {
  const dispatch = useDispatch()
  const category = useSelector((state) => state.category)
  const [uploadImage, setUploadImage] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const formik = useFormik({
    initialValues: {
      name: '',
      image: ''
    },
    onSubmit: (values, { resetForm }) => {
      if (!values.name?.trim()) return
      dispatch(createCategory({ category: values, jwt: localStorage.getItem('jwt') }))
      resetForm()
    }
  })

  const handleImageChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadImage(true)
    setUploadError('')
    try {
      const image = await uploadToCloudinary(file)
      formik.setFieldValue('image', image)
    } catch (e) {
      setUploadError(e?.message || 'Image upload failed')
    } finally {
      setUploadImage(false)
    }
  }

  return (
    <div className='flex justify-center items-center py-4'>
      <form onSubmit={formik.handleSubmit} className="space-y-4 p-6 w-full lg:w-1/2 border rounded-xl shadow-md bg-white">
        <h2 className="text-xl font-bold text-gray-800 pb-2 border-b">Create Category</h2>
        {(uploadError || category?.error) && (
          <Alert severity="error">{uploadError || category.error}</Alert>
        )}

        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <div className='flex flex-col gap-1'>
              <span className='text-sm font-semibold text-gray-700'>Category Image</span>
              {formik.values.image ? (
                <div className="relative w-28 h-28 border rounded-md overflow-hidden">
                  <img src={formik.values.image} alt="Category" className="w-full h-full object-cover" />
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
                    id="categoryFileInput"
                    style={{ display: "none" }}
                    onChange={handleImageChange}
                  />
                  <label className='cursor-pointer w-28 h-28 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-md hover:border-pink-500 transition-colors' htmlFor="categoryFileInput">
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

          <Grid size={12}>
            <TextField
              fullWidth
              onChange={formik.handleChange}
              value={formik.values.name}
              id='name'
              name='name'
              label='Category Name'
              required
            />
          </Grid>

          <Grid size={12}>
            <Button
              type='submit'
              variant='contained'
              fullWidth
              disabled={category?.loading || uploadImage}
              sx={{ py: ".8rem" }}
            >
              {category?.loading ? <CircularProgress size={24} color="inherit" /> : 'Create Category'}
            </Button>
          </Grid>
        </Grid>
      </form>
    </div>
  )
}

export default CategoryForm
