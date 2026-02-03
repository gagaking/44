
import React from 'react';
import { SearchIcon, ChevronDownIcon, LayoutGridIcon, FilmIcon, CheckIcon, UploadIcon, CloseIcon } from './Icons';
import { CURATOR_LINKS } from '../config';

interface HeaderProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeCurator: { name: string, url: string } | null;
  onSelectCurator: (curator: { name: string, url: string } | null) => void;
  viewMode: 'grid' | 'cinema';
  setViewMode: (mode: 'grid' | 'cinema') => void;
  onNavigateHome: () => void;
  
  // Selection Props
  isSelectionMode: boolean;
  toggleSelectionMode: () => void;
  selectedCount: number;
  onSelectAll: () => void;
  onDownload: () => void;
}

const Header: React.FC<HeaderProps> = ({ 
    searchQuery, 
    setSearchQuery, 
    activeCurator, 
    onSelectCurator,
    viewMode,
    setViewMode,
    onNavigateHome,
    isSelectionMode,
    toggleSelectionMode,
    selectedCount,
    onSelectAll,
    onDownload
}) => {
  return (
    <header className={`sticky top-0 z-40 w-full backdrop-blur-md border-b transition-colors duration-500 ${viewMode === 'cinema' ? 'bg-neutral-900/80 border-neutral-800 text-white' : 'bg-white/80 border-neutral-100 text-black'}`}>
      <div className="max-w-[1800px] mx-auto px-6 md:px-12 h-24 flex items-center justify-between">
        
        {/* Logo */}
        <div className="flex items-center gap-4 cursor-pointer" onClick={onNavigateHome}>
          <div className={`text-3xl font-serif font-bold tracking-[0.2em] transition-colors ${viewMode === 'cinema' ? 'text-white' : 'text-black'}`}>
            提示词<span className="text-museum-accent font-light">.</span>画廊
          </div>
        </div>

        {/* Search Bar & Batch Actions */}
        <div className="hidden md:flex items-center gap-4 lg:gap-6 flex-1 justify-end mr-8">
            <div className="flex items-center group relative border-b border-transparent focus-within:border-neutral-200 pb-1">
                <SearchIcon className={`w-4 h-4 transition-colors ${viewMode === 'cinema' ? 'text-neutral-600 group-focus-within:text-neutral-300' : 'text-neutral-300 group-focus-within:text-black'}`} />
                <input 
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索 关键词..."
                    className={`bg-transparent border-none outline-none text-sm ml-3 w-48 lg:w-64 font-serif tracking-wide transition-colors ${
                        viewMode === 'cinema' 
                        ? 'text-white placeholder-neutral-700 focus:placeholder-neutral-500' 
                        : 'text-black placeholder-neutral-300 focus:placeholder-neutral-400'
                    }`}
                />
            </div>

            {/* Separator */}
            <div className="h-4 w-px bg-neutral-200 mx-2"></div>

            {/* Batch Actions Toolbar (Right next to search) */}
            {!isSelectionMode ? (
                <button 
                    onClick={toggleSelectionMode}
                    className="text-xs text-neutral-400 hover:text-museum-accent transition-colors font-serif tracking-wider whitespace-nowrap"
                    title="批量选择 / 下载"
                >
                    [ 批量管理 ]
                </button>
            ) : (
                <div className="flex items-center gap-3 animate-fade-in">
                    <span className="text-xs font-serif text-neutral-500 tracking-wider whitespace-nowrap">
                        已选 {selectedCount}
                    </span>
                    <button 
                        onClick={onSelectAll}
                        className="text-xs px-2 py-1 border border-neutral-200 hover:border-black transition-colors whitespace-nowrap"
                    >
                        全选
                    </button>
                    <button 
                        onClick={onDownload}
                        disabled={selectedCount === 0}
                        className="flex items-center gap-2 text-xs px-3 py-1 bg-museum-accent text-white hover:bg-black transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                        <UploadIcon className="w-3 h-3 rotate-180" />
                        下载CSV
                    </button>
                    <button 
                        onClick={toggleSelectionMode}
                        className="p-1 hover:bg-neutral-100 rounded-full transition-colors ml-1"
                        title="退出批量模式"
                    >
                        <CloseIcon className="w-4 h-4 text-neutral-400" />
                    </button>
                </div>
            )}
        </div>

        {/* View & Curator Actions */}
        <div className="flex items-center gap-4 lg:gap-6">

           {/* View Mode Toggle */}
           <div className={`hidden md:flex items-center border h-8 transition-colors ${viewMode === 'cinema' ? 'border-neutral-700 bg-neutral-800' : 'border-neutral-200 bg-white'}`}>
                <button 
                    onClick={() => setViewMode('grid')}
                    className={`h-full px-3 flex items-center justify-center transition-all ${viewMode === 'grid' ? 'bg-black text-white' : 'text-neutral-400 hover:text-museum-accent'}`}
                    title="画廊视图"
                >
                    <LayoutGridIcon className="w-3.5 h-3.5" />
                </button>
                <button 
                    onClick={() => setViewMode('cinema')}
                    className={`h-full px-3 flex items-center justify-center transition-all ${viewMode === 'cinema' ? 'bg-museum-accent text-white' : 'text-neutral-400 hover:text-black'}`}
                    title="沉浸模式"
                >
                    <FilmIcon className="w-3.5 h-3.5" />
                </button>
           </div>
           
           {/* Curator Nav Tabs */}
           <div className={`hidden md:flex items-center border h-8 transition-colors ${viewMode === 'cinema' ? 'border-neutral-700 bg-neutral-900' : 'border-neutral-200 bg-white'}`}>
               {/* Active Tab (Main Hall) */}
               <button 
                 onClick={() => onSelectCurator(null)}
                 className={`h-full px-4 flex items-center text-[10px] font-serif tracking-widest transition-colors ${
                     activeCurator === null 
                     ? 'bg-black text-white cursor-default' 
                     : viewMode === 'cinema' ? 'text-neutral-500 hover:text-white' : 'text-neutral-400 hover:text-black'
                 }`}
               >
                   主馆
               </button>
               
               {/* Dropdown Tab (Other Curators) */}
               <div className={`relative group h-full border-l ${viewMode === 'cinema' ? 'border-neutral-700' : 'border-neutral-100'}`}>
                   <button className={`h-full px-3 flex items-center gap-1 text-[10px] font-serif tracking-widest transition-colors ${
                       activeCurator !== null 
                       ? 'bg-black text-white' 
                       : viewMode === 'cinema' ? 'text-neutral-500 hover:text-white' : 'text-neutral-400 hover:text-black'
                   }`}>
                       <span className="uppercase">{activeCurator ? activeCurator.name : '友邻'}</span>
                       <ChevronDownIcon className="w-3 h-3" />
                   </button>
                   
                   {/* Dropdown Menu */}
                   <div className="absolute right-0 top-full mt-px bg-white border border-neutral-100 shadow-wall-hover min-w-[120px] py-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 z-50 transform origin-top-right">
                       {CURATOR_LINKS.map((curator) => (
                           <button 
                               key={curator.name}
                               onClick={() => onSelectCurator(curator)}
                               className="block w-full text-left px-4 py-3 text-[10px] text-neutral-500 hover:text-museum-accent hover:bg-neutral-50 font-serif tracking-widest border-b border-neutral-50 last:border-0 transition-colors disabled:opacity-50"
                               disabled={curator.url === '#'}
                           >
                               {curator.name}
                           </button>
                       ))}
                   </div>
               </div>
           </div>

        </div>
      </div>
    </header>
  );
};

export default Header;
