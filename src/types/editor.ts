export type Locale = 'ar' | 'en';

export type WorkspaceTab = 'home' | 'editor' | 'media' | 'captions' | 'ai' | 'export';

export type InspectorTab = 'color' | 'motion' | 'composite' | 'audio' | 'scopes';

export type ScopeMode = 'histogram' | 'waveform' | 'parade';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5';

export type SafeZoneMode = 'none' | 'reels' | 'tiktok' | 'shorts' | 'broadcast';

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'hard-light'
  | 'soft-light'
  | 'difference';

export type TransitionType =
  | 'none'
  // Cinema & Light
  | 'crossfade'
  | 'dip-black'
  | 'dip-white'
  | 'light-leak'
  | 'film-burn'
  | 'cinema-bars'
  | 'cinema-bars-v'
  | 'lens-blur'
  | 'camera-flash'
  | 'golden-fade'
  | 'flash-burst'
  // Dynamic Camera & Motion
  | 'zoom-in'
  | 'zoom-out'
  | 'whip-zoom-in'
  | 'whip-zoom-out'
  | 'slide-left'
  | 'slide-right'
  | 'whip-right'
  | 'whip-left'
  | 'whip-up'
  | 'whip-down'
  | 'spin-cw'
  | 'spin-3d'
  | 'impact-shake'
  | 'motion-blur'
  // Glitch & Digital
  | 'glitch'
  | 'rgb-split'
  | 'cyber-slice'
  | 'pixelate'
  | 'vhs-scanline'
  | 'mirror-kaleido'
  // Shapes & Splits
  | 'wipe-right'
  | 'wipe-left'
  | 'wipe-up'
  | 'wipe-down'
  | 'split-h'
  | 'split-v'
  | 'iris-circle'
  | 'diamond-wipe'
  | 'venetian-blinds'
  | 'page-flip-3d'
  // Warp & Optics
  | 'ripple'
  | 'fisheye-warp'
  | 'swirl-vortex'
  | 'elastic-stretch';

export type SpeedRampId =
  | 'normal'
  | 'slow-mo'
  | 'hyper'
  | 'flash-in'
  | 'hero-slow'
  | 'ease-out'
  | 'montage';

export type CaptionStyleId =
  | 'word-pop'
  | 'editorial-news'
  | 'bold-pop'
  | 'neon-green'
  | 'modern-pill'
  | 'white-pill'
  | 'neon-glow'
  | 'luxury-gold'
  | 'breaking-red'
  | 'cyan-glow'
  | 'cinema'
  | 'bold-stroke'
  | 'fire-gradient'
  | 'frosted-glass'
  | 'lower-third'
  | 'minimal';

export type TextTemplateCategoryId =
  | 'all'
  | 'captions'
  | 'titles'
  | 'social'
  | 'neon'
  | 'minimal';

export type TextAnimationId =
  | 'none'
  | 'elastic-pop'
  | 'smooth-slide-up'
  | 'word-reveal'
  | 'blur-flash'
  | 'dynamic-expand'
  | 'news-ticker'
  | 'neon-pulse'
  | 'impact-shake'
  | 'typewriter'
  | 'bounce'
  | 'fade'
  | 'slide-right'
  | 'slide-left'
  | 'slide-up'
  | 'slide-down'
  | 'pop'
  | 'wave'
  | 'zoom-in'
  | 'zoom-out'
  | 'flip'
  | 'swing'
  | 'glitch'
  | 'blur-in';

export type CaptionSfxType =
  | 'none'
  | 'soft-pop'
  | 'bubble-pop'
  | 'whoosh'
  | 'click'
  | 'swoosh'
  | 'ding'
  | 'typewriter'
  | 'sub-thump';

export interface CaptionSfxSettings {
  enabled: boolean;
  type: CaptionSfxType;
  volume: number; // 0 to 1.5
  trigger: 'line' | 'word';
}

export type SfxCategoryId =
  | 'all'
  | 'whoosh'
  | 'riser'
  | 'hit'
  | 'pop'
  | 'click'
  | 'alert'
  | 'camera'
  | 'comedy';

export interface TimelineSfxEvent {
  id: string;
  sfxId: string;
  name: string;
  start: number; // timeline start time in seconds
  duration: number; // duration in seconds
  volume: number; // 0 to 1.5
  kind?: 'manual' | 'transition';
  cutTime?: number; // exact clip boundary time when applied to a transition cut
}

export type MotionTemplateCategoryId =
  | 'all'
  | 'titles'
  | 'social'
  | 'callouts'
  | 'stickers'
  | 'numbers'
  | 'lists'
  | 'chats';

export type MotionTemplateId =
  | 'word-by-word'
  | 'marker-word'
  | 'chapter-start'
  | 'stamp-badge'
  | 'full-title-card'
  | 'follow-button'
  | 'number-counter'
  | 'check-list'
  | 'chat-bubble';

export interface MotionGraphicItem {
  id: string;
  templateId: MotionTemplateId;
  text: string;
  subText?: string; // secondary line / handle / label / chapter #
  extraLines?: string[]; // e.g., 3 checklist items
  accentColor: string;
  start: number;
  duration: number;
  sfxId?: CaptionSfxType;
}

export type MediaKind = 'image' | 'video' | 'audio';

