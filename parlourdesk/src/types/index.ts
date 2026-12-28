export type SaasPlan = 'basic' | 'pro';
export type SalonStatus = 'trial' | 'active' | 'expired' | 'suspended';
export type PaymentMode = 'Cash' | 'UPI' | 'Card';
export type AppointmentStatus = 'confirmed' | 'pending' | 'completed' | 'cancelled';

export interface SalonPaymentInfo {
  upi_id: string;
  qr_url: string | null;
  note: string;
}

export interface Salon {
  id: string;
  owner_id: string;
  owner_name: string;
  salon_name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  open_time: string;
  close_time: string;
  plan: SaasPlan;
  status: SalonStatus;
  suspended_reason: string | null;
  trial_ends_at: string;
  plan_ends_at: string | null;
  salon_code: string;
  logo_url: string | null;
  plan_prices: Record<string, number>;
  subscription_required?: boolean;
  payment_feature_enabled?: boolean;
  payment_method_enabled?: boolean;
  upi_id?: string;
  payment_qr_url?: string | null;
  payment_note?: string;
  created_at: string;
}

export interface Stylist {
  id: string;
  salon_id: string;
  name: string;
  phone: string;
  speciality: string;
  shift: string;
  photo_url: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface CareStep {
  day: string;
  title: string;
  steps: string;
}

export interface ServicePackage {
  id: string;
  salon_id: string;
  name: string;
  category: string;
  description: string;
  duration_label: string;
  price: number;
  schedule: CareStep[];
  is_demo: boolean;
  created_at: string;
}

export interface SalonService {
  id: string;
  salon_id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  duration_min: number;
  image_url: string | null;
  popular: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface Client {
  id: string;
  salon_id: string;
  name: string;
  phone: string;
  gender: string;
  age: number | null;
  skin_type: string;
  beauty_notes: string;
  plan: string;
  fee: number;
  start_date: string;
  expiry_date: string;
  stylist_id: string | null;
  package_id: string | null;
  photo_url: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface SalonAppointment {
  id: string;
  salon_id: string;
  client_id: string | null;
  client_name: string;
  client_phone: string;
  service_ids: string[];
  service_names: string;
  stylist_id: string | null;
  appointment_date: string;
  time_slot: string;
  duration_min: number;
  total_price: number;
  status: AppointmentStatus;
  payment_mode: PaymentMode | 'Pending';
  notes: string;
  is_demo: boolean;
  created_at: string;
}

export interface SalonPayment {
  id: string;
  salon_id: string;
  client_id: string;
  receipt_no: string;
  plan: string;
  amount: number;
  mode: PaymentMode;
  paid_at: string;
  valid_till: string | null;
  is_demo: boolean;
}

export interface SalonVisit {
  id: string;
  salon_id: string;
  client_id: string;
  service_note: string;
  checked_in_at: string;
  is_demo: boolean;
}

export interface PaymentRequest {
  id: string;
  salon_id: string;
  plan: SaasPlan;
  amount: number;
  reference_note: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export interface PlatformSettings {
  id: number;
  platform_name: string;
  support_phone: string;
  support_email: string;
  razorpay_link_499: string;
  razorpay_link_999: string;
  feature_salon_payments?: boolean;
  site_cms?: Record<string, unknown> | null;
  updated_at?: string;
}

export interface PlatformAdmin {
  email: string;
  note: string;
  created_at: string;
}

export interface AdminSalonStat {
  salon_id: string;
  client_count: number;
  appointment_count: number;
  month_income: number;
}

export interface AdminAuditLog {
  id: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  target_label: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface ClientPortalData {
  error?: string;
  salon: {
    id: string;
    salon_name: string;
    salon_code: string;
    city: string;
    address: string;
    phone: string;
    logo_url: string | null;
    open_time: string;
    close_time: string;
    plan_prices: Record<string, number>;
    payment_info?: SalonPaymentInfo | null;
  };
  client: {
    id: string;
    name: string;
    phone: string;
    gender: string;
    age: number | null;
    skin_type: string;
    beauty_notes: string;
    plan: string;
    fee: number;
    start_date: string;
    expiry_date: string;
    photo_url: string | null;
  };
  stylist: {
    id: string;
    name: string;
    phone: string;
    speciality: string;
    shift: string;
    photo_url: string | null;
  } | null;
  package: {
    id: string;
    name: string;
    category: string;
    description: string;
    duration_label: string;
    price: number;
    schedule: CareStep[];
  } | null;
  payments: Array<{
    id: string;
    receipt_no: string;
    plan: string;
    amount: number;
    mode: PaymentMode;
    paid_at: string;
    valid_till: string | null;
  }>;
  visits: Array<{
    id: string;
    service_note: string;
    checked_in_at: string;
  }>;
  appointments: Array<{
    id: string;
    service_names: string;
    appointment_date: string;
    time_slot: string;
    duration_min: number;
    total_price: number;
    status: AppointmentStatus;
  }>;
}

export interface ReceiptLineItem {
  name: string;
  qty: number;
  unitPrice: number;
}

export interface ReceiptData {
  salonName: string;
  salonAddress: string;
  salonPhone: string;
  salonLogo: string | null;
  receiptNo: string;
  clientName: string;
  clientPhone: string;
  plan: string;
  amount: number;
  mode: PaymentMode;
  paidAt: string;
  validTill: string | null;
  items?: ReceiptLineItem[];
  subtotal?: number;
  discount?: number;
  discountReason?: string;
}

export interface SalonReview {
  id: string;
  salon_id?: string;
  reviewer_name: string;
  rating: number;
  review_text: string;
  created_at: string;
}

export interface SalonNotification {
  id: string;
  salon_id: string;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'review' | 'system';
  is_read: boolean;
  created_at: string;
}

export interface PublicSalonCard {
  id: string;
  salon_name: string;
  salon_code: string;
  city: string;
  address: string;
  phone: string;
  open_time: string;
  close_time: string;
  logo_url: string | null;
  avg_rating: number;
  review_count: number;
  service_count: number;
  starting_price: number;
  cover_image: string | null;
}

export interface PublicSalonDetail {
  error?: string;
  salon: {
    id: string;
    salon_name: string;
    salon_code: string;
    city: string;
    address: string;
    phone: string;
    open_time: string;
    close_time: string;
    logo_url: string | null;
    payment_info?: SalonPaymentInfo | null;
  };
  services: Array<{
    id: string;
    name: string;
    category: string;
    description: string;
    price: number;
    duration_min: number;
    image_url: string | null;
    popular: boolean;
  }>;
  stylists: Array<{
    id: string;
    name: string;
    speciality: string;
    shift: string;
    photo_url: string | null;
  }>;
  reviews: SalonReview[];
  booked_slots: Array<{
    appointment_date: string;
    time_slot: string;
    stylist_id: string | null;
  }>;
}

export type OwnerTab =
  | 'dashboard'
  | 'clients'
  | 'appointments'
  | 'fees'
  | 'checkin'
  | 'services'
  | 'stylists'
  | 'packages'
  | 'notifications'
  | 'reports'
  | 'subscription'
  | 'settings';
