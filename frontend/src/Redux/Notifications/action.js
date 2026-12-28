import api from "../../config/api";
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

const API_BASE_URL = '/api/notifications';

const getValidToken = (explicitToken) => {
    const token = explicitToken || localStorage.getItem('jwt');
    if (!token || token === 'null' || token === 'undefined') return null;
    return token;
};

export const fetchNotificationsByUser = (param) => async (dispatch) => {
    const userId = typeof param === 'object' && param !== null ? (param.userId || param.id) : param;
    if (!userId) return;
    dispatch({ type: FETCH_NOTIFICATIONS_REQUEST });
    try {
        const token = getValidToken(typeof param === 'object' && param !== null ? param.jwt : null);
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const response = await api.get(`${API_BASE_URL}/user/${userId}`, { headers });
        dispatch({ type: FETCH_NOTIFICATIONS_SUCCESS, payload: response.data });
    } catch (error) {
        dispatch({ type: FETCH_NOTIFICATIONS_FAILURE, payload: error.response?.data?.message || error.message });
    }
};

export const fetchUserNotifications = fetchNotificationsByUser;

export const fetchNotificationsBySalon = (param) => async (dispatch) => {
    const salonId = typeof param === 'object' && param !== null ? (param.salonId || param.id) : param;
    if (!salonId) return;
    dispatch({ type: FETCH_SALON_NOTIFICATIONS_REQUEST });
    try {
        const token = getValidToken(typeof param === 'object' && param !== null ? param.jwt : null);
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const response = await api.get(`${API_BASE_URL}/salon-owner/salon/${salonId}`, { headers });
        dispatch({ type: FETCH_SALON_NOTIFICATIONS_SUCCESS, payload: response.data });
    } catch (error) {
        dispatch({ type: FETCH_SALON_NOTIFICATIONS_FAILURE, payload: error.response?.data?.message || error.message });
    }
};

export const markNotificationAsRead = (param) => async (dispatch) => {
    const notificationId = typeof param === 'object' && param !== null ? (param.notificationId || param.id) : param;
    if (!notificationId) return;
    dispatch({ type: MARK_NOTIFICATION_AS_READ_REQUEST });
    try {
        const token = getValidToken(typeof param === 'object' && param !== null ? param.jwt : null);
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const response = await api.put(`${API_BASE_URL}/${notificationId}/read`, null, { headers });
        dispatch({ type: MARK_NOTIFICATION_AS_READ_SUCCESS, payload: response.data });
    } catch (error) {
        dispatch({ type: MARK_NOTIFICATION_AS_READ_FAILURE, payload: error.response?.data?.message || error.message });
    }
};
