
import React, { useState, useEffect, useRef } from 'react';
import { ArtPiece, ArtSet, GalleryItem } from '../types';
import { CloseIcon, CopyIcon, CheckIcon, MaximizeIcon, ChevronLeftIcon, ChevronRightIcon, HeartIcon } from './Icons';
import { getOptimizedImageUrl } from '../services/storageService';

interface LightboxProps {
  item: GalleryItem | null; 
  onClose: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  hasNavigation?: boolean;
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
}

const Lightbox: React.FC<LightboxProps> = ({ 
  item, 
  onClose, 
  onNext, 
  onPrev, 
  hasNavigation = false,
  favorites,
  onToggleFavorite
}) => {
  const [copied, setCopied] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  
  // Set Navigation
  const [subIndex, setSubIndex] = useState(0);
  const isSet = item && item.type === 'set';
  
  // Determine the current piece to display (Single or specific item from Set)
  const currentPiece: ArtPiece | null = item 
    ? (isSet ? (item as ArtSet).items[subIndex] : (item as ArtPiece))
    : null;

  // Progressive Loading State
  const [currentSrc, setCurrentSrc] = useState<string>('');
  const lastScrollTime = useRef<number>(0);

  // Reset subIndex when item changes
  useEffect(() => {
    setSubIndex(0);
  }, [item?.id]);

  // Keyboard Navigation
  useEffect(() => {
      if (!currentPiece) return;

      const handleKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'Escape') onClose();
          
          if (e.key === 'ArrowRight') {
             if (isSet && subIndex < (item as ArtSet).items.length - 1) {
                 setSubIndex(prev => prev + 1);
             } else if (onNext) {
                 onNext();
             }
          }
          
          if (e.key === 'ArrowLeft') {
              if (isSet && subIndex > 0) {
                  setSubIndex(prev => prev - 1);
              } else if (onPrev) {
                  onPrev();
              }
          }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPiece, onClose, onNext, onPrev, isSet, subIndex, item]);

  useEffect(() => {
    if (currentPiece) {
      setIsVisible(true);
      document.body.style.overflow = 'hidden';
      
      const lowRes = getOptimizedImageUrl(currentPiece.imageUrl, 'thumbnail');
      setCurrentSrc(lowRes);

      const highRes = getOptimizedImageUrl(currentPiece.imageUrl, 'full');
      const img = new Image();
      img.src = highRes;
      img.onload = () => {
        setCurrentSrc(highRes);
      };
    } else {
      setIsVisible(false);
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [currentPiece]);

  const handleWheel = (e: React.WheelEvent) => {
      // Prioritize Set Scrolling
      const now = Date.now();
      if (now - lastScrollTime.current < 400) return;

      if (Math.abs(e.deltaY) < 20 && Math.abs(e.deltaX) < 20) return;

      if (e.deltaY > 0 || e.deltaX > 0) {
          // Next
          if (isSet && subIndex < (item as ArtSet).items.length - 1) {
             setSubIndex(prev => prev + 1);
             lastScrollTime.current = now;
          } else if (onNext) {
             onNext();
             lastScrollTime.current = now;
          }
      } else {
          // Prev
          if (isSet && subIndex > 0) {
             setSubIndex(prev => prev - 1);
             lastScrollTime.current = now;
          } else if (onPrev) {
             onPrev();
             lastScrollTime.current = now;
          }
      }
  };

  if (!currentPiece || !item) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentPiece.description);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getFormatLabel = (ratio: number) => {
      if (ratio > 1.2) return "Landscape (横构图)";
      if (ratio < 0.8) return "Portrait (竖构图)";
      return "Square (方构图)";
  };

  const getDateString = (timestamp: number) => {
      return new Date(timestamp).toLocaleDateString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
      });
  };

  const isFavorite = currentPiece ? favorites.has(currentPiece.id) : false;

  return (
    <div 
      className={`fixed inset-0 z-[100] bg-white/95 backdrop-blur-md flex items-center justify-center p-4 md:p-8 transition-opacity duration-300 ${isVisible ? 'opacity-100' : 'opacity-0'}`}
      onClick={onClose}
      onWheel={handleWheel}
    >
      {/* Close Button */}
      <button 
        onClick={onClose}
        className="absolute top-4 right-4 z-[110] p-2 text-neutral-400 hover:text-black transition-colors"
      >
        <CloseIcon className="w-8 h-8" />
      </button>

      {/* Global Navigation Buttons (Desktop) */}
      {hasNavigation && (
        <>
            <button 
                onClick={(e) => { e.stopPropagation(); onPrev && onPrev(); }}
                className="hidden md:flex absolute left-8 top-1/2 -translate-y-1/2 z-[110] text-neutral-300 hover:text-black transition-colors p-4 hover:bg-white/50 rounded-full"
                title="Previous Set/Piece"
            >
                <ChevronLeftIcon className="w-8 h-8" />
            </button>
            <button 
                onClick={(e) => { e.stopPropagation(); onNext && onNext(); }}
                className="hidden md:flex absolute right-8 top-1/2 -translate-y-1/2 z-[110] text-neutral-300 hover:text-black transition-colors p-4 hover:bg-white/50 rounded-full"
                title="Next Set/Piece"
            >
                <ChevronRightIcon className="w-8 h-8" />
            </button>
        </>
      )}

      {/* Main Card Container */}
      <div 
        className="bg-white w-full max-w-7xl h-[85vh] md:h-[90vh] shadow-2xl flex flex-col md:flex-row overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* LEFT: Image Area */}
        <div className="relative flex-1 bg-neutral-50 flex items-center justify-center p-4 md:p-12 overflow-hidden group">
            
            {/* Set Navigation (Overlay on Image) */}
            {isSet && (
                <>
                     <button 
                        onClick={(e) => { e.stopPropagation(); subIndex > 0 ? setSubIndex(s => s - 1) : null; }}
                        className={`absolute left-4 top-1/2 -translate-y-1/2 z-20 p-2 bg-white/10 hover:bg-white/30 backdrop-blur rounded-full text-white transition-all opacity-0 group-hover:opacity-100 ${subIndex === 0 ? 'invisible' : ''}`}
                     >
                        <ChevronLeftIcon className="w-6 h-6" />
                     </button>
                     <button 
                        onClick={(e) => { e.stopPropagation(); subIndex < (item as ArtSet).items.length - 1 ? setSubIndex(s => s + 1) : null; }}
                        className={`absolute right-4 top-1/2 -translate-y-1/2 z-20 p-2 bg-white/10 hover:bg-white/30 backdrop-blur rounded-full text-white transition-all opacity-0 group-hover:opacity-100 ${subIndex === (item as ArtSet).items.length - 1 ? 'invisible' : ''}`}
                     >
                        <ChevronRightIcon className="w-6 h-6" />
                     </button>
                     
                     {/* Pagination Dots for Set */}
                     <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-20">
                         {(item as ArtSet).items.map((_, idx) => (
                             <div 
                                key={idx} 
                                className={`h-1.5 rounded-full transition-all cursor-pointer shadow-sm ${idx === subIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'}`}
                                onClick={() => setSubIndex(idx)}
                             />
                         ))}
                     </div>
                </>
            )}

            {/* Image */}
            <img 
              src={currentSrc} 
              alt={currentPiece.title} 
              className="max-w-full max-h-full object-contain transition-transform duration-500"
              referrerPolicy="no-referrer"
            />

            {/* View Original Link */}
            <a 
              href={getOptimizedImageUrl(currentPiece.imageUrl, 'full')} 
              target="_blank" 
              rel="noreferrer"
              className="absolute bottom-6 right-6 bg-white/80 backdrop-blur p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity text-neutral-600 hover:text-black z-30"
              title="查看原图"
            >
              <MaximizeIcon className="w-4 h-4" />
            </a>
        </div>

        {/* RIGHT: Info Panel */}
        <div 
            className="w-full md:w-[400px] lg:w-[450px] bg-white border-l border-neutral-100 flex flex-col h-full"
            onWheel={(e) => e.stopPropagation()}
        >
          <div className="flex-1 overflow-y-auto p-8 md:p-10 custom-scrollbar">
              
              {/* Header */}
              <div className="mb-8">
                  <div className="flex justify-between items-start gap-4 mb-4">
                    <h2 className="text-3xl font-serif font-medium text-neutral-900 leading-tight">
                        {isSet ? `${(item as ArtSet).title} (${subIndex + 1}/${(item as ArtSet).items.length})` : currentPiece.title || "Untitled"}
                    </h2>
                    <button 
                        onClick={(e) => { e.stopPropagation(); onToggleFavorite(currentPiece.id); }}
                        className={`shrink-0 p-2 rounded-full hover:bg-neutral-50 transition-colors ${isFavorite ? 'text-museum-gold' : 'text-neutral-300 hover:text-museum-gold'}`}
                    >
                        <HeartIcon className="w-6 h-6" fill={isFavorite} />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                      {currentPiece.tags.map(tag => (
                          <span key={tag} className="px-2.5 py-1 bg-neutral-100 text-neutral-500 font-serif text-[10px] uppercase tracking-wider rounded-sm">
                              #{tag}
                          </span>
                      ))}
                  </div>
              </div>

              {/* Prompt Section */}
              <div className="mb-8">
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-neutral-100">
                      <span className="text-[10px] font-serif uppercase tracking-[0.2em] text-neutral-400 font-bold">
                          PROMPT
                      </span>
                      <button 
                          onClick={handleCopy}
                          className="text-[10px] font-serif flex items-center gap-1.5 text-museum-accent hover:text-black transition-colors uppercase tracking-wider font-medium"
                      >
                          {copied ? <CheckIcon className="w-3 h-3"/> : <CopyIcon className="w-3 h-3" />}
                          {copied ? "COPIED" : "COPY"}
                      </button>
                  </div>
                  <div className="max-h-[40vh] overflow-y-auto custom-scrollbar pr-2">
                    <p className="text-sm text-neutral-600 font-serif leading-relaxed whitespace-pre-wrap text-justify">
                        {currentPiece.description || "暂无描述"}
                    </p>
                  </div>
              </div>

              {/* Footer Info */}
              <div className="pt-8 mt-4 border-t border-neutral-100 grid grid-cols-2 gap-6">
                 <div>
                     <span className="block text-[9px] font-serif uppercase tracking-[0.2em] text-neutral-400 mb-1.5">Format</span>
                     <span className="text-xs font-serif text-neutral-800">{getFormatLabel(currentPiece.aspectRatio)}</span>
                 </div>
                 <div>
                     <span className="block text-[9px] font-serif uppercase tracking-[0.2em] text-neutral-400 mb-1.5">Date</span>
                     <span className="text-xs font-serif text-neutral-800">{getDateString(currentPiece.createdAt)}</span>
                 </div>
                 <div className="col-span-2">
                     <span className="block text-[9px] font-serif uppercase tracking-[0.2em] text-neutral-400 mb-1.5">Collection</span>
                     <span className="text-xs font-serif text-neutral-800">
                        {currentPiece.curator ? `by. ${currentPiece.curator}` : "by. GAKING GALLERY"}
                     </span>
                 </div>
              </div>
          </div>
      </div>

      </div>
    </div>
  );
};

export default Lightbox;
