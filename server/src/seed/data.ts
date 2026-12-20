import type { Estate, HolderType, PartFamily, StockCondition, StockSource } from '../types.js';

export interface SeedHolder {
  id: string;
  name: string;
  type: HolderType;
  estate: Estate;
  lat: number;
  lng: number;
  trust_score: number;
  verified: boolean;
  avg_response_min: number;
  contact_phone: string;
  contact_hidden: boolean;
  simulated: true;
}

export interface SeedPart {
  id: string;
  canonical_code: string;
  family: PartFamily;
  name: string;
  specs: Record<string, string | number>;
  simulated: true;
}

export interface SeedStock {
  id: string;
  holder_id: string;
  part_id: string | null;
  raw_name: string;
  qty: number;
  unit: string;
  condition: StockCondition;
  surplus_only: boolean;
  minutes_ago: number;
  source: StockSource;
  simulated: true;
}

/**
 * 18 fictional holders around Nagpur industrial estates.
 * Distances below are measured from default Hingna center (21.1000, 78.9900):
 * - h1 (dealer) is ~3.0 km (2.97 km) away and holds 6205-ZZ (swap-safety demo)
 * - h10 (closed_unit) is ~9.0 km (8.97 km) away and holds exact 6205-2RS
 * - No exact 6205-2RS stock sits within 5 km of Hingna center.
 */
