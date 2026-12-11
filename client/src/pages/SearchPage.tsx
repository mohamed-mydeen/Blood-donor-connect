import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { DonorCard } from '../components/DonorCard';
import { bloodGroups } from '../types';
import type { Donor } from '../types';

export function SearchPage() {
  const [bloodGroup, setBloodGroup] = useState('');
  const [city, setCity] = useState('');
  const [donors, setDonors] = useState<Donor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function search() {
    setLoading(true);
    setError('');
    try {
      const result = await api.searchDonors({ bloodGroup, city: city.trim() });
      setDonors(result.donors);
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : 'Unable to search donors.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void search(); }, []);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void search();
  }

  return (
    <section className="search-page">
      <div className="hero">
        <div className="hero-copy">
          <span className="eyebrow">DONORS NEAR YOU</span>
          <h1>Give hope.<br /><span>Find a donor.</span></h1>
          <p>Search our community of generous donors and find the support you need, close to home.</p>
        </div>
        <div className="hero-illustration" aria-hidden="true">
          <span className="hero-circle circle-one" />
          <span className="hero-circle circle-two" />
          <div className="hero-heart">♥</div>
          <span className="hero-plus plus-one">+</span>
          <span className="hero-plus plus-two">+</span>
        </div>
      </div>

      <div className="search-panel">
        <div className="section-heading">
          <div><span className="eyebrow">SEARCH THE COMMUNITY</span><h2>Find blood donors</h2></div>
          <span className="result-count">{loading ? 'Searching…' : `${donors.length} ${donors.length === 1 ? 'donor' : 'donors'}`}</span>
        </div>
        <form className="filter-form" onSubmit={submit}>
          <label>
            Blood group
            <select value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value)}>
              <option value="">All blood groups</option>
              {bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}
            </select>
          </label>
          <label>
            City
            <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Enter a city" />
          </label>
          <button className="button button-primary search-button" type="submit" disabled={loading}>
            Search donors <span aria-hidden="true">→</span>
          </button>
        </form>

        {error && <div className="notice notice-error" role="alert">{error}</div>}
        {loading ? (
          <div className="loading-state" role="status"><span className="spinner" /> Finding donors…</div>
        ) : donors.length === 0 && !error ? (
          <div className="empty-state"><span className="empty-icon">⌕</span><h3>No donors found</h3><p>Try a different blood group or city.</p></div>
        ) : (
          <div className="donor-grid">{donors.map((donor) => <DonorCard key={donor._id} donor={donor} />)}</div>
        )}
      </div>
      <div className="impact-banner"><span className="impact-icon">♥</span><p><strong>Ready to make a difference?</strong> Register as a donor and be there when someone needs you.</p><span className="impact-note">One community. Countless lives.</span></div>
    </section>
  );
}
