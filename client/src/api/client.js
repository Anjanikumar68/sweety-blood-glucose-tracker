const API_BASE_URL =
  (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

export const TOKEN_STORAGE_KEY = 'sweety_token';

/**
 * Executes an HTTP request against the Sweety API with automatic JSON and Bearer token handling.
 */
export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const authToken = token ?? localStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = {
    'Content-Type': 'application/json',
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const error = new Error(data?.message || 'Something went wrong. Please try again.');
    error.status = response.status;
    throw error;
  }

  return data;
}

export const authApi = {
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: payload }),
  me: (token) => apiRequest('/auth/me', { token }),
};

export const readingsApi = {
  list: ({ date, page = 1, limit = 10 } = {}) => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (date) {
      params.set('date', date);
    }
    return apiRequest(`/readings?${params.toString()}`);
  },
  create: (payload) => apiRequest('/readings', { method: 'POST', body: payload }),
  update: (id, payload) =>
    apiRequest(`/readings/${id}`, { method: 'PUT', body: payload }),
  remove: (id) => apiRequest(`/readings/${id}`, { method: 'DELETE' }),
};

export const reportsApi = {
  get: (date) =>
    apiRequest(date ? `/reports?date=${encodeURIComponent(date)}` : '/reports'),
};

export const doctorApi = {
  listPatients: () => apiRequest('/doctor/patients'),
  assignPatient: (email) =>
    apiRequest('/doctor/patients', { method: 'POST', body: { email } }),
  getPatientReports: (patientId, date) =>
    apiRequest(
      date
        ? `/doctor/patients/${patientId}/reports?date=${encodeURIComponent(date)}`
        : `/doctor/patients/${patientId}/reports`
    ),
};
