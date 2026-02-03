
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import Header from './components/Header';
import ArtCard from './components/ArtCard';
import Lightbox from './components/Lightbox';
import PosterWall from './components/PosterWall';
import { fetchGalleryData } from './services/storageService';
import { ArtPiece, ArtSet, GalleryItem } from './types';
import { FilterIcon, LoaderIcon, HeartIcon, PieChartIcon } from './components/Icons';
import { GOOGLE_SHEET_CSV_URL, CURATOR_LINKS } from './config';
import Fuse from 'fuse.js';
import { AnimatePresence } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import LandingPage from './components/LandingPage';
import DataVisualizationModal from './components/DataVisualizationModal';
import Papa from 'papaparse';

// Constants for Infinite Scroll
const INITIAL_BATCH_SIZE = 32; 
const LOAD_MORE_BATCH_SIZE = 24; 
const CACHE_TTL = 1000 * 60 * 60; // 1 hour cache duration

// Debounce Hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  return debouncedValue;
}

// Helper component for sidebar sections
const FilterSection: React.FC<{ title: string; tags: string[]; activeTags: string[]; onToggle: (tag: string) => void; }> = ({ title, tags, activeTags, onToggle }) => (
  <div className="mb-6">
    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400 mb-3">{title}</h3>
    <div className="flex flex-col items-start gap-y-1">
      {tags.map(tag => (
        <button
          key={tag}
          onClick={() => onToggle(tag)}
          className={`py-1 text-xs font-serif transition-colors duration-200 text-left ${
            activeTags.includes(tag)
              ? 'text-black font-semibold'
              : 'text-neutral-500 hover:text-black'
          }`}
        >
          {tag}
        </button>
      ))}
    </div>
  </div>
);

// Grouping Function for "Set" Logic
const groupArtPieces = (pieces: ArtPiece[]): GalleryItem[] => {
    const groups: { [key: string]: ArtPiece[] } = {};
    const singles: ArtPiece[] = [];

    // 1. Identification
    pieces.forEach(p => {
        // Prioritize 'filename' for grouping (e.g. nike&1)
        // Fallback to title if filename is missing (legacy)
        const groupingStr = p.filename || p.title;

        if (groupingStr && groupingStr.includes('&')) {
            // Extract the group name (before the &)
            const groupName = groupingStr.split('&')[0];
            
            if (groupName) {
                if (!groups[groupName]) groups[groupName] = [];
                groups[groupName].push(p);
            } else {
                singles.push(p);
            }
        } else {
            singles.push(p);
        }
    });

    // 2. Formatting Groups into ArtSet
    const sets: ArtSet[] = Object.entries(groups).map(([name, groupPieces]) => {
        // Sort by the suffix number (e.g. nike&1, nike&2)
        groupPieces.sort((a, b) => {
            const getSuffix = (item: ArtPiece) => {
                const str = item.filename || item.title;
                return str.split('&')[1] || '';
            };
            
            const suffixA = getSuffix(a);
            const suffixB = getSuffix(b);
            
            const numA = parseInt(suffixA, 10);
            const numB = parseInt(suffixB, 10);

            // Handle non-numeric suffixes alphabetically if parsing fails
            if (isNaN(numA) || isNaN(numB)) {
                return suffixA.localeCompare(suffixB);
            }
            return numA - numB;
        });

        const first = groupPieces[0];
        // Note: 'name' here is the extracted grouping key (e.g. "棚拍造型")
        // We use it as the Set title so it is distinct. 
        // Or should we use the Title of the first piece? 
        // User said: "nike& is series name". So we use "nike" (name).
        return {
            id: `set-${name}-${first.id}`, // Stable Set ID
            type: 'set',
            title: name, 
            cover: first,
            items: groupPieces
        };
    });

    // 3. Merge and Sort by Date (descending)
    const allItems: GalleryItem[] = [...singles, ...sets];
    
    allItems.sort((a, b) => {
        const timeA = a.type === 'set' ? a.cover.createdAt : a.createdAt;
        const timeB = b.type === 'set' ? b.cover.createdAt : b.createdAt;
        return timeB - timeA;
    });

    return allItems;
};


