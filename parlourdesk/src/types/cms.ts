export interface CmsGalleryItem {
  id: string;
  image_url: string;
  caption: string;
  category: string;
  media_type?: 'image' | 'video';
}

export interface CmsInstagramPost {
  id: string;
  url: string;
  caption: string;
}

export interface CmsReviewItem {
  id: string;
  reviewer_name: string;
  rating: number;
  date_label: string;
  review_text: string;
  source: 'Google' | 'Justdial';
  active: boolean;
}

export interface CmsFaqItem {
  q: string;
  a: string;
}

export type CmsFeatureIcon =
  | 'users'
  | 'calendar'
  | 'message'
  | 'qr'
  | 'smartphone'
  | 'chart'
  | 'scissors'
  | 'shield'
  | 'sparkles';

export interface CmsFeatureItem {
  id: string;
  icon: CmsFeatureIcon;
  title: string;
  desc: string;
}

export interface CmsSectionsVisibility {
  gallery: boolean;
  instagram: boolean;
  reviews: boolean;
  saas_features: boolean;
  saas_pricing: boolean;
  faq: boolean;
}

export interface SiteCms {
  brand_name: string;
  brand_tagline: string;
  page_title: string;
  logo_url: string;
  favicon_url: string;
  hero_badge: string;
  hero_headline: string;
  hero_highlight: string;
  hero_subheading: string;
  store_address: string;
  store_phone: string;
  store_display_phone: string;
  store_hours: string;
  maps_url: string;
  google_reviews_url: string;
  google_reviews_count: number;
  justdial_url: string;
  justdial_rating: string;
  justdial_reviews_count: number;
  instagram_handle: string;
  instagram_url: string;
  instagram_bio: string;
  gallery_title: string;
  gallery_subtitle: string;
  gallery_categories: string[];
  gallery: CmsGalleryItem[];
  instagram_posts: CmsInstagramPost[];
  reviews_title: string;
  reviews_subtitle: string;
  reviews: CmsReviewItem[];
  saas_badge: string;
  saas_heading: string;
  saas_subheading: string;
  footer_note: string;
  sections: CmsSectionsVisibility;
  features: CmsFeatureItem[];
  faqs: CmsFaqItem[];
}