export const SEED_HOLDERS: SeedHolder[] = [
  {
    id: 'h-01',
    name: 'Vidarbha Bearing & Mill Supply',
    type: 'dealer',
    estate: 'Hingna',
    lat: 21.1200,
    lng: 79.0090,
    trust_score: 91,
    verified: true,
    avg_response_min: 7,
    contact_phone: '+91 98230 00101',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-02',
    name: 'Deccan Precision Gears',
    type: 'factory_store',
    estate: 'Hingna',
    lat: 21.1060,
    lng: 78.9830,
    trust_score: 88,
    verified: true,
    avg_response_min: 11,
    contact_phone: '+91 98230 00102',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-03',
    name: 'Wardha Road Toolings',
    type: 'factory_store',
    estate: 'Hingna',
    lat: 21.0940,
    lng: 78.9970,
    trust_score: 84,
    verified: true,
    avg_response_min: 14,
    contact_phone: '+91 98230 00103',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-04',
    name: 'Sahyadri Pump & Valve Works',
    type: 'repair_shop',
    estate: 'Hingna',
    lat: 21.1110,
    lng: 78.9960,
    trust_score: 89,
    verified: true,
    avg_response_min: 9,
    contact_phone: '+91 98230 00104',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-05',
    name: 'Nagpur Auto Components Pvt Ltd',
    type: 'factory_store',
    estate: 'Hingna',
    lat: 21.0880,
    lng: 78.9790,
    trust_score: 93,
    verified: true,
    avg_response_min: 12,
    contact_phone: '+91 98230 00105',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-06',
    name: 'Shree Ganesh Rewinding & Spares',
    type: 'repair_shop',
    estate: 'Hingna',
    lat: 21.1030,
    lng: 79.0120,
    trust_score: 79,
    verified: false,
    avg_response_min: 18,
    contact_phone: '+91 98230 00106',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-07',
    name: 'Hingna Industrial Traders',
    type: 'dealer',
    estate: 'Hingna',
    lat: 21.0820,
    lng: 79.0080,
    trust_score: 86,
    verified: true,
    avg_response_min: 8,
    contact_phone: '+91 98230 00107',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-08',
    name: 'Kaveri Plastics & Packaging',
    type: 'factory_store',
    estate: 'Hingna',
    lat: 21.1160,
    lng: 78.9710,
    trust_score: 82,
    verified: true,
    avg_response_min: 15,
    contact_phone: '+91 98230 00108',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-09',
    name: 'Ambazari Fabrication Unit',
    type: 'factory_store',
    estate: 'Hingna',
    lat: 21.0920,
    lng: 78.9580,
    trust_score: 75,
    verified: false,
    avg_response_min: 22,
    contact_phone: '+91 98230 00109',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-10',
    name: 'Laxmi Wire & Fasteners (Closed Unit)',
    type: 'closed_unit',
    estate: 'Hingna',
    lat: 21.1630,
    lng: 78.9360,
    trust_score: 78,
    verified: true,
    avg_response_min: 16,
    contact_phone: '+91 98230 00110',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-11',
    name: 'MIHAN Logistics Spares Depot',
    type: 'dealer',
    estate: 'MIHAN',
    lat: 21.0520,
    lng: 79.0480,
    trust_score: 90,
    verified: true,
    avg_response_min: 10,
    contact_phone: '+91 98230 00111',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-12',
    name: 'Orange City Cold Chain',
    type: 'factory_store',
    estate: 'MIHAN',
    lat: 21.0440,
    lng: 79.0610,
    trust_score: 85,
    verified: true,
    avg_response_min: 19,
    contact_phone: '+91 98230 00112',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-13',
    name: 'AeroTech Maintenance Hub',
    type: 'repair_shop',
    estate: 'MIHAN',
    lat: 21.0590,
    lng: 79.0390,
    trust_score: 92,
    verified: true,
    avg_response_min: 9,
    contact_phone: '+91 98230 00113',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-14',
    name: 'Butibori Heavy Forge',
    type: 'factory_store',
    estate: 'Butibori',
    lat: 20.9220,
    lng: 78.9480,
    trust_score: 87,
    verified: true,
    avg_response_min: 20,
    contact_phone: '+91 98230 00114',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-15',
    name: 'Gondwana Textiles (Closed Unit)',
    type: 'closed_unit',
    estate: 'Butibori',
    lat: 20.9080,
    lng: 78.9390,
    trust_score: 72,
    verified: true,
    avg_response_min: 28,
    contact_phone: '+91 98230 00115',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-16',
    name: 'Maharashtra Drive & Belt Co.',
    type: 'dealer',
    estate: 'Butibori',
    lat: 20.9310,
    lng: 78.9560,
    trust_score: 94,
    verified: true,
    avg_response_min: 11,
    contact_phone: '+91 98230 00116',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-17',
    name: 'Kalmeshwar Agro Mills',
    type: 'factory_store',
    estate: 'Kalmeshwar',
    lat: 21.2240,
    lng: 78.9180,
    trust_score: 81,
    verified: true,
    avg_response_min: 17,
    contact_phone: '+91 98230 00117',
    contact_hidden: true,
    simulated: true,
  },
  {
    id: 'h-18',
    name: 'Satpuda Electricals & Motors',
    type: 'repair_shop',
    estate: 'Kalmeshwar',
    lat: 21.2310,
    lng: 78.9260,
    trust_score: 83,
    verified: false,
    avg_response_min: 15,
    contact_phone: '+91 98230 00118',
    contact_hidden: true,
    simulated: true,
  },
];

