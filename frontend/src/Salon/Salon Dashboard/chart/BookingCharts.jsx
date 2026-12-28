import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildSalonChartData } from './chartData';

const BookingCharts = () => {
  const bookings = useSelector((state) => state.booking?.salonBookings);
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
          <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4b5563' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4b5563' }} />
            <Tooltip
              labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate || ''}
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                backgroundColor: '#ffffff',
              }}
            />
            <Legend />
            <Bar
              dataKey="bookings"
              name="Total Bookings"
              fill="#091f3c"
              radius={[6, 6, 0, 0]}
            />
            <Bar
              dataKey="cancelled"
              name="Cancelled"
              fill="#f50687"
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default BookingCharts;
