import { useEffect, useState } from 'react';
import { ApiError, api } from '../api';
import { useAuth } from '../auth';
import { bloodGroups } from '../types';
import type { BloodGroup, Donor } from '../types';

export function DashboardPage() {
  const { session, request, updateDonor } = useAuth();
  const [profile, setProfile] = useState<Donor | null>(session?.donor || null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!session) return;
    let active = true;
    void request((token) => api.getDonor(session.donor._id, token))
      .then(({ donor }) => {
        if (active) setProfile({ ...session.donor, ...donor });
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load your profile.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session, request]);

  function update(field: keyof Donor, value: string | boolean) {
    setProfile((current) => current ? { ...current, [field]: value } : current);
    setSuccess('');
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const result = await request((token) => api.updateDonor(profile._id, {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        bloodGroup: profile.bloodGroup,
        city: profile.city,
        area: profile.area,
        lastDonationDate: profile.lastDonationDate || null,
        shareContactInfo: profile.shareContactInfo ?? false,
      }, token));
      const next = { ...profile, ...result.donor };
      setProfile(next);
      updateDonor(next);
      setSuccess('Your profile has been updated.');
    } catch (reason) {
      setError(reason instanceof ApiError || reason instanceof Error ? reason.message : 'Unable to save your profile.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailability() {
    if (!profile) return;
    setError('');
    setSuccess('');
    try {
      const result = await request((token) => api.updateAvailability(profile._id, !profile.isAvailable, token));
      const next = { ...profile, ...result.donor };
      setProfile(next);
      updateDonor(next);
      setSuccess(`You are now ${next.isAvailable ? 'available' : 'unavailable'} to donate.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update availability.');
    }
  }

  if (loading) return <div className="page-status" role="status"><span className="spinner" /> Loading your profile…</div>;
  if (!profile) return <div className="page-status notice-error" role="alert">{error || 'Your donor profile could not be loaded.'}</div>;

  return (
    <section className="dashboard-page">
      <div className="dashboard-heading">
        <div><span className="eyebrow">DONOR DASHBOARD</span><h1>Your profile</h1><p>Keep your information up to date for your community.</p></div>
        <div className={`availability-panel ${profile.isAvailable ? 'available' : 'unavailable'}`}>
          <div><span className="status-dot" /><strong>{profile.isAvailable ? 'Available to donate' : 'Not available right now'}</strong></div>
          <button className="button button-outline" onClick={() => void toggleAvailability()}>{profile.isAvailable ? 'Set unavailable' : 'Set available'}</button>
        </div>
      </div>
      {error && <div className="notice notice-error" role="alert">{error}</div>}
      {success && <div className="notice notice-success" role="status">{success}</div>}
      <div className="dashboard-grid">
        <form className="profile-form card-panel" onSubmit={(event) => void save(event)}>
          <div className="section-heading"><div><span className="eyebrow">YOUR DETAILS</span><h2>Personal information</h2></div></div>
          <div className="form-grid">
            <label>Full name<input required value={profile.name} onChange={(event) => update('name', event.target.value)} /></label>
            <label>Email address<input type="email" required value={profile.email || ''} onChange={(event) => update('email', event.target.value)} /></label>
            <label>Phone number<input type="tel" required value={profile.phone || ''} onChange={(event) => update('phone', event.target.value)} /></label>
            <label>Blood group<select required value={profile.bloodGroup} onChange={(event) => update('bloodGroup', event.target.value as BloodGroup)}>{bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}</select></label>
            <label>City<input required value={profile.city} onChange={(event) => update('city', event.target.value)} /></label>
            <label>Area <span className="optional">(optional)</span><input value={profile.area || ''} onChange={(event) => update('area', event.target.value)} /></label>
            <label>Last donation date <span className="optional">(optional)</span><input type="date" value={profile.lastDonationDate?.slice(0, 10) || ''} onChange={(event) => update('lastDonationDate', event.target.value)} /></label>
          </div>
          <div className="consent-box">
            <label className="toggle-row">
              <span><strong>Share my contact details</strong><small>Allow people viewing your donor profile to see your phone and email.</small></span>
              <input type="checkbox" checked={profile.shareContactInfo ?? false} onChange={(event) => update('shareContactInfo', event.target.checked)} />
            </label>
          </div>
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'} <span aria-hidden="true">→</span></button>
        </form>
        <aside className="profile-aside">
          <div className="profile-summary card-panel">
            <span className="eyebrow">YOUR DONOR CARD</span>
            <span className="summary-blood">{profile.bloodGroup}</span>
            <h2>{profile.name}</h2>
            <p>{profile.city}{profile.area ? ` · ${profile.area}` : ''}</p>
            <span className={`availability ${profile.isAvailable ? 'available' : 'unavailable'}`}><span className="status-dot" />{profile.isAvailable ? 'Available' : 'Unavailable'}</span>
            <div className="summary-contact">
              {profile.shareContactInfo ? <><span>{profile.phone}</span><span>{profile.email}</span></> : <span>Contact details are private</span>}
            </div>
          </div>
          <div className="privacy-note"><span>🔒</span><p>Your contact information stays private unless you choose to share it.</p></div>
        </aside>
      </div>
    </section>
  );
}
