export interface HistoryItem {
  id: string;
  prompt: string;
  videoUrl: string | null;
  thumbnailUrl?: string; // Derived from reference image or first frame
  status: 'pending' | 'processing' | 'success' | 'error';
  timestamp: number;
  model: string;
}

export interface GenerationConfig {
  model: string;
  resolution: '720p' | '1080p';
  aspectRatio: '16:9' | '9:16';
  duration: '10s' | '15s' | '25s';
  count: number;
}

export type VeoModel = 'veo-3.1-fast-generate-preview' | 'veo-3.1-generate-preview';