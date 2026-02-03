
import React from 'react';
import { motion } from 'framer-motion';

const NUM_CONFETTI = 60;
// Use colors from the museum theme for a cohesive look
const COLORS = ['#a38f6d', '#Bfa370', '#e0e0e0', '#333333', '#1a1a1a'];

const ConfettiPiece: React.FC = () => {
  // Start the explosion from the top-right corner where the quote is
  const xStart = '95vw';
  const yStart = '8vh';
  
  return (
    <motion.div
      className="absolute"
      style={{
        left: xStart,
        top: yStart,
        width: Math.random() * 6 + 4,
        height: Math.random() * 8 + 6,
        backgroundColor: COLORS[Math.floor(Math.random() * COLORS.length)],
        originX: '50%',
        originY: '50%',
        borderRadius: '2px',
      }}
      initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
      animate={{
        x: (Math.random() - 0.7) * 400, // Spread horizontally leftwards
        y: Math.random() * 250 + 50,      // Fall downwards
        rotate: Math.random() * 540 - 270, // Tumble
        opacity: 0,
      }}
      transition={{
        duration: Math.random() * 1.5 + 2, // Animation lasts 2 to 3.5 seconds
        ease: 'easeOut',
      }}
    />
  );
};

const Confetti: React.FC = () => {
  return (
    <div className="fixed inset-0 pointer-events-none z-[200]">
      {Array.from({ length: NUM_CONFETTI }).map((_, i) => (
        <ConfettiPiece key={i} />
      ))}
    </div>
  );
};

export default Confetti;
