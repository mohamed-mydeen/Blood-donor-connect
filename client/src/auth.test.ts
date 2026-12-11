import { describe, expect, it } from 'vitest';
import { tokenExpiry } from './auth';

function base64UrlEncode(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('tokenExpiry', () => {
  it('decodes Base64URL JWT claims and reads expiry in milliseconds', () => {
    const expiresAt = 2_000_000_000_000;
    const payload = JSON.stringify({ exp: expiresAt / 1000, marker: 'xx💉' });
    const encodedPayload = base64UrlEncode(payload);

    expect(encodedPayload).toMatch(/[-_]/);
    expect(tokenExpiry(`header.${encodedPayload}.signature`)).toBe(expiresAt);
  });

  it('rejects malformed or missing expiry claims', () => {
    expect(tokenExpiry('header.not-json.signature')).toBe(0);
    expect(tokenExpiry('header.signature')).toBe(0);
    expect(tokenExpiry('header.eyJzdWIiOiJkb25vciJ9.signature')).toBe(0);
  });
});
