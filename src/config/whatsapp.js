/**
 * Business WhatsApp configuration for the portfolio lead generation form.
 *
 * Set your business WhatsApp number in international format with country code
 * and digits only (no "+", spaces, or dashes), e.g. "919811122233".
 * You can also set VITE_BUSINESS_WHATSAPP_NUMBER in your .env file.
 */
export const BUSINESS_WHATSAPP_NUMBER =
  (import.meta.env?.VITE_BUSINESS_WHATSAPP_NUMBER ?? '').trim();
