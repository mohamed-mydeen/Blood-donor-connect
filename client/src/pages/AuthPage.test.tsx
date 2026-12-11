import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth';
import { AuthPage } from './AuthPage';

vi.mock('../api', () => ({
  api: {
    login: vi.fn(),
    register: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

import { api } from '../api';

function renderPage(mode: 'login' | 'register') {
  return render(
    <MemoryRouter initialEntries={[mode === 'register' ? '/register' : '/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/dashboard" element={<p>Dashboard</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('AuthPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows a neutral registration acknowledgment, then prefills and focuses sign-in', async () => {
    vi.mocked(api.register).mockResolvedValue({ message: 'Registration request received.' });
    renderPage('register');

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Avery Donor' } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'avery@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '5550100' } });
    fireEvent.change(screen.getByLabelText('Blood group'), { target: { value: 'O+' } });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Springfield' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    const success = await screen.findByRole('status');
    expect(api.register).toHaveBeenCalled();
    expect(success).toHaveTextContent('Registration request received');
    expect(success).toHaveTextContent('Please sign in to continue.');
    expect(screen.queryByText(/account created/i)).not.toBeInTheDocument();
    expect(api.register).toHaveBeenCalledWith(expect.objectContaining({ bloodGroup: 'O+' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' }, { timeout: 2500 })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue('avery@example.test');
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveFocus();
  });

  it('shows backend login errors', async () => {
    vi.mocked(api.login).mockRejectedValue(new Error('Invalid email or password.'));
    renderPage('login');

    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'avery@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
  });
});