export const SEED_PARTS: SeedPart[] = [
  { id: 'p-6205-2rs', canonical_code: '6205-2RS', family: 'bearing', name: 'Deep Groove Ball Bearing 6205-2RS', specs: { bore_mm: 25, od_mm: 52, width_mm: 15, seal: '2RS', clearance: 'C0' }, simulated: true },
  { id: 'p-6205-zz', canonical_code: '6205-ZZ', family: 'bearing', name: 'Deep Groove Ball Bearing 6205-ZZ', specs: { bore_mm: 25, od_mm: 52, width_mm: 15, seal: 'ZZ', clearance: 'C0' }, simulated: true },
  { id: 'p-6205-2rs-c3', canonical_code: '6205-2RS-C3', family: 'bearing', name: 'Deep Groove Ball Bearing 6205-2RS/C3', specs: { bore_mm: 25, od_mm: 52, width_mm: 15, seal: '2RS', clearance: 'C3' }, simulated: true },
  { id: 'p-6205-zz-c3', canonical_code: '6205-ZZ-C3', family: 'bearing', name: 'Deep Groove Ball Bearing 6205-ZZ/C3', specs: { bore_mm: 25, od_mm: 52, width_mm: 15, seal: 'ZZ', clearance: 'C3' }, simulated: true },
  { id: 'p-6205-open', canonical_code: '6205-OPEN', family: 'bearing', name: 'Deep Groove Ball Bearing 6205 Open', specs: { bore_mm: 25, od_mm: 52, width_mm: 15, seal: 'open', clearance: 'C0' }, simulated: true },
  { id: 'p-6204-2rs', canonical_code: '6204-2RS', family: 'bearing', name: 'Deep Groove Ball Bearing 6204-2RS', specs: { bore_mm: 20, od_mm: 47, width_mm: 14, seal: '2RS', clearance: 'C0' }, simulated: true },
  { id: 'p-6204-zz', canonical_code: '6204-ZZ', family: 'bearing', name: 'Deep Groove Ball Bearing 6204-ZZ', specs: { bore_mm: 20, od_mm: 47, width_mm: 14, seal: 'ZZ', clearance: 'C0' }, simulated: true },
  { id: 'p-6206-2rs', canonical_code: '6206-2RS', family: 'bearing', name: 'Deep Groove Ball Bearing 6206-2RS', specs: { bore_mm: 30, od_mm: 62, width_mm: 16, seal: '2RS', clearance: 'C0' }, simulated: true },
  { id: 'p-6206-zz', canonical_code: '6206-ZZ', family: 'bearing', name: 'Deep Groove Ball Bearing 6206-ZZ', specs: { bore_mm: 30, od_mm: 62, width_mm: 16, seal: 'ZZ', clearance: 'C0' }, simulated: true },
  { id: 'p-6305-2rs', canonical_code: '6305-2RS', family: 'bearing', name: 'Deep Groove Ball Bearing 6305-2RS', specs: { bore_mm: 25, od_mm: 62, width_mm: 17, seal: '2RS', clearance: 'C0' }, simulated: true },
  { id: 'p-6305-zz', canonical_code: '6305-ZZ', family: 'bearing', name: 'Deep Groove Ball Bearing 6305-ZZ', specs: { bore_mm: 25, od_mm: 62, width_mm: 17, seal: 'ZZ', clearance: 'C0' }, simulated: true },
  { id: 'p-6004-2rs', canonical_code: '6004-2RS', family: 'bearing', name: 'Deep Groove Ball Bearing 6004-2RS', specs: { bore_mm: 20, od_mm: 42, width_mm: 12, seal: '2RS', clearance: 'C0' }, simulated: true },
  { id: 'p-6202-2rs', canonical_code: '6202-2RS', family: 'bearing', name: 'Deep Groove Ball Bearing 6202-2RS', specs: { bore_mm: 15, od_mm: 35, width_mm: 11, seal: '2RS', clearance: 'C0' }, simulated: true },
  { id: 'p-vbelt-a42', canonical_code: 'V-BELT-A42', family: 'belt', name: 'V-Belt Section A42', specs: { section: 'A', length_in: 42 }, simulated: true },
  { id: 'p-vbelt-a48', canonical_code: 'V-BELT-A48', family: 'belt', name: 'V-Belt Section A48', specs: { section: 'A', length_in: 48 }, simulated: true },
  { id: 'p-vbelt-b52', canonical_code: 'V-BELT-B52', family: 'belt', name: 'V-Belt Section B52', specs: { section: 'B', length_in: 52 }, simulated: true },
  { id: 'p-vbelt-b60', canonical_code: 'V-BELT-B60', family: 'belt', name: 'V-Belt Section B60', specs: { section: 'B', length_in: 60 }, simulated: true },
  { id: 'p-prox-m12-pnp', canonical_code: 'PROX-M12-PNP', family: 'sensor', name: 'Inductive Proximity Sensor M12 PNP NO', specs: { diameter_mm: 12, output: 'PNP', voltage: '24VDC' }, simulated: true },
  { id: 'p-prox-m18-npn', canonical_code: 'PROX-M18-NPN', family: 'sensor', name: 'Inductive Proximity Sensor M18 NPN NO', specs: { diameter_mm: 18, output: 'NPN', voltage: '24VDC' }, simulated: true },
  { id: 'p-photo-e3f', canonical_code: 'PHOTO-E3F', family: 'sensor', name: 'Photoelectric Sensor E3F-DS30C4', specs: { sensing_cm: 30, voltage: '24VDC' }, simulated: true },
  { id: 'p-sol-5-2-24v', canonical_code: 'SOL-5-2-24V', family: 'valve', name: 'Solenoid Valve 5/2 Way 24V DC 1/4"', specs: { way: '5/2', coil: '24VDC', port: '1/4 BSP' }, simulated: true },
  { id: 'p-sol-3-2-230v', canonical_code: 'SOL-3-2-230V', family: 'valve', name: 'Solenoid Valve 3/2 Way 230V AC', specs: { way: '3/2', coil: '230VAC', port: '1/4 BSP' }, simulated: true },
  { id: 'p-ball-2in', canonical_code: 'BALL-VALVE-2IN', family: 'valve', name: 'SS304 Ball Valve 2 Inch Flanged', specs: { size_in: 2, material: 'SS304' }, simulated: true },
  { id: 'p-motor-2hp-3p', canonical_code: 'MOTOR-2HP-3P', family: 'motor', name: '3-Phase Induction Motor 2 HP 1440 RPM', specs: { power_hp: 2, rpm: 1440, phase: 3 }, simulated: true },
  { id: 'p-motor-5hp-3p', canonical_code: 'MOTOR-5HP-3P', family: 'motor', name: '3-Phase Induction Motor 5 HP 1440 RPM', specs: { power_hp: 5, rpm: 1440, phase: 3 }, simulated: true },
  { id: 'p-oilseal-25x47x7', canonical_code: 'OIL-SEAL-25X47X7', family: 'other', name: 'Rotary Oil Seal 25x47x7 NBR', specs: { id_mm: 25, od_mm: 47, width_mm: 7 }, simulated: true },
  { id: 'p-mechseal-32', canonical_code: 'MECH-SEAL-32MM', family: 'other', name: 'Mechanical Seal 32mm Carbon/Ceramic', specs: { shaft_mm: 32 }, simulated: true },
  { id: 'p-coupling-l095', canonical_code: 'COUPLING-L095', family: 'other', name: 'Jaw Coupling Spider L095 Polyurethane', specs: { size: 'L095' }, simulated: true },
];

