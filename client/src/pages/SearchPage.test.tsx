import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchPage } from './SearchPage';

vi.mock('../api', () => ({
  api: {
    searchDonors: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

import { api } from '../api';

describe('SearchPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the loading and empty states from the real API response shape', async () => {
    let resolveSearch: ((value: { donors: never[] }) => void) | undefined;
    vi.mocked(api.searchDonors).mockImplementation(() => new Promise((resolve) => {
      resolveSearch = resolve;
    }));

    render(<MemoryRouter><SearchPage /></MemoryRouter>);
    expect(screen.getByRole('status')).toHaveTextContent('Finding donors');

    resolveSearch?.({ donors: [] });
    expect(await screen.findByText('No donors found')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('0 donors')).toBeInTheDocument());
  });

  it('shows server errors without hiding the filter UI', async () => {
    vi.mocked(api.searchDonors).mockRejectedValue(new Error('Unable to reach the server.'));
    render(<MemoryRouter><SearchPage /></MemoryRouter>);

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to search donors.');
    expect(screen.getByRole('button', { name: /search donors/i })).toBeInTheDocument();
  });
});
