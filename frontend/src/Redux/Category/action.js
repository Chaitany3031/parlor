import api from "../../config/api";
import {
    CREATE_CATEGORY_FAILURE,
    CREATE_CATEGORY_REQUEST,
    CREATE_CATEGORY_SUCCESS,
    FETCH_CATEGORIES_FAILURE,
    FETCH_CATEGORIES_REQUEST,
    FETCH_CATEGORIES_SUCCESS,
    FETCH_CATEGORY_BY_ID_FAILURE,
    FETCH_CATEGORY_BY_ID_REQUEST,
    FETCH_CATEGORY_BY_ID_SUCCESS
} from "./actionTypes";

const API_BASE_URL = '/api/categories';

export const getCategoriesBySalon = (params) => async (dispatch) => {
    dispatch({ type: FETCH_CATEGORIES_REQUEST });
    try {
        const salonId = typeof params === 'object' && params !== null ? (params.salonId || params.id) : params;
        const jwt = (typeof params === 'object' && params !== null ? params.jwt : null) || localStorage.getItem('jwt');
        const headers = jwt ? { Authorization: `Bearer ${jwt}` } : {};
        const { data } = await api.get(`${API_BASE_URL}/salon/${salonId}`, { headers });
        console.log("categories ", data);
        dispatch({ type: FETCH_CATEGORIES_SUCCESS, payload: data });
    } catch (error) {
        console.log("error ", error);
        dispatch({ type: FETCH_CATEGORIES_FAILURE, payload: error.response?.data?.message || error.message });
    }
};

export const fetchCategoriesBySalon = getCategoriesBySalon;

export const createCategory = (params) => async (dispatch) => {
    dispatch({ type: CREATE_CATEGORY_REQUEST });
    try {
        const token = (typeof params === 'object' && params !== null ? params.jwt : null) || localStorage.getItem('jwt');
        const payload = typeof params === 'object' && params !== null ? (params.category || params.categoryData || params) : params;
        const { data } = await api.post(`${API_BASE_URL}/salon-owner`, payload, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log("create category ", data);
        dispatch({ type: CREATE_CATEGORY_SUCCESS, payload: data });
    } catch (error) {
        console.log("error ", error);
        dispatch({ type: CREATE_CATEGORY_FAILURE, payload: error.response?.data?.message || error.message });
    }
};

export const fetchCategoryById = (id) => async (dispatch) => {
    dispatch({ type: FETCH_CATEGORY_BY_ID_REQUEST });
    try {
        const { data } = await api.get(`${API_BASE_URL}/${id}`);
        dispatch({ type: FETCH_CATEGORY_BY_ID_SUCCESS, payload: data });
    } catch (error) {
        dispatch({ type: FETCH_CATEGORY_BY_ID_FAILURE, payload: error.response?.data?.message || error.message });
    }
};
