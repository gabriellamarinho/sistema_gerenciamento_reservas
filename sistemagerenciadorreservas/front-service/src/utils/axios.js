import axios from 'axios';
import { clearSession } from './auth';

// O front sempre fala com /api/<servico> (mesma origem):
//   produção -> nginx do front -> serviço de balanceamento de carga -> réplicas
//   dev      -> proxy do vue.config.js (mesmo caminho)
const defaultOptions = {
  headers: {
    'Content-Type': 'application/json',
  },
};

const userBaseURL = process.env.VUE_APP_MY_APP_USER_URL || '/api/usuarios';
const roomsBaseURL = process.env.VUE_APP_MY_APP_ROOMS_URL || '/api/quartos';
const reservationBaseURL = process.env.VUE_APP_MY_APP_RESERVATION_URL || '/api/reservas';

export const userApi = axios.create({ baseURL: userBaseURL, ...defaultOptions });
export const roomsApi = axios.create({ baseURL: roomsBaseURL, ...defaultOptions });
export const reservationApi = axios.create({ baseURL: reservationBaseURL, ...defaultOptions });

const apis = [userApi, roomsApi, reservationApi];

const MSGS_TOKEN = ['Token inválido', 'Token não fornecido'];

apis.forEach((api) => {
  api.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem('token');
      if (token) config.headers['Authorization'] = `Bearer ${token}`;
      return config;
    },
    (error) => Promise.reject(error)
  );

  // Token expirado/inválido: encerra a sessão e volta para o login.
  api.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error.response?.status;
      const msg = error.response?.data?.msg;
      if ((status === 401 || status === 403) && MSGS_TOKEN.includes(msg)) {
        clearSession();
        if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
      }
      return Promise.reject(error);
    }
  );
});
