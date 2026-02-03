
import React, { useRef, useEffect, useState } from 'react';
import { ArtPiece } from '../types';
import { MaximizeIcon, CopyIcon, CheckIcon, ImageOffIcon } from './Icons';
import { getOptimizedImageUrl } from '../services/storageService';

interface PosterWallProps {
  pieces: ArtPiece[];
  onSelect: (piece: ArtPiece) => void;
  hasMore: boolean;
  onLoadMore: () => void;
}

const PosterCard: React.FC<{ piece: ArtPiece; onSelect: (p: ArtPiece) => void }> = ({ piece, onSelect }) => {
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [hasError, setHasError] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isInView, setIsInView] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);

    const fullUrl = getOptimizedImageUrl(piece.imageUrl, 'full');
    const tinyUrl = getOptimizedImageUrl(piece.imageUrl, 'tiny');

    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) {
                setIsInView(true);
                if (cardRef.current) observer.unobserve(cardRef.current);
            }
        }, { rootMargin: '200px' });

        if (cardRef.current) {
            observer.observe(cardRef.current);
        }

        return () => {
            if (cardRef.current) observer.unobserve(cardRef.current);
        };
    }, []);

    const handleCopy = (e: React.MouseEvent, text: string, id: string) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    return (
        <div 
            ref={cardRef}
            className="inline-block h-[70vh] md:h-[80vh] mr-12 md:mr-24 relative group shrink-0 transition-transform duration-500 hover:scale-[1.02] perspective-1000 bg-neutral-800"
            style={{ aspectRatio: piece.aspectRatio || 0.7 }}
            onClick={() => onSelect(piece)}
        >
            {/* Reflection Effect */}
            <div className="absolute -bottom-8 left-0 right-0 h-24 bg-gradient-to-b from-neutral-800/50 to-transparent opacity-30 transform scale-y-[-1] pointer-events-none blur-sm"></div>

            {/* Blurred Placeholder (Tiny) */}
            {!hasError && tinyUrl && (
                <img
                    src={tinyUrl}
                    alt=""
                    className={`absolute inset-0 w-full h-full object-cover filter blur-xl scale-105 transition-opacity duration-1000 ${isLoaded ? 'opacity-0' : 'opacity-100'}`}
                />
            )}

            {/* Image - Optimized & Lazy */}
            {hasError ? (
                <div className="absolute inset-0 h-full w-full flex flex-col items-center justify-center bg-neutral-800 text-neutral-600 border border-neutral-700">
                    <ImageOffIcon className="w-12 h-12 mb-2" />
                    <span className="text-xs font-serif uppercase tracking-widest">Image Unavailable</span>
                </div>
            ) : (
                isInView && (
                    <img 
                        src={fullUrl} 
                        alt={piece.title} 
                        className={`absolute inset-0 h-full w-full object-cover shadow-[0_30px_60px_rgba(0,0,0,0.5)] transition-opacity duration-700 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
                        referrerPolicy="no-referrer"
                        onLoad={() => setIsLoaded(true)}
                        onError={() => setHasError(true)}
                    />
                )
            )}

            {/* Cinematic Overlay (Always hidden until hover, minimal) */}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex flex-col justify-end p-8 md:p-12 whitespace-normal z-10">
                <div className="transform translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                <h3 className="text-white font-serif text-3xl md:text-4xl mb-2 tracking-wide">{piece.title}</h3>
                <p className="text-neutral-300 text-xs md:text-sm font-serif line-clamp-2 mb-6 max-w-md leading-relaxed">
                    {piece.description}
                </p>
                
                <div className="flex items-center gap-6">
                    <button 
                        onClick={(e) => handleCopy(e, piece.description, piece.id)}
                        className="text-[10px] text-white tracking-[0.2em] uppercase hover:text-museum-accent transition-colors flex items-center gap-2"
                    >
                        {copiedId === piece.id ? <CheckIcon className="w-3 h-3" /> : <CopyIcon className="w-3 h-3" />}
                        {copiedId === piece.id ? 'COPIED' : 'COPY PROMPT'}
                    </button>
                    <div className="h-px w-8 bg-white/20"></div>
                    <span className="text-[10px] text-white/50 tracking-widest uppercase">
                        #{piece.tags[0] || 'ART'}
                    </span>
                </div>
                </div>
            </div>
        </div>
    );
}

const PosterWall: React.FC<PosterWallProps> = ({ pieces, onSelect, hasMore, onLoadMore }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Horizontal infinite scroll listener
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleScroll = () => {
        // Check if scrolled near the right end
        if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 400) {
            if (hasMore) {
                onLoadMore();
            }
        }
    };

    el.addEventListener('scroll', handleScroll);
    return () => el.removeEventListener('scroll', handleScroll);
  }, [hasMore, onLoadMore]);

  // Allow mouse wheel to scroll horizontally
  const handleWheel = (e: React.WheelEvent) => {
      if (scrollRef.current) {
          scrollRef.current.scrollLeft += e.deltaY;
      }
  };

  return (
    <div 
        ref={scrollRef}
        onWheel={handleWheel}
        className="fixed inset-0 top-24 z-10 bg-neutral-900 overflow-x-auto overflow-y-hidden whitespace-nowrap scrollbar-hide flex items-center px-12 md:px-24 pb-12"
    >
      {pieces.map((piece) => (
          <PosterCard key={piece.id} piece={piece} onSelect={onSelect} />
      ))}
      
      {hasMore && (
          <div className="inline-flex h-full items-center justify-center px-24 text-neutral-600">
              <div className="text-xs tracking-[0.3em] uppercase animate-pulse">Loading Collection...</div>
          </div>
      )}
      <div className="w-24 shrink-0 h-full"></div> {/* Spacer */}
    </div>
  );
};

export default PosterWall;