function App() {
  const [pieces, setPieces] = useState<ArtPiece[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300); // 300ms debounce

  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showStats, setShowStats] = useState(false);

  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  
  // View Mode State
  const [viewMode, setViewMode] = useState<'grid' | 'cinema'>('grid');
  
  // App View State
  const [currentView, setCurrentView] = useState<'landing' | 'gallery'>('landing');

  // Selection Mode State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Scroll to Top State
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Curator State: null means "Main Hall" (Aggregation)
  const [activeCurator, setActiveCurator] = useState<{name: string, url: string} | null>(null);

  // Infinite Scroll State
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH_SIZE);
  
  // Use a ref to hold the observer instance so we can disconnect it
  const observer = useRef<IntersectionObserver | null>(null);

  // Favorites State (Persisted in localStorage)
  const [favorites, setFavorites] = useState<Set<string>>(() => {
      try {
          const saved = localStorage.getItem('gaking_favorites');
          const parsed = saved ? JSON.parse(saved) : [];
          return Array.isArray(parsed) ? new Set(parsed) : new Set();
      } catch (e) {
          console.warn("Failed to parse favorites from localStorage", e);
          return new Set();
      }
  });

  const validFavoritesCount = useMemo(() => {
    if (pieces.length === 0) return 0;
    return pieces.reduce((count, piece) => {
        return favorites.has(piece.id) ? count + 1 : count;
    }, 0);
  }, [pieces, favorites]);

  // Load Data Logic with Caching
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        let urlsToFetch: string[] = [];
        // Bump version to v3 to invalidate old cache with bad URLs
        let cacheKey = 'gallery_cache_main_v3';

        if (activeCurator) {
            urlsToFetch = [activeCurator.url];
            cacheKey = `gallery_cache_${activeCurator.name.replace(/\s+/g, '_')}_v3`;
        } else {
            urlsToFetch = [GOOGLE_SHEET_CSV_URL, ...CURATOR_LINKS.map(c => c.url)];
        }

        const cachedRaw = localStorage.getItem(cacheKey);
        if (cachedRaw) {
            try {
                const cached = JSON.parse(cachedRaw);
                const now = Date.now();
                if (now - cached.timestamp < CACHE_TTL && cached.data && cached.data.length > 0) {
                    setPieces(cached.data);
                    setIsLoading(false);
                    return;
                }
            } catch (e) {
                console.warn("Cache parse failed", e);
                localStorage.removeItem(cacheKey);
            }
        }
        
        const data = await fetchGalleryData(urlsToFetch);
        setPieces(data);

        // Only cache if we actually got data. 
        // This prevents caching empty states due to network errors or config errors, allowing immediate retry on refresh.
        if (data.length > 0) {
            try {
                localStorage.setItem(cacheKey, JSON.stringify({
                    timestamp: Date.now(),
                    data: data
                }));
            } catch (e) {
                console.warn("Failed to save to localStorage (quota exceeded?)", e);
            }
        } else {
             console.warn("Fetch returned empty data. Skipping cache update.");
        }

      } catch (error) {
        console.error("Failed to load gallery data", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
    
    setVisibleCount(INITIAL_BATCH_SIZE);
    setShowFavorites(false);
    if(currentView === 'gallery') window.scrollTo({ top: 0, behavior: 'smooth' });

  }, [activeCurator]);

  useEffect(() => {
      const handleScroll = () => {
          if (window.scrollY > 500) setShowBackToTop(true);
          else setShowBackToTop(false);
      };
      
      window.addEventListener('scroll', handleScroll);
      return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleFavorite = (target: string | string[]) => {
      setFavorites(prev => {
          const newSet = new Set(prev);
          const ids = Array.isArray(target) ? target : [target];
          
          // Logic: If all present, remove all. Otherwise add all.
          const allPresent = ids.every(id => newSet.has(id));
          
          if (allPresent) {
              ids.forEach(id => newSet.delete(id));
          } else {
              ids.forEach(id => newSet.add(id));
          }
          
          localStorage.setItem('gaking_favorites', JSON.stringify(Array.from(newSet)));
          return newSet;
      });
  };

  const toggleTag = (tag: string) => {
    setShowFavorites(false);
    setActiveTags(prev => 
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const toggleShowFavorites = () => {
      setShowFavorites(prev => !prev);
      setActiveTags([]);
  };

  const fuse = useMemo(() => {
      return new Fuse(pieces, {
          keys: [
              { name: 'title', weight: 0.7 },
              { name: 'filename', weight: 0.5 },
              { name: 'tags', weight: 0.2 },
              { name: 'description', weight: 0.1 }
          ],
          threshold: 0.3,
          ignoreLocation: true,
      });
  }, [pieces]);

  const sidebarIndex = useMemo(() => {
    const styleSet = new Set<string>();
    const moodSet = new Set<string>();
    const formatCounts = { "竖构图": 0, "方构图": 0, "横构图": 0 };

    // Core tags for consolidation. Tags containing these will be grouped.
    const ROOT_STYLE_TAGS = [
      "复古", "胶片", "时尚", "街头", "人像", "静物", "产品", "运动", "3D", "油画", "水墨", "赛博朋克", "抽象", "古风", "写实"
    ];
    const ROOT_MOOD_TAGS = [
      "浪漫", "宁静", "忧郁", "梦幻", "神秘", "孤独", "温暖", "冷酷", "松弛感"
    ];

    pieces.forEach(p => {
      if (p.aspectRatio < 0.9) formatCounts["竖构图"]++;
      else if (p.aspectRatio > 1.1) formatCounts["横构图"]++;
      else formatCounts["方构图"]++;

      p.tags.forEach(t => {
        let categorized = false;
        // Check against root style tags first
        for (const root of ROOT_STYLE_TAGS) {
          if (t.includes(root)) {
            styleSet.add(root);
            categorized = true;
            break; 
          }
        }
        if (categorized) return;

        // Check against root mood tags if not a style
        for (const root of ROOT_MOOD_TAGS) {
          if (t.includes(root)) {
            moodSet.add(root);
            break;
          }
        }
      });
    });

    return {
      formats: Object.entries(formatCounts).filter(([_, count]) => count > 0).map(([k]) => k),
      styles: Array.from(styleSet).sort((a,b) => a.localeCompare(b, 'zh-Hans-CN')),
      moods: Array.from(moodSet).sort((a,b) => a.localeCompare(b, 'zh-Hans-CN'))
    };
  }, [pieces]);

  // Filtering Logic
  const filteredPieces = useMemo(() => {
    let results = pieces;
    if (showFavorites) {
        results = results.filter(p => favorites.has(p.id));
    }
    if (debouncedSearchQuery.trim()) {
      results = fuse.search(debouncedSearchQuery).map(result => result.item).filter(item => results.includes(item));
    }
    if (activeTags.length > 0) {
        results = results.filter(piece => {
            return activeTags.every(tag => {
                // Handle format tags directly
                if (tag === "竖构图") return piece.aspectRatio < 0.9;
                if (tag === "横构图") return piece.aspectRatio > 1.1;
                if (tag === "方构图") return piece.aspectRatio >= 0.9 && piece.aspectRatio <= 1.1;
                
                // For consolidated tags, check if any of the piece's tags contain the root tag
                return piece.tags.some(pieceTag => pieceTag.includes(tag));
            });
        });
    }
    return results;
  }, [pieces, debouncedSearchQuery, activeTags, showFavorites, favorites, fuse]);

  // Grouping Logic (Applied AFTER filtering to respect search results)
  const groupedGalleryItems = useMemo(() => {
      return groupArtPieces(filteredPieces);
  }, [filteredPieces]);

  useEffect(() => {
    setVisibleCount(INITIAL_BATCH_SIZE);
  }, [debouncedSearchQuery, activeTags, showFavorites]);

  const visibleItems = useMemo(() => {
    return groupedGalleryItems.slice(0, visibleCount);
  }, [groupedGalleryItems, visibleCount]);

  const hasMore = visibleItems.length < groupedGalleryItems.length;

  // Callback Ref for the sentinel element.
  // This is the robust way to implement infinite scroll in React.
  // It ensures that whenever the sentinel is mounted or updated (due to visibleCount change),
  // the observer is re-attached and checks for intersection immediately.
  const lastElementRef = useCallback((node: HTMLDivElement) => {
    if (isLoading) return;
    if (observer.current) observer.current.disconnect();

    observer.current = new IntersectionObserver(entries => {
      // If the sentinel is visible and there is more data, load it.
      if (entries[0].isIntersecting && hasMore) {
        setVisibleCount(prev => prev + LOAD_MORE_BATCH_SIZE);
      }
    }, { 
        rootMargin: '600px' // Load well before the user hits the bottom
    });

    if (node) observer.current.observe(node);
  }, [isLoading, hasMore]); // Dependencies ensure we re-create observer when state changes

  const handleNextPiece = () => {
      if (!selectedItem) return;
      const currentIndex = groupedGalleryItems.findIndex(p => p.id === selectedItem.id);
      if (currentIndex !== -1) {
          const nextIndex = (currentIndex + 1) % groupedGalleryItems.length;
          setSelectedItem(groupedGalleryItems[nextIndex]);
      }
  };

  const handlePrevPiece = () => {
      if (!selectedItem) return;
      const currentIndex = groupedGalleryItems.findIndex(p => p.id === selectedItem.id);
      if (currentIndex !== -1) {
          const prevIndex = (currentIndex - 1 + groupedGalleryItems.length) % groupedGalleryItems.length;
          setSelectedItem(groupedGalleryItems[prevIndex]);
      }
  };

  const handleSelectCuratorAndNavigate = (curator: { name: string; url: string }) => {
    setActiveCurator(curator);
    setCurrentView('gallery');
  };

  const handleEnterCinemaMode = () => {
    setViewMode('cinema');
    setCurrentView('gallery');
  };
  
  const handleSearchAndNavigate = (query: string) => {
    setSearchQuery(query);
    setCurrentView('gallery');
  };

  const handleViewFavorites = () => {
    setShowFavorites(true);
    setActiveTags([]);
    setCurrentView('gallery');
  };

  const handleSelectTagAndNavigate = (tag: string) => {
    setActiveTags([tag]);
    setShowFavorites(false);
    setCurrentView('gallery');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  
  const handleNavigateToAllWorks = () => {
    setActiveCurator(null);
    setShowFavorites(false);
    setActiveTags([]);
    setSearchQuery('');
    setCurrentView('gallery');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // --- Selection & Download Logic ---

  const toggleSelectionMode = () => {
      setIsSelectionMode(!isSelectionMode);
      setSelectedIds(new Set()); // Reset selections on toggle
  };

  const toggleSelectItem = (id: string) => {
      setSelectedIds(prev => {
          const newSet = new Set(prev);
          if (newSet.has(id)) newSet.delete(id);
          else newSet.add(id);
          return newSet;
      });
  };

  const handleSelectAll = () => {
      // Select all visible (filtered) items
      const allIds = groupedGalleryItems.map(item => item.id);
      if (selectedIds.size === allIds.length) {
          setSelectedIds(new Set()); // Deselect all
      } else {
          setSelectedIds(new Set(allIds));
      }
  };

  const handleDownloadCSV = () => {
      const selectedItems = groupedGalleryItems.filter(item => selectedIds.has(item.id));
      
      // Flatten Sets back to ArtPieces
      let piecesToDownload: ArtPiece[] = [];
      selectedItems.forEach(item => {
          if (item.type === 'set') {
              piecesToDownload.push(...item.items);
          } else {
              piecesToDownload.push(item as ArtPiece);
          }
      });

      // Format for CSV (Matches Google Sheet columns)
      // Headers: 文件名, 标题描述, 图片预览, 完整提示词
      const csvData = piecesToDownload.map(p => ({
          '文件名': p.filename || '', // The filename e.g. nike&1
          '标题描述': p.title,        // The display title e.g. 复古学院风
          '图片预览': p.imageUrl,     // The URL
          '完整提示词': p.description,// The prompt
          '标签': p.tags.join('，')    // Extra helper col
      }));

      const csv = Papa.unparse(csvData, { quotes: false, delimiter: "," }); // Standard CSV for download
      
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `gallery_export_${new Date().toISOString().slice(0,10)}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  // Whitelist for data visualization. Should match ROOT_STYLE_TAGS logic.
  const styleWhitelist = useMemo(() => [
    "复古", "胶片", "时尚", "街头", "人像", "静物", "产品", "运动", "3D", "油画", "水墨", "赛博朋克", "抽象", "古风", "写实"
  ], []);


  return (
    <div className="font-serif selection:bg-museum-accent selection:text-white">
      {currentView === 'landing' && (
        <LandingPage
          pieces={pieces}
          onNavigate={handleNavigateToAllWorks}
          onSelectPiece={(piece) => setSelectedItem(piece)}
          onSelectCurator={handleSelectCuratorAndNavigate}
          onEnterCinema={handleEnterCinemaMode}
          onSearch={handleSearchAndNavigate}
          onViewFavorites={handleViewFavorites}
          onSelectTag={handleSelectTagAndNavigate}
        />
      )}

      {currentView === 'gallery' && (
        <div className={`min-h-screen transition-colors duration-500 ${viewMode === 'cinema' ? 'bg-neutral-900' : 'bg-[#f9f9f9]'}`}>
            <Header 
                searchQuery={searchQuery} 
                setSearchQuery={setSearchQuery}
                activeCurator={activeCurator}
                onSelectCurator={setActiveCurator}
                viewMode={viewMode}
                setViewMode={setViewMode}
                onNavigateHome={() => setCurrentView('landing')}
                
                // Selection Props
                isSelectionMode={isSelectionMode}
                toggleSelectionMode={toggleSelectionMode}
                selectedCount={selectedIds.size}
                onSelectAll={handleSelectAll}
                onDownload={handleDownloadCSV}
            />

            <div style={{ display: viewMode === 'cinema' ? 'block' : 'none' }}>
                <PosterWall 
                    pieces={filteredPieces} 
                    onSelect={(piece) => setSelectedItem(piece)} // PosterWall still uses raw pieces
                    hasMore={false} 
                    onLoadMore={() => {}}
                />
            </div>

            <main 
                className="max-w-[1920px] mx-auto flex flex-col md:flex-row min-h-[calc(100vh-96px)]"
                style={{ display: viewMode === 'grid' ? 'flex' : 'none' }}
            >
                <aside className="w-full md:w-64 px-8 py-12 hidden md:flex flex-col sticky top-24 h-[calc(100vh-96px)] border-r border-neutral-100 overflow-y-auto">
                    <div>
                        <div className="mb-6">
                            <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-neutral-400 mb-4">索引 Index</h3>
                             <button
                                onClick={toggleShowFavorites}
                                className={`w-full flex items-center gap-2 py-2 text-xs transition-colors ${showFavorites ? 'text-museum-accent' : 'text-neutral-600 hover:text-black'}`}
                             >
                                 <span className="flex items-center gap-2 font-serif">
                                     <HeartIcon className="w-4 h-4" fill={showFavorites} /> 我的收藏
                                 </span>
                                 <span className="text-xs font-sans font-medium text-neutral-400">{validFavoritesCount}</span>
                             </button>
                             <button
                                onClick={() => setShowStats(true)}
                                className="w-full flex items-center gap-2 py-2 text-xs text-neutral-600 hover:text-black transition-colors"
                             >
                                 <span className="flex items-center gap-2 font-serif">
                                     <PieChartIcon className="w-4 h-4" /> 馆藏数据
                                 </span>
                             </button>
                        </div>
                        
                        {/* Format Section with Bullets */}
                        <div className="mb-6">
                          <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-neutral-400 mb-3">画幅 Format</h3>
                          <div className="flex flex-col items-start gap-y-1">
                            {sidebarIndex.formats.map(tag => (
                              <button
                                key={tag}
                                onClick={() => toggleTag(tag)}
                                className={`flex items-center py-1 text-xs font-serif transition-colors duration-200 ${
                                  activeTags.includes(tag)
                                    ? 'text-black font-semibold'
                                    : 'text-neutral-500 hover:text-black'
                                }`}
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </div>

                        <FilterSection title="风格 Style" tags={sidebarIndex.styles} activeTags={activeTags} onToggle={toggleTag} />
                        <FilterSection title="情绪 Mood" tags={sidebarIndex.moods} activeTags={activeTags} onToggle={toggleTag} />
                    </div>
                </aside>

                <div className="flex-1 p-6 md:p-12 lg:p-16 bg-transparent relative">
                   {isLoading ? (
                      <div className="flex items-center justify-center h-64">
                        <LoaderIcon className="w-8 h-8 animate-spin text-neutral-300" />
                      </div>
                   ) : visibleItems.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-64 text-center">
                        <FilterIcon className="w-12 h-12 text-neutral-200 mb-4"/>
                        <p className="font-serif text-neutral-500">无匹配作品</p>
                        <p className="text-xs text-neutral-400 mt-2">请尝试调整筛选条件或清除搜索</p>
                      </div>
                   ) : (
                    <>
                      <div className="columns-2 md:columns-3 lg:columns-4 xl:columns-4 2xl:columns-4 gap-8">
                        <AnimatePresence>
                          {visibleItems.map((item, index) => {
                            const isSet = item.type === 'set';
                            const itemIds = isSet ? (item as ArtSet).items.map(p => p.id) : [item.id];
                            const isFavorite = itemIds.every(id => favorites.has(id));

                            return (
                                <ArtCard
                                key={item.id}
                                item={item}
                                onClick={setSelectedItem}
                                priority={index < 8}
                                isFavorite={isFavorite} 
                                onToggleFavorite={(e) => {
                                    e.stopPropagation();
                                    toggleFavorite(itemIds);
                                }}
                                className="mb-8 break-inside-avoid"
                                
                                // Selection Props
                                isSelectionMode={isSelectionMode}
                                isSelected={selectedIds.has(item.id)}
                                onToggleSelect={toggleSelectItem}
                                />
                            );
                          })}
                        </AnimatePresence>
                      </div>
                      
                      {/* Observer Sentinel - Attaching ref here triggers the callback whenever this element re-renders */}
                      <div ref={lastElementRef} className="w-full h-10 clear-both" />
                      
                      {hasMore && (
                        <div className="flex justify-center py-8">
                           <LoaderIcon className="w-6 h-6 animate-spin text-neutral-300" />
                        </div>
                      )}
                     </>
                   )}
                </div>
            </main>
        </div>
      )}

      {showBackToTop && (
        <button onClick={scrollToTop} className="fixed bottom-8 right-8 z-50 bg-white/80 backdrop-blur-md p-3 rounded-full shadow-lg hover:bg-white transition-colors">
          <ArrowUp className="w-5 h-5 text-black" />
        </button>
      )}

      <Lightbox 
        item={selectedItem} 
        onClose={() => setSelectedItem(null)} 
        onNext={handleNextPiece}
        onPrev={handlePrevPiece}
        hasNavigation={!!selectedItem && groupedGalleryItems.length > 1}
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
      />

      <DataVisualizationModal 
        isOpen={showStats} 
        onClose={() => setShowStats(false)} 
        pieces={filteredPieces}
        styleWhitelist={styleWhitelist}
      />
    </div>
  );
}

export default App;
