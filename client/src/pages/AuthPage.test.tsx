import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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
    <MemoryRouter>
      <AuthProvider><AuthPage mode={mode} /></AuthProvider>
    </MemoryRouter>,
  );
}

describe('AuthPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows backend registration success and its message', async () => {
    vi.mocked(api.register).mockResolvedValue({ message: 'Registration request received.' });
    renderPage('register');

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Avery Donor' } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'avery@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } });
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '5550100' } });
    fireEvent.change(screen.getByLabelText('Blood group'), { target: { value: 'O+' } });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Springfield' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Registration request received.'));
    expect(api.register).toHaveBeenCalledWith(expect.objectContaining({ bloodGroup: 'O+' }));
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
