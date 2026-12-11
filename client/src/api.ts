import type { AuthResult, Donor, ProfileUpdate, RegisterInput } from './types';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');

interface ApiErrorBody {
  message?: string;
  errors?: string[];
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { ...options, headers });
  } catch {
    throw new ApiError('Unable to reach the server. Check your connection and try again.', 0);
  }

  const body = await response.json().catch(() => ({})) as ApiErrorBody;
  if (!response.ok) {
    throw new ApiError(body.message || body.errors?.join(' ') || 'The request could not be completed.', response.status);
  }
  return body as T;
}

export const api = {
  register(input: RegisterInput) {
    return request<{ message: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  login(email: string, password: string) {
    return request<AuthResult>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  searchDonors(filters: { bloodGroup?: string; city?: string }, token?: string) {
    const query = new URLSearchParams();
    if (filters.bloodGroup) query.set('bloodGroup', filters.bloodGroup);
    if (filters.city) query.set('city', filters.city);
    const suffix = query.size ? `?${query.toString()}` : '';
    return request<{ donors: Donor[] }>(`/api/donors${suffix}`, {}, token);
  },
  getDonor(id: string, token: string) {
    return request<{ donor: Donor }>(`/api/donors/${encodeURIComponent(id)}`, {}, token);
  },
  updateDonor(id: string, update: ProfileUpdate, token: string) {
    return request<{ donor: Donor }>(`/api/donors/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(update),
    }, token);
  },
  updateAvailability(id: string, isAvailable: boolean, token: string) {
    return request<{ donor: Donor }>(`/api/donors/${encodeURIComponent(id)}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable }),
    }, token);
  },
};
