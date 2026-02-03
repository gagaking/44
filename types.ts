
export interface ArtPiece {
  id: string;
  type: 'piece';
  imageUrl: string; // Base64 or Blob URL
  description: string;
  tags: string[];
  createdAt: number;
  storagePath: string; // Simulating "gaking-images/画廊"
  title: string; // Display Title (e.g. from 标题描述)
  filename?: string; // Raw Filename (e.g. from 文件名, used for grouping nike&1)
  aspectRatio: number; // width / height
  curator?: string; // The source/author of the table
}

export interface ArtSet {
  id: string;
  type: 'set';
  title: string; // The group name (before &)
  cover: ArtPiece;
  items: ArtPiece[]; // All pieces in this set
}

// Union type for the grid
export type GalleryItem = ArtPiece | ArtSet;

export interface FilterState {
  search: string;
  tags: string[];
}

export enum TagCategory {
  STYLE = 'Style',
  MEDIUM = 'Medium',
  MOOD = 'Mood',
  COLOR = 'Color',
  SUBJECT = 'Subject',
  CUSTOM = 'Custom'
}

export interface AIAnalysisResult {
  description: string;
  tags: string[];
  title: string;
}
