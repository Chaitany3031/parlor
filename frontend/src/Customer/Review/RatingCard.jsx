import { Box, Grid, LinearProgress, Rating } from '@mui/material'
import { useSelector } from 'react-redux'

const RatingCard = () => {
  const reviews = useSelector((state) => state.review?.reviews) || []
  const totalReviews = reviews.length
  const avgRating = totalReviews > 0
    ? Number((reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / totalReviews).toFixed(1))
    : 0

  const buckets = [
    { label: 'Excellent (5★)', min: 4.5, max: 5.1, color: 'success' },
    { label: 'Very Good (4★)', min: 3.5, max: 4.5, color: 'success' },
    { label: 'Good (3★)', min: 2.5, max: 3.5, color: 'primary' },
    { label: 'Average (2★)', min: 1.5, max: 2.5, color: 'warning' },
    { label: 'Poor (1★)', min: 0, max: 1.5, color: 'error' },
  ]

  return (
    <div className='border p-5 rounded-md bg-white shadow-sm'>
      <div className="flex items-center space-x-3 pb-6">
        <Rating readOnly value={avgRating} name='half-rating' precision={0.5} />
        <p className="font-semibold text-gray-800">{avgRating || 'No ratings'}</p>
        <p className="opacity-60 text-sm">({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})</p>
      </div>
      <Box className="space-y-2">
        {buckets.map((bucket) => {
          const count = reviews.filter((r) => {
            const val = Number(r.rating) || 0
            return val >= bucket.min && val < bucket.max
          }).length
          const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0
          return (
            <Grid key={bucket.label} container sx={{ justifyContent: "space-between", alignItems: "center" }}>
              <Grid size={4}>
                <p className='text-sm text-gray-700'>{bucket.label}</p>
              </Grid>
              <Grid size={6}>
                <LinearProgress sx={{ bgcolor: "#fce7f3", height: 7, borderRadius: 4 }} variant='determinate' value={pct} color={bucket.color} />
              </Grid>
              <Grid size={2}>
                <p className='opacity-60 text-sm text-right'>{count}</p>
              </Grid>
            </Grid>
          )
        })}
      </Box>
    </div>
  )
}

export default RatingCard
