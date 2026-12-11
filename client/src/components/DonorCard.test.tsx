import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DonorCard } from './DonorCard';
import type { Donor } from '../types';

const donor: Donor = {
  _id: 'donor-1',
  name: 'Avery Donor',
  bloodGroup: 'O+',
  city: 'Springfield',
  isAvailable: true,
};

describe('DonorCard', () => {
  it('shows donor summary without inventing private contact details', () => {
    render(<DonorCard donor={donor} />);
    expect(screen.getByText('Avery Donor')).toBeInTheDocument();
    expect(screen.getByText('O+')).toBeInTheDocument();
    expect(screen.getByText('Springfield')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(screen.getByText('Contact details are private')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('displays contact only when the API supplies those fields', () => {
    render(<DonorCard donor={{ ...donor, email: 'avery@example.test', phone: '5550100' }} />);
    expect(screen.getByRole('link', { name: 'avery@example.test' })).toHaveAttribute('href', 'mailto:avery@example.test');
    expect(screen.getByRole('link', { name: '5550100' })).toHaveAttribute('href', 'tel:5550100');
  });
});
