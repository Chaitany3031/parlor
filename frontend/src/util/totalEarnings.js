export const getPriceTotal = (bookings) => {
    if (!Array.isArray(bookings)) return 0;
    return bookings.reduce((acc, booking) => (booking?.totalPrice || 0) + acc, 0);
};