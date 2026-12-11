import type { Donor } from '../types';

export function DonorCard({ donor }: { donor: Donor }) {
  return (
    <article className="donor-card">
      <div className="donor-card-top">
        <span className="blood-badge">{donor.bloodGroup}</span>
        <span className={`availability ${donor.isAvailable ? 'available' : 'unavailable'}`}>
          <span className="status-dot" />
          {donor.isAvailable ? 'Available' : 'Unavailable'}
        </span>
      </div>
      <h3>{donor.name}</h3>
      <p className="location"><span aria-hidden="true">⌖</span> {donor.city}</p>
      {donor.email || donor.phone ? (
        <div className="contact-details">
          {donor.phone && <a href={`tel:${donor.phone}`}>{donor.phone}</a>}
          {donor.email && <a href={`mailto:${donor.email}`}>{donor.email}</a>}
        </div>
      ) : <p className="contact-private">Contact details are private</p>}
    </article>
  );
}
