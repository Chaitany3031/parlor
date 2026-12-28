import axios from "axios";
import api, { API_BASE_URL } from "../../config/api";
import {
    GET_ALL_CUSTOMERS_FAILURE,
    GET_ALL_CUSTOMERS_REQUEST,
    GET_ALL_CUSTOMERS_SUCCESS,
    GET_USER_FAILURE,
    GET_USER_REQUEST,
    GET_USER_SUCCESS,
    LOGIN_FAILURE,
    LOGIN_REQUEST,
    LOGIN_SUCCESS,
    LOGOUT,
    REGISTER_FAILURE,
    REGISTER_REQUEST,
    REGISTER_SUCCESS
} from "./actionTypes";

export const registerUser = (userData) => async (dispatch) => {
    dispatch({type:REGISTER_REQUEST})
    try {
        const response = await axios.post(
            `${API_BASE_URL}/auth/signup`,
            userData.userData
        )
        const user = response.data
        if(user?.jwt){
            localStorage.setItem('jwt',user.jwt)
            if (user?.refresh_token) {
                localStorage.setItem('refresh_token', user.refresh_token)
            }
            userData.navigate('/')
        }
        dispatch({type:REGISTER_SUCCESS,payload:user})    
    } catch (error) {
        dispatch({type:REGISTER_FAILURE,payload:error.response?.data?.message || error.message})
    }
    
}


export const loginUser = (userData) => async (dispatch) =>{
    dispatch({type:LOGIN_REQUEST})
    try {
        const response = await axios.post(
            `${API_BASE_URL}/auth/login`,
            userData.data
        )
        const user = response.data
        if(user?.jwt){
            localStorage.setItem("jwt",user.jwt)
            if (user?.refresh_token) {
                localStorage.setItem("refresh_token", user.refresh_token)
            }
            if(user?.role === 'ROLE_ADMIN' || user?.role === 'ADMIN'){
                userData.navigate('/')
            }else if(user?.role === 'ROLE_SALON_OWNER' || user?.role === 'SALON_OWNER'){
                userData.navigate('/salon-dashboard')
            }else{
                userData.navigate('/')
            }
        }
        dispatch({type:LOGIN_SUCCESS,payload:user})
        
    } catch (error) {
        dispatch({type:LOGIN_FAILURE,payload:error.response?.data?.message || error.message})
        
    }
}



// get user from token

export const getAllCustomers = (token) =>{
    return async (dispatch) =>{
        console.log('jwt - ',token);
        dispatch({type:GET_ALL_CUSTOMERS_REQUEST})
        try {
            const response = await axios.get(`${API_BASE_URL}/api/users`,{
                headers:{
                    Authorization: `Bearer ${token}`
                }
            })
            const users = response.data
            dispatch({
                type:GET_ALL_CUSTOMERS_SUCCESS,payload:users
            })
            console.log("All customers ",users);
            
        } catch (error) {
            const errorMessage = error.message
            console.log(error);
            dispatch({type:GET_ALL_CUSTOMERS_FAILURE,payload:errorMessage})
        }
    }
}


//1:04:1

export const getUser = (token) =>{
    return async(dispatch)=>{
        if (!token || token === 'null' || token === 'undefined') {
            return;
        }
        dispatch({
            type:GET_USER_REQUEST
        })
        try {
            const response = await api.get(`/api/users/profile`,{
                headers:{
                    Authorization:`Bearer ${token}`
                }
            })
            const user = response.data
            dispatch({type:GET_USER_SUCCESS,payload:user})
            
        } catch (error) {
            const errorMessage = error.response?.data?.message || error.message
            dispatch({type:GET_USER_FAILURE,payload:errorMessage})
        }
    }
}


export const logout = () => {
    return async (dispatch) =>{
        localStorage.removeItem('jwt')
        localStorage.removeItem('refresh_token')
        dispatch({
            type:LOGOUT
        })
    }
}