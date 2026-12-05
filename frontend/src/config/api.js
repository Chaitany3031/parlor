import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_GATEWAY_URL || '';

const api = axios.create({
    baseURL: API_BASE_URL
});

api.defaults.headers.post["Content-Type"] = "application/json";

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("jwt");
        const isAuthEndpoint = config.url?.startsWith("/auth/");
        if (!isAuthEndpoint && token && token !== "null" && token !== "undefined" && !config.headers.Authorization) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && !error.config?.url?.startsWith("/auth/")) {
            localStorage.removeItem("jwt");
            localStorage.removeItem("refresh_token");
        }
        return Promise.reject(error);
    }
);

export default api;
