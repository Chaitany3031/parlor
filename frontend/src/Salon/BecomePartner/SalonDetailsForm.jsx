import { CircularProgress, Container, IconButton, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate'
import { uploadToCloudinary } from '../../util/uploadToCloudnary'
import { LocalizationProvider, TimePicker } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import dayjs from 'dayjs'




const SalonDetailsForm = ({ formik }) => {
    const [uploadImage, setUploadImage] = useState(false)
    const [uploadError, setUploadError] = useState('')

    const handleImageChange = async (event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return

        setUploadImage(true)
        setUploadError('')
        const localPreviewUrl = URL.createObjectURL(file)
        try {
            const uploadedUrl = await uploadToCloudinary(file)
            URL.revokeObjectURL(localPreviewUrl)
            const existingImages = formik.values.salonDetails?.images || []
            if (uploadedUrl) {
                formik.setFieldValue('salonDetails.images', [...existingImages, uploadedUrl])
            }
        } catch (err) {
            URL.revokeObjectURL(localPreviewUrl)
            setUploadError(
                `${err.message || 'Cloudinary upload failed'}. Configure unsigned upload preset in Cloudinary or VITE_CLOUDINARY_UPLOAD_PRESET in .env.`
            )
        } finally {
            setUploadImage(false)
        }
    }

    const handleRemoveImage = (index) => () => {
        const updatedImages = [...(formik.values.salonDetails?.images || [])]
        const [removed] = updatedImages.splice(index, 1)
        if (typeof removed === 'string' && removed.startsWith('blob:')) {
            URL.revokeObjectURL(removed)
        }
        formik.setFieldValue('salonDetails.images', updatedImages)
    }

    return (
        <Container component={'main'}>
            <div className='pt-5'>
                <Typography
                    className='text-center' variant='h5'
                >
                    Salon details
                </Typography>
                <form className='pt-5' onSubmit={formik.handleSubmit}>
                    <div className='flex flex-wrap gap-3'>
                        {(formik.values.salonDetails?.images || []).map((image, index) => (
                            <div key={index} className="relative w-28 h-28 border rounded-md overflow-hidden">
                                <img src={image} alt={`Salon ${index + 1}`} className="w-full h-full object-cover" />
                                <IconButton
                                    onClick={handleRemoveImage(index)}
                                    size='small'
                                    sx={{ position: "absolute", top: 2, right: 2, bgcolor: "rgba(0,0,0,0.6)", color: "white", "&:hover": { bgcolor: "rgba(0,0,0,0.8)" } }}
                                >
                                    <CloseIcon fontSize='small' />
                                </IconButton>
                            </div>
                        ))}
                        <div>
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
                        </div>
                    </div>
                    {uploadError && (
                        <p className='text-xs text-amber-400 mt-2'>{uploadError}</p>
                    )}
                    <TextField
                        variant='outlined'
                        fullWidth
                        name='salonDetails.name'
                        id='salon-name'
                        label='Salon Name'
                        onChange={formik.handleChange}
                        value={formik.values.salonDetails?.name || ''}
                        required
                    />
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <TimePicker
                            sx={{ width: "100%", mt: 2 }}
                            slotProps={{ textField: { fullWidth: true } }}
                            value={formik.values.salonDetails?.openTime ? dayjs(formik.values.salonDetails.openTime) : null}
                            onChange={(value) => {
                                if (value && value.isValid()) {
                                    formik.setFieldValue('salonDetails.openTime', dayjs(value))
                                }
                            }}
                            label="Select Open Time Slot"
                        />
                    </LocalizationProvider>
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <TimePicker
                            sx={{ width: "100%", mt: 2 }}
                            slotProps={{ textField: { fullWidth: true } }}
                            value={formik.values.salonDetails?.closeTime ? dayjs(formik.values.salonDetails.closeTime) : null}
                            onChange={(value) => {
                                if (value && value.isValid()) {
                                    formik.setFieldValue('salonDetails.closeTime', dayjs(value))
                                }
                            }}
                            label="Select Close Time"
                        />
                    </LocalizationProvider>
                    {/* <TextField
        variant='outlined'
        fullWidth
        name='fullName'
        id='fullName'
        label='Full Name'
        onChange={formik.handleChange}
        value={formik.values.fullName}
        required
        />
        <TextField
        variant='outlined'
        fullWidth
        name='email'
        id='email'
        label='Email Address'
        onChange={formik.handleChange}
        value={formik.values.email}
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
        value={formik.values.password}
        /> */}
                    {/* <Button sx={{py:'.5rem'}} fullWidth variant='contained' type='submit'>Signup</Button> */}
                </form>
            </div>
        </Container>
    )
}

export default SalonDetailsForm