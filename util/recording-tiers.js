/**
 * Max length picks the recording quality, so a file never grows past its tier's size.
 * Audio is Opus; video sizes include 32 kbps of Opus audio. audioKHz is the sound range Opus keeps
 * at that bitrate (for labels only: the browser does not let us set it).
 *
 * | Max length | Audio            | Largest audio | Video            | Largest video |
 * |------------|------------------|---------------|------------------|---------------|
 * | 5 min      | 64 kbps (48 kHz) | 2.4 MB        | 720p, 1.5 Mbps   | ~57 MB        |
 * | 15 min     | 32 kbps (48 kHz) | 3.6 MB        | 720p, 1 Mbps     | ~116 MB       |
 * | 30 min     | 24 kbps (24 kHz) | 5.4 MB        | 480p, 600 kbps   | ~142 MB       |
 * | 60 min     | 16 kbps (16 kHz) | 7.2 MB        | 360p, 350 kbps   | ~172 MB       |
 */
export const RECORDING_TIERS = [
  { maxSeconds: 5 * 60, audioBitsPerSecond: 64000, audioKHz: 48, videoWidth: 1280, videoHeight: 720, videoBitsPerSecond: 1500000 },
  { maxSeconds: 15 * 60, audioBitsPerSecond: 32000, audioKHz: 48, videoWidth: 1280, videoHeight: 720, videoBitsPerSecond: 1000000 },
  { maxSeconds: 30 * 60, audioBitsPerSecond: 24000, audioKHz: 24, videoWidth: 854, videoHeight: 480, videoBitsPerSecond: 600000 },
  { maxSeconds: 60 * 60, audioBitsPerSecond: 16000, audioKHz: 16, videoWidth: 640, videoHeight: 360, videoBitsPerSecond: 350000 },
];

export const DEFAULT_MAX_SECONDS = 5 * 60;
export const BACKGROUND_MAX_SECONDS = 60 * 60;
export const VIDEO_AUDIO_BITS_PER_SECOND = 32000;

/** The tier for a max length in seconds: the smallest tier that holds it, never past 60 min. */
export function recordingTier(maxSeconds) {
  return RECORDING_TIERS.find(tier => maxSeconds <= tier.maxSeconds) || RECORDING_TIERS[RECORDING_TIERS.length - 1];
}
