export type HolderType = 'factory_store' | 'dealer' | 'repair_shop' | 'closed_unit';
export type Estate = 'Hingna' | 'Butibori' | 'MIHAN' | 'Kalmeshwar';
export type PartFamily = 'bearing' | 'belt' | 'sensor' | 'valve' | 'motor' | 'other';
export type StockCondition = 'new' | 'used' | 'refurbished';
export type StockSource = 'manual' | 'csv' | 'register_photo';
export type Urgency = 'normal' | 'line_down';
export type RequestStatus = 'open' | 'accepted' | 'expired' | 'cancelled';
export type TargetStatus = 'pinged' | 'accepted' | 'declined' | 'no_response';
export type PersonaRole = 'engineer' | 'holder' | 'admin';

export interface HolderRow {
  id: string;
  name: string;
  type: HolderType;
  estate: Estate;
  lat: number;
  lng: number;
  trust_score: number;
  verified: number;
  avg_response_min: number;
  contact_phone: string;
  contact_hidden: number;
  simulated: number;
}

export interface PartRow {
  id: string;
  canonical_code: string;
  family: PartFamily;
  name: string;
  specs_json: string;
  simulated: number;
}

export interface StockRow {
  id: string;
  holder_id: string;
  part_id: string | null;
  raw_name: string;
  qty: number;
  unit: string;
  condition: StockCondition;
  surplus_only: number;
  last_confirmed_at: string;
  source: StockSource;
  simulated: number;
}

export interface SettingRow {
  key: string;
  value: string;
}

export interface EstateCoords {
  name: Estate;
  lat: number;
  lng: number;
  description: string;
}

export const ESTATE_COORDS: Record<Estate, EstateCoords> = {
  Hingna: { name: 'Hingna', lat: 21.1, lng: 78.99, description: 'MIDC Hingna Industrial Estate, Nagpur' },
  Butibori: { name: 'Butibori', lat: 20.92, lng: 78.95, description: 'MIDC Butibori, Nagpur' },
  MIHAN: { name: 'MIHAN', lat: 21.05, lng: 79.05, description: 'MIHAN Industrial Area, Nagpur' },
  Kalmeshwar: { name: 'Kalmeshwar', lat: 21.225, lng: 78.92, description: 'MIDC Kalmeshwar, Nagpur' },
};
