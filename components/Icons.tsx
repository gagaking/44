
import React from 'react';
import { Upload, X, Search, Copy, Check, Filter, Image as ImageIcon, ImageOff, Loader2, Maximize2, ZoomIn, ChevronDown, LayoutGrid, Film, ChevronLeft, ChevronRight, PieChart } from 'lucide-react';

export const UploadIcon = ({ className }: { className?: string }) => <Upload className={className} />;
export const CloseIcon = ({ className }: { className?: string }) => <X className={className} />;
export const SearchIcon = ({ className }: { className?: string }) => <Search className={className} />;
export const CopyIcon = ({ className }: { className?: string }) => <Copy className={className} />;
export const CheckIcon = ({ className }: { className?: string }) => <Check className={className} />;
export const FilterIcon = ({ className }: { className?: string }) => <Filter className={className} />;
export const ImageIconIcon = ({ className }: { className?: string }) => <ImageIcon className={className} />;
export const ImageOffIcon = ({ className }: { className?: string }) => <ImageOff className={className} />;
export const LoaderIcon = ({ className }: { className?: string }) => <Loader2 className={className} />;
export const MaximizeIcon = ({ className }: { className?: string }) => <Maximize2 className={className} />;
export const ZoomInIcon = ({ className }: { className?: string }) => <ZoomIn className={className} />;
export const ChevronDownIcon = ({ className }: { className?: string }) => <ChevronDown className={className} />;
export const LayoutGridIcon = ({ className }: { className?: string }) => <LayoutGrid className={className} />;
export const FilmIcon = ({ className }: { className?: string }) => <Film className={className} />;
export const ChevronLeftIcon = ({ className }: { className?: string }) => <ChevronLeft className={className} />;
export const ChevronRightIcon = ({ className }: { className?: string }) => <ChevronRight className={className} />;
export const PieChartIcon = ({ className }: { className?: string }) => <PieChart className={className} />;

export const HeartIcon = ({ className, fill }: { className?: string, fill?: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill={fill ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
);
