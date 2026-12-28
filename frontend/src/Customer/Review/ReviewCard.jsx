import { Avatar, Box, Grid, IconButton, Rating } from '@mui/material'
import { Delete } from '@mui/icons-material'
import { useDispatch, useSelector } from 'react-redux'
import { deleteReview } from '../../Redux/Review/action'

const ReviewCard = ({ item }) => {
    const dispatch = useDispatch()
    const auth = useSelector((state) => state.auth)
    const reviewer = item?.userDTO || item?.user
    const reviewerName = reviewer?.fullName || reviewer?.username || 'Customer'
    const reviewerId = reviewer?.id || item?.userId
    const handleDeleteReview = () => {
        dispatch(deleteReview({ reviewId: item.id, jwt: localStorage.getItem('jwt') }))
    }
    return (
        <div className='flex justify-between items-start'>
            <div className="w-[85%]">
                <Grid container spacing={2}>
                    <Grid size={{ xs: 3, lg: 1.5 }}>
                        <Box>
                            <Avatar
                                sx={{ width: 56, height: 56, bgcolor: "#ec4899" }}
                                className='text-white'>
                                {reviewerName[0]?.toUpperCase() || 'U'}
                            </Avatar>
                        </Box>
                    </Grid>
                    <Grid size={9}>
                        <div className="space-y-1">
                            <div className="flex items-center gap-3 flex-wrap">
                                <p className='font-semibold text-lg'>{reviewerName}</p>
                                <Rating value={Number(item?.rating) || 0} readOnly size="small" precision={0.5} />
                            </div>
                            <p className='opacity-70 text-xs'>{item?.createdAt ? item.createdAt.split('T')[0] : ''}</p>
                        </div>
                        <p className='mt-2 text-gray-800'>{item?.reviewText}</p>
                    </Grid>
                </Grid>
            </div>
            {reviewerId && auth.user?.id && Number(reviewerId) === Number(auth.user.id) && (
                <IconButton onClick={handleDeleteReview} aria-label="Delete review">
                    <Delete sx={{ color: "red" }} />
                </IconButton>
            )}
        </div>
    )
}

export default ReviewCard