export interface ColorGrade {
  exposure: number; // -100 to 100
  contrast: number; // -100 to 100
  highlights: number; // -100 to 100
  shadows: number; // -100 to 100
  saturation: number; // -100 to 100
  temperature: number; // -100 to 100
  tint: number; // -100 to 100
  fade: number; // 0 to 100
  vignette: number; // 0 to 100
  grain: number; // 0 to 100
  sharpen: number; // 0 to 100
  lutId: string;
}

export interface ChromaKeySettings {
  enabled: boolean;
  color: string; // hex #RRGGBB
  tolerance: number; // 0 to 100
  softness: number; // 0 to 100
  spill: number; // 0 to 100
  backdropColor: string;
}

export type MotionEffectId =
  | 'none'
  | 'zoom-in'
  | 'zoom-out'
  | 'punch-zoom'
  | 'pan-left'
  | 'pan-right'
  | 'handheld';

export interface MotionSettings {
  scaleStart: number; // 0.5 to 2.2
  scaleEnd: number;
  panXStart: number; // -40 to 40 (%)
  panYStart: number;
  panXEnd: number;
  panYEnd: number;
  rotation: number; // -180 to 180 deg
  fitMode: 'cover' | 'contain';
  speed: number; // 0.25 to 4
  speedRamp: SpeedRampId;
  motionEffect?: MotionEffectId;
  motionIntensity?: number; // 0.4 to 1.6 (default 1.0)
}

export type ColorFilterId =
  | 'natural'
  | 'cinematic'
  | 'warm'
  | 'vibrant'
  | 'dramatic'
  | 'cool'
  | 'vintage'
  | 'luxury-gold'
  | 'bw';

export interface VideoClip {
  id: string;
  assetId: string;
  mediaId?: string; // persistent key in projectMediaStore
  sourceUrl?: string; // preserved master blob/source URL in projectMediaStore
  name: string;
  kind: 'image' | 'video';
  src: string;
  start: number; // timeline start in seconds
  duration: number; // timeline duration in seconds
  sourceIn: number; // trim offset in source media
  sourceDuration: number; // original media duration
  opacity: number; // 0 to 1
  blendMode: BlendMode;
  transitionIn: TransitionType;
  transitionDuration: number; // 0.2 to 2.0
  grade: ColorGrade;
  colorFilter?: ColorFilterId; // Active fast cinematic filter preset (preview + export)
  chromaKey: ChromaKeySettings;
  motion: MotionSettings;
  volume: number; // 0 to 1
  muted: boolean;
  track?: 1 | 2; // 1 = primary video track, 2 = overlay / B-roll track
}

export interface AudioTrackState {
  id: string;
  name: string;
  src: string | null; // null when using generated ambient pulse
  isAmbientSynth: boolean;
  start: number;
  duration: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  muted: boolean;
  peaks: number[]; // normalized 0..1 waveform bars
}

export interface CaptionItem {
  id: string;
  text: string;
  start: number;
  end: number;
  style: CaptionStyleId;
  templateId?: CaptionStyleId; // optional per-caption template override
  sfxId?: CaptionSfxType; // optional per-caption SFX override ('none' silences this line)
  positionX?: number; // 8 to 92 (% of width, defaults to 50 center)
  positionY: number; // 10 to 92 (%)
  fontScale: number; // 0.7 to 1.6
  color: string;
  highlightColor?: string; // pill / neon glow accent color
  textTemplateId?: string; // optional preset id from the 32 Arabic text templates library
  animationId?: TextAnimationId; // optional entry/exit animation preset
  animationSpeed?: number; // animation speed multiplier (0.4 to 2.5, default 1)
  fontFamily?: string; // optional Arabic webfont family name
}

export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  kind: 'manual' | 'beat' | 'silence';
}

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  src: string;
  duration: number;
  width?: number;
  height?: number;
  thumbnail?: string;
  isSample?: boolean;
  isBlob?: boolean;
}

export interface ProjectSnapshot {
  id: string;
  name: string;
  savedAt: string;
  project: ProjectState;
}

export interface FloatingPipCard {
  id: string;
  imageUrl: string;
  mediaId?: string;
  name: string;
  start: number;
  end: number;
  borderRadius?: number; // px relative to 720p ref, default 22 (rounded-2xl look)
}

export interface SpeakerLowerThird {
  enabled: boolean;
  name: string;
  role?: string;
  start: number;
  end: number;
}

export interface ProjectState {
  id?: string;
  title: string;
  aspectRatio: AspectRatio;
  safeZone: SafeZoneMode;
  fps: number;
  clips: VideoClip[];
  captions: CaptionItem[];
  audio: AudioTrackState;
  audio2?: AudioTrackState | null;
  primaryAudioVisible?: boolean;
  secondaryVideoEnabled?: boolean;
  secondaryVideoVisible?: boolean;
  captionSfx?: CaptionSfxSettings;
  wordPopAutoZoom?: boolean;
  editorialSlowZoom?: boolean;
  editorialDucking?: boolean;
  floatingCards?: FloatingPipCard[];
  speakerBadge?: SpeakerLowerThird;
  sfxEvents?: TimelineSfxEvent[];
  motionGraphics?: MotionGraphicItem[];
  markers: TimelineMarker[];
}

export interface ScopeStats {
  avgLuma: number;
  minLuma: number;
  maxLuma: number;
  clippedShadowsPct: number;
  clippedHighlightsPct: number;
}

export interface SilenceRegion {
  start: number;
  end: number;
}