/**
 * Exactly 60 deliberately messy stock rows (typos, brand variants, spacing, mixed units).
 * Demo guarantee: NO 6205-2RS within 5 km of Hingna (21.1000, 78.9900).
 * - h-01 (~3.0 km) holds 6205-ZZ
 * - h-10 (~8.9 km, closed_unit) holds exact 6205-2RS
 * - h-14 (~20.3 km) holds exact 6205-2RS
 * - h-17 (~15.7 km) holds exact 6205-2RS
 */
export const SEED_STOCK: SeedStock[] = [
  // --- 6205 variants (10 rows) ---
  { id: 's-01', holder_id: 'h-01', part_id: 'p-6205-zz', raw_name: 'SKF 6205 2Z bearing', qty: 6, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 22, source: 'manual', simulated: true },
  { id: 's-02', holder_id: 'h-10', part_id: 'p-6205-2rs', raw_name: 'SKF 6205 2RSH (old lot)', qty: 4, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 185, source: 'register_photo', simulated: true },
  { id: 's-03', holder_id: 'h-14', part_id: 'p-6205-2rs', raw_name: 'FAG bearing 6205-2rs', qty: 8, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 95, source: 'csv', simulated: true },
  { id: 's-04', holder_id: 'h-17', part_id: 'p-6205-2rs', raw_name: 'NBC 6205 rs berng', qty: 3, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 410, source: 'manual', simulated: true },
  { id: 's-05', holder_id: 'h-02', part_id: 'p-6205-2rs-c3', raw_name: 'NSK 6205-2RS C3', qty: 5, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 38, source: 'csv', simulated: true },
  { id: 's-06', holder_id: 'h-05', part_id: 'p-6205-zz', raw_name: '6205zz metal shield brg', qty: 10, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 64, source: 'manual', simulated: true },
  { id: 's-07', holder_id: 'h-07', part_id: 'p-6205-open', raw_name: '6205 open type Timken', qty: 2, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 310, source: 'csv', simulated: true },
  { id: 's-08', holder_id: 'h-11', part_id: 'p-6205-zz-c3', raw_name: 'fag 6205 z c3 clearance', qty: 7, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 52, source: 'csv', simulated: true },
  { id: 's-09', holder_id: 'h-06', part_id: 'p-6205-open', raw_name: 'bearing 6205 (no seal)', qty: 3, unit: 'nos', condition: 'refurbished', surplus_only: true, minutes_ago: 1450, source: 'manual', simulated: true },
  { id: 's-10', holder_id: 'h-15', part_id: 'p-6205-zz', raw_name: 'NTN 6205-2Z surplus', qty: 12, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 820, source: 'register_photo', simulated: true },

  // --- 6204 variants (6 rows) ---
  { id: 's-11', holder_id: 'h-01', part_id: 'p-6204-2rs', raw_name: 'skf 6204 2rs1', qty: 9, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 28, source: 'manual', simulated: true },
  { id: 's-12', holder_id: 'h-03', part_id: 'p-6204-2rs', raw_name: '6204rs bearing nbc', qty: 4, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 190, source: 'csv', simulated: true },
  { id: 's-13', holder_id: 'h-07', part_id: 'p-6204-zz', raw_name: 'FAG 6204 2Z brng', qty: 6, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 75, source: 'csv', simulated: true },
  { id: 's-14', holder_id: 'h-08', part_id: 'p-6204-2rs', raw_name: 'bearing 6204 - 2RS seal', qty: 3, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 520, source: 'manual', simulated: true },
  { id: 's-15', holder_id: 'h-13', part_id: 'p-6204-zz', raw_name: '6204 zz nsk', qty: 5, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 130, source: 'manual', simulated: true },
  { id: 's-16', holder_id: 'h-18', part_id: 'p-6204-2rs', raw_name: 'local 6204 2rs bearing', qty: 2, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 690, source: 'manual', simulated: true },

  // --- 6206 variants (6 rows) ---
  { id: 's-17', holder_id: 'h-02', part_id: 'p-6206-2rs', raw_name: 'SKF 6206 2rsh', qty: 4, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 41, source: 'manual', simulated: true },
  { id: 's-18', holder_id: 'h-04', part_id: 'p-6206-zz', raw_name: '6206-ZZ bearing fag', qty: 3, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 112, source: 'manual', simulated: true },
  { id: 's-19', holder_id: 'h-09', part_id: 'p-6206-2rs', raw_name: '6206rs ball brg', qty: 2, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 980, source: 'register_photo', simulated: true },
  { id: 's-20', holder_id: 'h-11', part_id: 'p-6206-2rs', raw_name: 'nbc 6206-2rs', qty: 11, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 60, source: 'csv', simulated: true },
  { id: 's-21', holder_id: 'h-14', part_id: 'p-6206-zz', raw_name: 'NTN 6206 Z/ZZ', qty: 6, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 240, source: 'csv', simulated: true },
  { id: 's-22', holder_id: 'h-16', part_id: 'p-6206-2rs', raw_name: 'timken 6206 2rs', qty: 5, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 155, source: 'csv', simulated: true },

  // --- 6305, 6004, 6202 bearings (8 rows) ---
  { id: 's-23', holder_id: 'h-01', part_id: 'p-6305-2rs', raw_name: 'SKF 6305-2RS1 brg', qty: 4, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 48, source: 'manual', simulated: true },
  { id: 's-24', holder_id: 'h-05', part_id: 'p-6305-zz', raw_name: 'fag 6305 2z', qty: 3, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 215, source: 'csv', simulated: true },
  { id: 's-25', holder_id: 'h-10', part_id: 'p-6305-2rs', raw_name: '6305 rs heavy duty (surplus)', qty: 2, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 620, source: 'register_photo', simulated: true },
  { id: 's-26', holder_id: 'h-12', part_id: 'p-6305-zz', raw_name: '6305zz nsk bearing', qty: 5, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 340, source: 'csv', simulated: true },
  { id: 's-27', holder_id: 'h-03', part_id: 'p-6004-2rs', raw_name: '6004 2rs ball brng', qty: 7, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 88, source: 'manual', simulated: true },
  { id: 's-28', holder_id: 'h-07', part_id: 'p-6004-2rs', raw_name: 'skf 6004-2rsh', qty: 5, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 140, source: 'csv', simulated: true },
  { id: 's-29', holder_id: 'h-06', part_id: 'p-6202-2rs', raw_name: '6202 rs motor bearing', qty: 14, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 55, source: 'manual', simulated: true },
  { id: 's-30', holder_id: 'h-18', part_id: 'p-6202-2rs', raw_name: 'NBC 6202 2RS small brg', qty: 8, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 270, source: 'manual', simulated: true },

  // --- V-belts A/B section (10 rows) ---
  { id: 's-31', holder_id: 'h-07', part_id: 'p-vbelt-a42', raw_name: 'Fenner V-belt A 42', qty: 6, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 34, source: 'manual', simulated: true },
  { id: 's-32', holder_id: 'h-16', part_id: 'p-vbelt-a42', raw_name: 'vbelt A-42 rubr', qty: 15, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 72, source: 'csv', simulated: true },
  { id: 's-33', holder_id: 'h-02', part_id: 'p-vbelt-a48', raw_name: 'A48 v belt gates', qty: 3, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 165, source: 'csv', simulated: true },
  { id: 's-34', holder_id: 'h-08', part_id: 'p-vbelt-a48', raw_name: 'Belt sec A 48"', qty: 4, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 410, source: 'manual', simulated: true },
  { id: 's-35', holder_id: 'h-11', part_id: 'p-vbelt-b52', raw_name: 'B-52 vbelt fenner', qty: 8, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 90, source: 'csv', simulated: true },
  { id: 's-36', holder_id: 'h-16', part_id: 'p-vbelt-b52', raw_name: 'v belt B 52 indl', qty: 20, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 25, source: 'csv', simulated: true },
  { id: 's-37', holder_id: 'h-14', part_id: 'p-vbelt-b60', raw_name: 'Pix B60 v-belt', qty: 5, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 300, source: 'csv', simulated: true },
  { id: 's-38', holder_id: 'h-17', part_id: 'p-vbelt-b60', raw_name: 'b 60 mill belt', qty: 6, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 510, source: 'manual', simulated: true },
  { id: 's-39', holder_id: 'h-15', part_id: 'p-vbelt-a42', raw_name: 'A42 vbelt old stock', qty: 4, unit: 'nos', condition: 'used', surplus_only: true, minutes_ago: 2100, source: 'register_photo', simulated: true },
  { id: 's-40', holder_id: 'h-09', part_id: 'p-vbelt-b52', raw_name: 'B52 drive belt (spare)', qty: 2, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 640, source: 'manual', simulated: true },

  // --- Proximity & photoelectric sensors (7 rows) ---
  { id: 's-41', holder_id: 'h-05', part_id: 'p-prox-m12-pnp', raw_name: 'Omron prox sensor M12 PNP', qty: 3, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 46, source: 'manual', simulated: true },
  { id: 's-42', holder_id: 'h-13', part_id: 'p-prox-m12-pnp', raw_name: 'M12 inductive pnp 24v snsr', qty: 4, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 118, source: 'csv', simulated: true },
  { id: 's-43', holder_id: 'h-08', part_id: 'p-prox-m18-npn', raw_name: 'P+F M18 NPN proximity switch', qty: 2, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 230, source: 'manual', simulated: true },
  { id: 's-44', holder_id: 'h-11', part_id: 'p-prox-m18-npn', raw_name: 'prox m18 npn no 24vdc', qty: 5, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 84, source: 'csv', simulated: true },
  { id: 's-45', holder_id: 'h-03', part_id: 'p-photo-e3f', raw_name: 'photo sensor E3F-DS30C4', qty: 2, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 360, source: 'manual', simulated: true },
  { id: 's-46', holder_id: 'h-12', part_id: 'p-photo-e3f', raw_name: 'E3F optical snsr 24v', qty: 3, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 195, source: 'csv', simulated: true },
  { id: 's-47', holder_id: 'h-10', part_id: 'p-prox-m12-pnp', raw_name: 'proximity switch M12 pnp (surplus)', qty: 1, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 1120, source: 'register_photo', simulated: true },

  // --- Valves (5 rows) ---
  { id: 's-48', holder_id: 'h-04', part_id: 'p-sol-5-2-24v', raw_name: 'Festo 5/2 solenoid valve 24vdc', qty: 2, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 31, source: 'manual', simulated: true },
  { id: 's-49', holder_id: 'h-13', part_id: 'p-sol-5-2-24v', raw_name: 'Janatics sol valve 5/2 24V', qty: 3, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 175, source: 'csv', simulated: true },
  { id: 's-50', holder_id: 'h-04', part_id: 'p-sol-3-2-230v', raw_name: 'solenoid vlv 3/2 230VAC', qty: 2, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 280, source: 'manual', simulated: true },
  { id: 's-51', holder_id: 'h-09', part_id: 'p-ball-2in', raw_name: 'SS304 ball valve 2" flanged', qty: 1, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 730, source: 'manual', simulated: true },
  { id: 's-52', holder_id: 'h-14', part_id: 'p-ball-2in', raw_name: '2 inch ball vlv ss', qty: 2, unit: 'nos', condition: 'refurbished', surplus_only: true, minutes_ago: 460, source: 'csv', simulated: true },

  // --- Motors (3 rows) ---
  { id: 's-53', holder_id: 'h-06', part_id: 'p-motor-2hp-3p', raw_name: 'Crompton 2HP 3ph motor 1440rpm', qty: 1, unit: 'each', condition: 'refurbished', surplus_only: true, minutes_ago: 92, source: 'manual', simulated: true },
  { id: 's-54', holder_id: 'h-18', part_id: 'p-motor-2hp-3p', raw_name: 'Kirloskar motor 2 hp 415V', qty: 1, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 260, source: 'manual', simulated: true },
  { id: 's-55', holder_id: 'h-15', part_id: 'p-motor-5hp-3p', raw_name: 'ABB 5HP 3phase ind motor (used)', qty: 1, unit: 'nos', condition: 'used', surplus_only: true, minutes_ago: 1840, source: 'register_photo', simulated: true },

  // --- Other seals & couplings (5 rows) ---
  { id: 's-56', holder_id: 'h-04', part_id: 'p-oilseal-25x47x7', raw_name: 'oil seal 25x47x7 NBR', qty: 12, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 67, source: 'manual', simulated: true },
  { id: 's-57', holder_id: 'h-02', part_id: 'p-oilseal-25x47x7', raw_name: 'rotary seal 25*47*7', qty: 6, unit: 'nos', condition: 'new', surplus_only: true, minutes_ago: 390, source: 'csv', simulated: true },
  { id: 's-58', holder_id: 'h-04', part_id: 'p-mechseal-32', raw_name: 'mech seal 32mm carbon', qty: 2, unit: 'set', condition: 'new', surplus_only: true, minutes_ago: 145, source: 'manual', simulated: true },
  { id: 's-59', holder_id: 'h-03', part_id: 'p-coupling-l095', raw_name: 'Lovejoy spider L-095 PU', qty: 5, unit: 'pcs', condition: 'new', surplus_only: true, minutes_ago: 210, source: 'csv', simulated: true },
  { id: 's-60', holder_id: 'h-16', part_id: 'p-coupling-l095', raw_name: 'jaw coupling insert L095', qty: 9, unit: 'each', condition: 'new', surplus_only: true, minutes_ago: 80, source: 'csv', simulated: true },
];

export const SEED_SETTINGS: Array<{ key: string; value: string }> = [
  { key: 'downtime_cost_per_hour', value: '150000' },
];
