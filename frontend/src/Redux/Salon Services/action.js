import api from "../../config/api";
import {
    CREATE_SERVICE_FAILURE,
    CREATE_SERVICE_REQUEST,
    CREATE_SERVICE_SUCCESS,
    FETCH_SERVICES_BY_SALON_FAILURE,
    FETCH_SERVICES_BY_SALON_REQUEST,
    FETCH_SERVICES_BY_SALON_SUCCESS,
    FETCH_SERVICE_BY_ID_FAILURE,
    FETCH_SERVICE_BY_ID_REQUEST,
    FETCH_SERVICE_BY_ID_SUCCESS,
    UPDATE_SERVICE_FAILURE,
    UPDATE_SERVICE_REQUEST,
    UPDATE_SERVICE_SUCCESS
} from "./actionTypes";

const API_BASE_URL = '/api/service-offering';

const getAuthHeaders = (explicitToken) => {
    const token = explicitToken || localStorage.getItem('jwt');
    if (!token || token === 'null' || token === 'undefined') {
        return {};
    }
    return { Authorization: `Bearer ${token}` };
};

export const createServiceAction = ({ service, serviceData, jwt, navigate }) => async (dispatch) => {
    dispatch({ type: CREATE_SERVICE_REQUEST });
    try {
        const payload = serviceData || service;
        const { data } = await api.post(`${API_BASE_URL}/salon-owner`, payload, {
            headers: getAuthHeaders(jwt)
        });
        dispatch({ type: CREATE_SERVICE_SUCCESS, payload: data });
        if (navigate) {
            navigate('/salon-dashboard/services');
        }
    } catch (error) {
        dispatch({
            type: CREATE_SERVICE_FAILURE,
            payload: error.response?.data?.message || error.message
        });
    }
};

export const createService = createServiceAction;

export const updateService = (serviceId, service) => async (dispatch) => {
    dispatch({ type: UPDATE_SERVICE_REQUEST });
    try {
        const { data } = await api.put(`${API_BASE_URL}/${serviceId}`, service, {
            headers: getAuthHeaders()
        });
        dispatch({ type: UPDATE_SERVICE_SUCCESS, payload: data });
    } catch (error) {
        dispatch({
            type: UPDATE_SERVICE_FAILURE,
            payload: error.response?.data?.message || error.message
        });
    }
};

export const fetchServicesBySalonId = ({ salonId, jwt, categoryId }) => async (dispatch) => {
    dispatch({ type: FETCH_SERVICES_BY_SALON_REQUEST });
    try {
        const { data } = await api.get(`${API_BASE_URL}/salon/${salonId}`, {
            headers: getAuthHeaders(jwt),
            params: { categoryId }
        });
        dispatch({ type: FETCH_SERVICES_BY_SALON_SUCCESS, payload: data });
    } catch (error) {
        dispatch({
            type: FETCH_SERVICES_BY_SALON_FAILURE,
            payload: error.response?.data?.message || error.message
        });
    }
};

export const fetchServiceById = (serviceId) => async (dispatch) => {
    dispatch({ type: FETCH_SERVICE_BY_ID_REQUEST });
    try {
        const { data } = await api.get(`${API_BASE_URL}/${serviceId}`);
        console.log("service by id ", data);
        dispatch({ type: FETCH_SERVICE_BY_ID_SUCCESS, payload: data });
    } catch (error) {
        console.log("fetch service error ", error);
        dispatch({
            type: FETCH_SERVICE_BY_ID_FAILURE,
            payload: error.message
        });
    }
};
