export const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;

export type BloodGroup = (typeof bloodGroups)[number];

export interface Donor {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  bloodGroup: BloodGroup;
  city: string;
  area?: string;
  lastDonationDate?: string;
  isAvailable: boolean;
  shareContactInfo?: boolean;
  createdAt?: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  bloodGroup: BloodGroup;
  city: string;
  area?: string;
}

export interface ProfileUpdate {
  name?: string;
  email?: string;
  phone?: string;
  bloodGroup?: BloodGroup;
  city?: string;
  area?: string;
  lastDonationDate?: string | null;
  isAvailable?: boolean;
  shareContactInfo?: boolean;
}

export interface AuthResult {
  message: string;
  token: string;
  user: Donor;
}
