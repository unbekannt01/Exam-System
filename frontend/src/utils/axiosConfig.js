// src/utils/axiosConfig.js - YE FILE BANAO
import axios from 'axios'

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001'

// Create axios instance
const api = axios.create({
  baseURL: API_URL
})

// Add request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    const sessionId = localStorage.getItem('sessionId')
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    
    if (sessionId) {
      config.headers['x-session-id'] = sessionId
    }
    
    console.log('[Axios] Request:', config.method?.toUpperCase(), config.url)
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.error('[Axios] Unauthorized - clearing auth data')
      localStorage.removeItem('token')
      localStorage.removeItem('sessionId')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api