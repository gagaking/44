
import React, { useState, useEffect, useRef } from 'react';
import { ArtPiece, ArtSet, GalleryItem } from '../types';
import { CopyIcon, CheckIcon, HeartIcon, ImageOffIcon } from './Icons';
import { getOptimizedImageUrl } from '../services/storageService';
import { motion } from 'framer-motion';

interface ArtCardProps {
  item: GalleryItem; // Changed from piece to item (can be set or single)
  onClick: (item: GalleryItem) => void;
  priority?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (e: React.MouseEvent) => void;
  className?: string;
  
  // Selection Props
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
}

const ArtCard: React.FC<ArtCardProps> = ({ 
  item, 
  onClick, 
  priority = false,
  isFavorite = false,
  onToggleFavorite,
  className = "",
  isSelectionMode = false,
  isSelected = false,
  onToggleSelect
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isInView, setIsInView] = useState(priority); // If priority, load immediately
  const cardRef = useRef<HTMLDivElement>(null);

  // Type Guards and Data Extraction
  const isSet = item.type === 'set';
  const displayPiece = isSet ? (item as ArtSet).cover : (item as ArtPiece);
  const displayTitle = isSet ? (item as ArtSet).title : (item as ArtPiece).title;
  const countLabel = isSet ? `${(item as ArtSet).items.length} 张` : '';

  // Image URLs
  const thumbUrl = getOptimizedImageUrl(displayPiece.imageUrl, 'thumbnail');
  const fullUrl = getOptimizedImageUrl(displayPiece.imageUrl, 'full');
  const tinyUrl = getOptimizedImageUrl(displayPiece.imageUrl, 'tiny');

  // State for image source to allow fallback
  const [imgSrc, setImgSrc] = useState<string>(thumbUrl);

  useEffect(() => {
      // Reset state when the item/imageUrl changes
      setImgSrc(thumbUrl);
      setHasError(false);
      setIsLoaded(false);
  }, [thumbUrl]);

  useEffect(() => {
      if (priority) return; // Skip observer if priority

      const observer = new IntersectionObserver((entries) => {
          if (entries[0].isIntersecting) {
              setIsInView(true);
              if (cardRef.current) observer.unobserve(cardRef.current);
          }
      }, { rootMargin: '200px' }); // Load when item is 200px away from viewport

      if (cardRef.current) {
          observer.observe(cardRef.current);
      }

      return () => {
          if (cardRef.current) observer.unobserve(cardRef.current);
      };
  }, [priority]);

  const handleImageLoad = () => {
      setIsLoaded(true);
  };

  const handleImageError = () => {
      // If we are currently trying to load the thumbnail and it fails,
      // try to fallback to the full URL (which might be a direct lh3 link or original link)
      if (imgSrc === thumbUrl && thumbUrl !== fullUrl) {
          console.warn(`Thumbnail failed for ${displayTitle}, trying full resolution...`);
          setImgSrc(fullUrl);
      } else {
          // If we are already on full url or they are same, then it is a hard error
          setIsLoaded(true); 
          setHasError(true); 
      }
  };

  const handleCopy = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (displayPiece.description) {
          navigator.clipboard.writeText(displayPiece.description);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
      }
  };

  const handleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleFavorite) onToggleFavorite(e);
  };

  const handleCardClick = (e: React.MouseEvent) => {
      if (isSelectionMode && onToggleSelect) {
          e.stopPropagation(); // prevent default nav
          onToggleSelect(item.id);
      } else {
          onClick(item);
      }
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={`relative group cursor-pointer break-inside-avoid ${className}`}
      onClick={handleCardClick}
      ref={cardRef}
    >
      <div className="relative w-full">
          
          {/* Stack Effect for Sets */}
          {isSet && (
             <>
                <div className="absolute top-[-6px] left-[4px] right-[4px] bottom-2 bg-neutral-200 border border-neutral-300 z-0"></div>
                <div className="absolute top-[-3px] left-[2px] right-[2px] bottom-1 bg-neutral-100 border border-neutral-200 z-0"></div>
             </>
          )}

          {/* 
            Container with Smart Aspect Ratio
          */}
          <div 
            className={`relative bg-neutral-100 overflow-hidden shadow-sm hover:shadow-wall-hover transition-all duration-300 z-10 
            ${isSelected ? 'ring-2 ring-museum-accent ring-offset-2' : ''}`}
            style={{ aspectRatio: displayPiece.aspectRatio || 0.75 }}
          >
              
              {/* Selection Checkbox Overlay */}
              {isSelectionMode && (
                  <div className={`absolute top-2 right-2 z-40 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors shadow-sm ${isSelected ? 'bg-museum-accent border-museum-accent' : 'bg-white/50 border-white backdrop-blur-sm'}`}>
                      {isSelected && <CheckIcon className="w-3.5 h-3.5 text-white" />}
                  </div>
              )}

              {/* Blurred Placeholder (Tiny Image) - Visible until High-Res loads */}
              {!hasError && tinyUrl && (
                  <img 
                      src={tinyUrl}
                      alt=""
                      className={`absolute inset-0 w-full h-full object-cover filter blur-xl scale-110 transition-opacity duration-1000 ${isLoaded ? 'opacity-0' : 'opacity-100'}`}
                      aria-hidden="true"
                      onError={(e) => e.currentTarget.style.display = 'none'} // Hide if placeholder fails
                  />
              )}

              {/* Error State Fallback */}
              {hasError && (
                 <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-100 text-neutral-300 z-0">
                     <ImageOffIcon className="w-8 h-8 mb-2 opacity-50" />
                     <span className="text-[10px] font-serif uppercase tracking-wider opacity-50">Invalid Image</span>
                 </div>
              )}

              {/* Main Image - Lazy Loaded via IntersectionObserver */}
              {!hasError && isInView && (
                  <img 
                    src={imgSrc} 
                    alt={displayTitle || "Artwork"} 
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out will-change-transform
                      ${isLoaded ? 'opacity-100 scale-100 group-hover:scale-105' : 'opacity-0 scale-105'}`}
                    referrerPolicy="no-referrer"
                    onLoad={handleImageLoad}
                    onError={handleImageError}
                  />
              )}
              
              {/* Set Indicator Badge */}
              {isSet && (
                  <div className="absolute top-2 left-2 z-30 bg-black/70 backdrop-blur-sm text-white text-[10px] px-2 py-0.5 font-serif tracking-widest rounded-sm border border-white/10">
                      SET · {countLabel}
                  </div>
              )}

              {/* Dark Overlay Gradient (Bottom Up) */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20 pointer-events-none" />

              {/* Action Overlay */}
              <div className="absolute inset-0 z-30 flex flex-col justify-between p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  
                  {/* Top Right: Favorite */}
                  {!isSelectionMode && (
                    <div className="self-end transform translate-y-[-10px] group-hover:translate-y-0 transition-transform duration-300">
                        {onToggleFavorite && (
                        <button 
                            onClick={handleFavorite}
                            className={`p-2 rounded-full backdrop-blur-sm bg-white/10 hover:bg-white/20 transition-all ${isFavorite ? 'text-museum-gold' : 'text-white hover:text-museum-gold'}`}
                            title={isFavorite ? "取消收藏" : "加入收藏"}
                        >
                            <HeartIcon className="w-5 h-5" fill={isFavorite} />
                        </button>
                        )}
                    </div>
                  )}

                  {/* Bottom Content */}
                  <div className="transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300 delay-75 mt-auto">
                      <h3 className="text-white font-serif text-lg tracking-wide mb-3 line-clamp-1">
                          {isSet ? <span className="text-museum-gold mr-1">✦</span> : ''}
                          {displayTitle || "无题"}
                      </h3>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                            {displayPiece.tags.slice(0, 3).map(tag => (
                            <span key={tag} className="text-[10px] text-center text-white/90 border border-white/30 px-3 py-1 truncate rounded-sm">
                                {tag}
                            </span>
                            ))}
                        </div>
                        {!isSelectionMode && (
                            <button 
                                onClick={handleCopy} 
                                className="text-white/80 hover:text-white text-xs font-serif tracking-widest transition-colors flex items-center gap-2"
                            >
                                {copied ? <CheckIcon className="w-4 h-4" /> : <CopyIcon className="w-4 h-4" />}
                                {copied ? "COPIED" : "COPY"}
                            </button>
                        )}
                      </div>
                  </div>
              </div>
          </div>
      </div>
    </motion.div>
  );
};

export default React.memo(ArtCard);
