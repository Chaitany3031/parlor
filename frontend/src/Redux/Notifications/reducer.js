import {
    FETCH_NOTIFICATIONS_FAILURE,
    FETCH_NOTIFICATIONS_REQUEST,
    FETCH_NOTIFICATIONS_SUCCESS,
    FETCH_SALON_NOTIFICATIONS_FAILURE,
    FETCH_SALON_NOTIFICATIONS_REQUEST,
    FETCH_SALON_NOTIFICATIONS_SUCCESS,
    MARK_NOTIFICATION_AS_READ_FAILURE,
    MARK_NOTIFICATION_AS_READ_REQUEST,
    MARK_NOTIFICATION_AS_READ_SUCCESS
} from "./actionTypes";

const initialState = {
    notifications: [],
    unreadCount: 0,
    loading: false,
    error: null
};

const countUnread = (list) => list.filter((n) => !n.isRead).length;

export const notificationReducer = (state = initialState, action) => {
    switch (action.type) {
        case FETCH_NOTIFICATIONS_REQUEST:
        case FETCH_SALON_NOTIFICATIONS_REQUEST:
        case MARK_NOTIFICATION_AS_READ_REQUEST:
            return { ...state, loading: true, error: null };

        case FETCH_NOTIFICATIONS_SUCCESS:
        case FETCH_SALON_NOTIFICATIONS_SUCCESS: {
            const list = Array.isArray(action.payload) ? action.payload : [];
            return {
                ...state,
                loading: false,
                notifications: list,
                unreadCount: countUnread(list)
            };
        }

        case MARK_NOTIFICATION_AS_READ_SUCCESS: {
            const updated = state.notifications.map((n) =>
                n.id === action.payload?.id ? action.payload : n
            );
            return {
                ...state,
                loading: false,
                notifications: updated,
                unreadCount: countUnread(updated)
            };
        }

        case FETCH_NOTIFICATIONS_FAILURE:
        case FETCH_SALON_NOTIFICATIONS_FAILURE:
        case MARK_NOTIFICATION_AS_READ_FAILURE:
            return { ...state, loading: false, error: action.payload };

        default:
            return state;
    }
};

export default notificationReducer;
