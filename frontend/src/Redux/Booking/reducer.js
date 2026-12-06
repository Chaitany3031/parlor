import {
    CREATE_BOOKING_FAILURE,
    CREATE_BOOKING_REQUEST,
    CREATE_BOOKING_SUCCESS,
    FETCH_BOOKED_SLOTS_FAILURE,
    FETCH_BOOKED_SLOTS_REQUEST,
    FETCH_BOOKED_SLOTS_SUCCESS,
    FETCH_BOOKING_BY_ID_FAILURE,
    FETCH_BOOKING_BY_ID_REQUEST,
    FETCH_BOOKING_BY_ID_SUCCESS,
    FETCH_CUSTOMER_BOOKINGS_FAILURE,
    FETCH_CUSTOMER_BOOKINGS_REQUEST,
    FETCH_CUSTOMER_BOOKINGS_SUCCESS,
    FETCH_SALON_BOOKINGS_FAILURE,
    FETCH_SALON_BOOKINGS_REQUEST,
    FETCH_SALON_BOOKINGS_SUCCESS,
    GET_SALON_REPORT_FAILURE,
    GET_SALON_REPORT_REQUEST,
    GET_SALON_REPORT_SUCCESS,
    UPDATE_BOOKING_STATUS_FAILURE,
    UPDATE_BOOKING_STATUS_REQUEST,
    UPDATE_BOOKING_STATUS_SUCCESS
} from "./actionTypes";

const initialState = {
    bookings: [],
    customerBookings: [],
    salonBookings: [],
    booking: null,
    slots: [],
    report: null,
    loading: false,
    error: null
};

export const bookingReducer = (state = initialState, action) => {
    switch (action.type) {
        case CREATE_BOOKING_REQUEST:
        case FETCH_CUSTOMER_BOOKINGS_REQUEST:
        case FETCH_SALON_BOOKINGS_REQUEST:
        case FETCH_BOOKING_BY_ID_REQUEST:
        case UPDATE_BOOKING_STATUS_REQUEST:
        case GET_SALON_REPORT_REQUEST:
        case FETCH_BOOKED_SLOTS_REQUEST:
            return {
                ...state,
                loading: true,
                error: null
            };

        case CREATE_BOOKING_SUCCESS:
            return {
                ...state,
                loading: false,
                booking: action.payload
            };

        case FETCH_CUSTOMER_BOOKINGS_SUCCESS: {
            const list = Array.isArray(action.payload) ? action.payload : [];
            return {
                ...state,
                loading: false,
                customerBookings: list,
                bookings: list
            };
        }

        case FETCH_SALON_BOOKINGS_SUCCESS: {
            const list = Array.isArray(action.payload) ? action.payload : [];
            return {
                ...state,
                loading: false,
                salonBookings: list,
                bookings: list
            };
        }

        case FETCH_BOOKING_BY_ID_SUCCESS:
            return {
                ...state,
                loading: false,
                booking: action.payload
            };

        case UPDATE_BOOKING_STATUS_SUCCESS:
            return {
                ...state,
                loading: false,
                booking: action.payload,
                bookings: state.bookings.map((item) =>
                    item.id === action.payload.id ? action.payload : item
                ),
                customerBookings: state.customerBookings.map((item) =>
                    item.id === action.payload.id ? action.payload : item
                ),
                salonBookings: state.salonBookings.map((item) =>
                    item.id === action.payload.id ? action.payload : item
                )
            };

        case GET_SALON_REPORT_SUCCESS:
            return {
                ...state,
                loading: false,
                report: action.payload
            };

        case FETCH_BOOKED_SLOTS_SUCCESS:
            return {
                ...state,
                loading: false,
                slots: action.payload
            };

        case CREATE_BOOKING_FAILURE:
        case FETCH_CUSTOMER_BOOKINGS_FAILURE:
        case FETCH_SALON_BOOKINGS_FAILURE:
        case FETCH_BOOKING_BY_ID_FAILURE:
        case UPDATE_BOOKING_STATUS_FAILURE:
        case GET_SALON_REPORT_FAILURE:
        case FETCH_BOOKED_SLOTS_FAILURE:
            return {
                ...state,
                loading: false,
                error: action.payload
            };

        default:
            return state;
    }
};

export default bookingReducer;
