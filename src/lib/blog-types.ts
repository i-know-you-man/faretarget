export type BlogStatus = "draft" | "pending_review" | "approved" | "published" | "archived";

export type BlogCategory = "guides" | "airport-compare" | "deals-tips" | "news";

export interface BlogFaqItem {
  question: string;
  answer: string;
}

export interface BlogReferenceItem {
  title: string;
  url: string;
}

export type InfographicTemplate =
  | "airport_compare"
  | "fare_comparison"
  | "booking_checklist";

export interface InfographicCompareColumn {
  badge: string;
  title: string;
  subtitle: string;
  priceTag: string;
  accentColor: "blue" | "emerald" | "coral";
  points: string[];
}

export interface InfographicFareBar {
  label: string;
  sublabel: string;
  priceThb: number;
  highlight?: boolean;
}

export interface InfographicChecklistStep {
  title: string;
  detail: string;
}

export interface InfographicSpec {
  template: InfographicTemplate;
  eyebrow: string;
  title: string;
  subtitle: string;
  altText: string;
  verdictLabel: string;
  footerNote?: string;
  leftColumn?: InfographicCompareColumn;
  rightColumn?: InfographicCompareColumn;
  bars?: InfographicFareBar[];
  steps?: InfographicChecklistStep[];
}

export interface BlogPost {
  id: string;
  slug: string;
  status: BlogStatus;
  lang: "th" | "en";
  translation_group_id?: string | null;
  h1: string;
  meta_title: string;
  meta_description: string;
  excerpt: string;
  cover_image_url: string;
  cover_image_alt: string;
  category: BlogCategory | string;
  tags: string[];
  content_markdown: string;
  faqs_json: BlogFaqItem[];
  references_json: BlogReferenceItem[];
  infographic_json?: InfographicSpec | null;
  cta_origin: string;
  cta_dest: string;
  cta_label: string;
  ai_generated: boolean;
  ai_provider?: string;
  admin_notes: string;
  author_name: string;
  reading_minutes: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlogSeoAudit {
  hasH1: boolean;
  hasSlug: boolean;
  hasMetaTitle: boolean;
  metaDescriptionLength: number;
  metaDescriptionOk: boolean;
  h2Count: number;
  hasMinH2: boolean;
  hasCoverImage: boolean;
  hasCoverAlt: boolean;
  inlineImageCount: number;
  missingInlineAltCount: number;
  hasTags: boolean;
  hasReferences: boolean;
  canPublish: boolean;
  errors: string[];
  warnings: string[];
}

export interface UpsertBlogPostInput {
  id?: string;
  slug: string;
  status?: BlogStatus;
  lang?: "th" | "en";
  translation_group_id?: string | null;
  h1: string;
  meta_title?: string;
  meta_description?: string;
  excerpt?: string;
  cover_image_url?: string;
  cover_image_alt?: string;
  category?: string;
  tags?: string[];
  content_markdown: string;
  faqs_json?: BlogFaqItem[];
  references_json?: BlogReferenceItem[];
  infographic_json?: InfographicSpec | null;
  cta_origin?: string;
  cta_dest?: string;
  cta_label?: string;
  ai_generated?: boolean;
  ai_provider?: string;
  admin_notes?: string;
  author_name?: string;
  reading_minutes?: number;
  published_at?: string | null;
}

export type TopicQueueStatus = "queued" | "running" | "completed" | "failed";

export interface BlogTopicQueueItem {
  id: string;
  topic: string;
  target_slug: string;
  lang?: "th" | "en";
  translation_group_id?: string | null;
  category: BlogCategory | string;
  origin: string;
  dest: string;
  reference_urls: string[];
  extra_instructions: string;
  priority: number;
  status: TopicQueueStatus;
  generate_infographic: boolean;
  generate_ai_cover: boolean;
  generated_post_id: string | null;
  ai_provider: string;
  error_message: string;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpsertTopicQueueInput {
  id?: string;
  topic: string;
  target_slug?: string;
  lang?: "th" | "en";
  translation_group_id?: string | null;
  category?: string;
  origin?: string;
  dest?: string;
  reference_urls?: string[];
  extra_instructions?: string;
  priority?: number;
  status?: TopicQueueStatus;
  generate_infographic?: boolean;
  generate_ai_cover?: boolean;
  generated_post_id?: string | null;
  ai_provider?: string;
  error_message?: string;
  last_run_at?: string | null;
}
