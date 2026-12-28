import { createClient } from '@supabase/supabase-js';
import { STORAGE_BUCKET, SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const code = error.code || '';
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

/**
 * Extracts a clear, human-readable message from ANY error shape —
 * including Supabase PostgREST plain objects ({ message, code, details, hint }),
 * Auth errors, standard Error instances, and strings.
 */
export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!err) return fallback;
  if (typeof err === 'string' && err.trim()) return err.trim();
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object') {
    const e = err as { message?: string; details?: string; hint?: string; code?: string };
    const parts: string[] = [];
    if (e.message && typeof e.message === 'string') parts.push(e.message);
    if (e.hint && typeof e.hint === 'string') parts.push(e.hint);
    else if (e.details && typeof e.details === 'string' && e.details !== e.message) parts.push(e.details);
    if (parts.length > 0) {
      const prefix = e.code ? `[${e.code}] ` : '';
      return `${prefix}${parts.join(' — ')}`;
    }
    if (e.code) return `Database error (${e.code})`;
  }
  return fallback;
}

export async function uploadMediaFile(file: File, folder: string): Promise<string> {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || 'jpg'}`;
  const path = `${folder}/${safeName}`;

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: true,
  });

  if (error) {
    throw new Error(error.message || 'Image upload failed. Please ensure the salon-media bucket exists.');
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
