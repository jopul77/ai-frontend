/**
 * Nomi di cookie condivisi fra server e client del modulo YouTube admin.
 *
 * <p>Estratto in file separato (no import di {@code next/headers}) cosi'
 * il client component {@code YouTubeSettingsClient} puo' fare
 * {@code document.cookie = `${COOKIE_NAMES.X}=...`} senza tirare dentro
 * la API server-only {@link cookies}. Pre-fix questi simboli vivevano
 * in {@code youtube-admin-settings.ts} insieme alle util server-side,
 * e il build Next.js falliva con
 * "You're importing a component that needs next/headers".</p>
 */

export const COOKIE_NAMES = {
  channelOverride: "yt_channel_id_override",
  excludedVideos: "yt_excluded_videos",
} as const;
