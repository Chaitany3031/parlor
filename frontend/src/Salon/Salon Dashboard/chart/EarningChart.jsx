import { useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchSalonBookings } from '../../../Redux/Booking/action';
import { buildSalonChartData } from './chartData';

const EarningChart = () => {
  const dispatch = useDispatch();
  const { salonBookings: bookings, loading } = useSelector((state) => state.booking);
  const fetchedRef = useRef(false);

  useEffect(() => {
    const jwt = localStorage.getItem('jwt');
    if (jwt && !fetchedRef.current && (!bookings || bookings.length === 0) && !loading) {
      fetchedRef.current = true;
      dispatch(fetchSalonBookings(jwt));
    }
  }, [dispatch, bookings, loading]);

  const { data, isSample } = useMemo(() => buildSalonChartData(bookings), [bookings]);

  return (
    <div className="w-full space-y-2">
      {isSample && (
        <p className="text-xs text-gray-500">
          Showing sample preview until salon bookings are recorded.
        </p>
      )}
      <div className="w-full h-[320px] min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="earningGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f50687" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#f50687" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4b5563' }} />
            <YAxis
              tick={{ fontSize: 12, fill: '#4b5563' }}
              tickFormatter={(value) => `₹${value}`}
            />
            <Tooltip
              formatter={(value) => [`₹${value}`, 'Earnings']}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate || ''}
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                backgroundColor: '#ffffff',
              }}
            />
            <Area
              type="monotone"
              dataKey="earnings"
              stroke="#f50687"
              strokeWidth={2.5}
              fill="url(#earningGradient)"
              activeDot={{ r: 6 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default EarningChart;
