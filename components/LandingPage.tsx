
import React, { useState, useEffect, useMemo } from 'react';
import { ArtPiece } from '../types';
import { motion } from 'framer-motion';
import { CURATOR_LINKS } from '../config';
import { FilmIcon, SearchIcon, HeartIcon } from './Icons';
import { getOptimizedImageUrl } from '../services/storageService';
import Confetti from './Confetti';

interface LandingPageProps {
  pieces: ArtPiece[];
  onNavigate: () => void;
  onSelectPiece: (piece: ArtPiece) => void;
  onSelectCurator: (curator: { name: string; url: string }) => void;
  onEnterCinema: () => void;
  onSearch: (query: string) => void;
  onViewFavorites: () => void;
  onSelectTag: (tag: string) => void;
}

const healingQuotes = [
  "今天也要元气满满，可爱满分。",
  "愿你的生活，有光，有暖，有希望。",
  "慢慢来，你总会闪闪发光。",
  "生活是自己的，尽情装扮它。",
  "愿你眼里的星星，永远亮晶晶。",
  "你被安稳地爱着，应该有做任何事的勇气。"
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.2,
      delayChildren: 0.3,
    },
  },
};

const LandingPage: React.FC<LandingPageProps> = ({ pieces, onNavigate, onSelectPiece, onSelectCurator, onEnterCinema, onSearch, onViewFavorites, onSelectTag }) => {
  const [randomPieces, setRandomPieces] = useState<ArtPiece[]>([]);
  const [dailyQuote, setDailyQuote] = useState('');
  const [search, setSearch] = useState('');
  const [rotationIndex, setRotationIndex] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  
  const date = new Date();
  const year = date.getFullYear();
  const month = date.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  const day = date.getDate().toString().padStart(2, '0');

  useEffect(() => {
    if (pieces.length > 0) {
      const shuffled = [...pieces].sort(() => 0.5 - Math.random());
      setRandomPieces(shuffled.slice(0, 5));
    }
    
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
    setDailyQuote(healingQuotes[dayOfYear % healingQuotes.length]);

    const interval = setInterval(() => {
        setRotationIndex(prev => prev + 1);
    }, 4000); // Rotate every 4 seconds

    return () => clearInterval(interval);
  }, [pieces]);
  
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) {
      onSearch(search);
    }
  };

  const handleQuoteClick = () => {
    if (showConfetti) return;
    setShowConfetti(true);
    setTimeout(() => {
        setShowConfetti(false);
    }, 4000);
  };

  const imageVariants = [
    { rotate: -10, x: -10, y: 10, scale: 1, zIndex: 2 },
    { rotate: 5, x: 80, y: -30, scale: 0.95, zIndex: 3 },
    { rotate: -3, x: 0, y: 0, scale: 1.05, zIndex: 4 },
    { rotate: 12, x: -50, y: 50, scale: 0.9, zIndex: 1 },
    { rotate: 15, x: 150, y: 30, scale: 0.85, zIndex: 0 },
  ];

  return (
    <div className="bg-[#f2f2f2] h-screen w-screen overflow-hidden font-sans text-neutral-900 relative px-8 md:px-12 pt-8 md:pt-12 pb-6 md:pb-8 flex flex-col antialiased">
      
      {showConfetti && <Confetti />}

      {/* Background Text - Now perfectly centered */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center pointer-events-none z-0 text-center">
          <span className="font-serif font-black text-[20vw] leading-[0.8] text-black select-none block tracking-[-0.025em]">CRAIG</span>
          <span className="font-serif font-black text-[20vw] leading-[0.8] text-black select-none block tracking-[-0.025em]">REYNOLDS</span>
      </div>

      {/* Header */}
      <header className="flex justify-between items-start w-full z-20">
        <div className="text-left font-sans">
          <div className="text-3xl font-bold text-black">{day}</div>
          <div className="text-xs text-neutral-500 tracking-widest mt-1">{month} {year}</div>
        </div>
        
        {/* Center: Search Bar + All Works Button */}
        <div className="absolute left-1/2 -translate-x-1/2 top-8 md:top-12 z-20 flex items-baseline gap-4">
            <button
                onClick={onNavigate}
                className="bg-black text-white text-xs font-serif px-8 py-3 hover:bg-neutral-800 transition-colors flex items-center justify-center"
                title="查看全部作品"
            >
                全部藏品
            </button>
            <form onSubmit={handleSearch} className="relative group">
                <input 
                type="text" 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-transparent border-b border-neutral-300 focus:border-black w-48 md:w-64 outline-none text-center text-sm font-serif transition-all duration-300 placeholder:text-neutral-400 py-2"
                placeholder="探索画廊..."
                />
                <button type="submit" className="absolute right-0 top-0 h-full flex items-center text-neutral-400 group-focus-within:text-black transition-colors">
                    <SearchIcon className="w-4 h-4" />
                </button>
            </form>
        </div>
        
        <div 
          onClick={handleQuoteClick}
          className="text-xs tracking-wide text-neutral-500 font-serif cursor-pointer transition-transform active:scale-95 select-none"
          title="点击有惊喜！"
        >
          {dailyQuote}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex items-center justify-center relative mt-8">
        {/* Image Cluster */}
        <motion.div 
          className="relative w-[240px] h-[320px] md:w-[320px] md:h-[420px] z-10"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          {randomPieces.map((piece, index) => {
            const styleIndex = (index + rotationIndex) % imageVariants.length;
            const currentStyle = imageVariants[styleIndex];
            
            return (
              <motion.div
                key={piece.id}
                className="absolute inset-0 cursor-pointer"
                style={{ originX: '50%', originY: '50%' }}
                initial={{ y: 20, opacity: 0 }}
                animate={{ 
                  opacity: 1,
                  rotate: currentStyle?.rotate || 0,
                  x: currentStyle?.x || 0,
                  y: currentStyle?.y || 0,
                  scale: currentStyle?.scale || 1,
                  zIndex: currentStyle?.zIndex || 0,
                }}
                transition={{ type: 'spring', stiffness: 200, damping: 25 }}
                whileHover={{
                  rotate: 0,
                  scale: 1.1,
                  zIndex: 20,
                  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                  transition: { type: 'tween', ease: [0.22, 1, 0.36, 1], duration: 0.5 }
                }}
                onClick={() => onSelectPiece(piece)}
              >
                <img 
                  src={getOptimizedImageUrl(piece.imageUrl, 'thumbnail')} 
                  alt={piece.title} 
                  className="w-full h-full object-cover bg-white shadow-lg"
                  referrerPolicy="no-referrer"
                />
              </motion.div>
            );
          })}
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="flex justify-between items-end w-full z-20 text-sm">
        {/* Left Icon */}
        <button 
          onClick={onViewFavorites}
          title="跳转收藏界面"
          className="w-10 text-neutral-400 hover:text-museum-gold transition-colors"
        >
          <HeartIcon className="w-6 h-6" />
        </button>

        {/* Center Text: Curator Links */}
        <div className="text-left text-sm tracking-wide leading-snug font-display">
          <div className="flex items-center gap-3">
             {CURATOR_LINKS.map((curator, index) => (
                 <React.Fragment key={curator.name}>
                     <button 
                        onClick={() => curator.url !== '#' && onSelectCurator(curator)}
                        className={`flex items-center gap-1.5 group transition-colors ${curator.url === '#' ? 'text-neutral-400 cursor-not-allowed' : 'text-neutral-500 hover:text-black'}`}
                        disabled={curator.url === '#'}
                     >
                         <span>{curator.name}</span>
                         <span className="opacity-0 group-hover:opacity-100 transition-opacity transform -translate-x-1 group-hover:translate-x-0 duration-300 ease-out">→</span>
                     </button>
                     {index < CURATOR_LINKS.length - 1 && (
                        <span className="text-neutral-400 font-sans text-sm select-none">|</span>
                     )}
                 </React.Fragment>
             ))}
          </div>
        </div>

        {/* Right Circular Button */}
        <button 
          onClick={onEnterCinema}
          className="w-24 h-24 relative group font-display"
          title="进入沉浸模式"
        >
          <svg className="w-full h-full motion-safe:animate-[spin_20s_linear_infinite]" viewBox="0 0 100 100">
              <defs>
                  <path id="circle" d="M 50, 50 m -37, 0 a 37,37 0 1,1 74,0 a 37,37 0 1,1 -74,0" />
              </defs>
              <text>
                  <textPath xlinkHref="#circle" className="text-[10px] uppercase tracking-[0.3em] fill-neutral-400 group-hover:fill-black transition-colors">
                      沉浸模式 · CINEMA MODE · 沉浸模式 ·
                  </textPath>
              </text>
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
              <FilmIcon className="w-5 h-5 text-neutral-400 group-hover:text-black transition-colors" />
          </div>
        </button>
      </footer>
    </div>
  );
};

export default LandingPage;
