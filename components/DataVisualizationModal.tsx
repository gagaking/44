
import React, { useMemo } from 'react';
import { ArtPiece } from '../types';
import { CloseIcon } from './Icons';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface DataVisualizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  pieces: ArtPiece[];
  styleWhitelist: string[];
}

const COLORS = [
  '#a38f6d', // Museum Accent
  '#Bfa370', // Gold
  '#333333', // Dark Grey
  '#8c8c8c', // Medium Grey
  '#d4d4d4', // Light Grey
  '#5c5c5c', // Charcoal
  '#e0c097', // Soft Beige
];

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-neutral-100 p-4 shadow-lg rounded-sm">
        <p className="text-sm font-serif font-bold text-black">{`${payload[0].name}`}</p>
        <p className="text-xs font-serif text-museum-accent mt-1">
          {`数量: ${payload[0].value} (${(payload[0].payload.percent * 100).toFixed(1)}%)`}
        </p>
      </div>
    );
  }
  return null;
};

const DataVisualizationModal: React.FC<DataVisualizationModalProps> = ({ isOpen, onClose, pieces, styleWhitelist }) => {
  const data = useMemo(() => {
    const counts: { [key: string]: number } = {};
    
    pieces.forEach(piece => {
      piece.tags.forEach(tag => {
        // Only count tags that are in the style whitelist
        if (styleWhitelist.some(s => tag.includes(s) || s.includes(tag))) {
           // Normalize key to the whitelist version to avoid duplicates like "复古" and "复古风"
           const normalizedKey = styleWhitelist.find(s => tag.includes(s) || s.includes(tag)) || tag;
           counts[normalizedKey] = (counts[normalizedKey] || 0) + 1;
        }
      });
    });

    // Convert to array and sort
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10); // Top 10 styles
  }, [pieces, styleWhitelist]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-white/90 backdrop-blur-md p-4">
      <div className="bg-white w-full max-w-4xl h-[80vh] shadow-2xl flex flex-col border border-neutral-100 relative overflow-hidden">
        
        {/* Header */}
        <div className="flex justify-between items-center px-8 py-6 border-b border-neutral-50">
            <div>
                <div className="bg-black text-white text-[10px] inline-block px-2 py-1 font-serif tracking-widest mb-2">ANALYTICS</div>
                <h2 className="text-2xl font-serif text-neutral-800">馆藏风格分布</h2>
            </div>
            <button onClick={onClose} className="text-neutral-400 hover:text-black transition-colors">
                <CloseIcon className="w-6 h-6" />
            </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col md:flex-row items-center justify-center p-8">
            {data.length > 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={data}
                                cx="50%"
                                cy="50%"
                                innerRadius={80}
                                outerRadius={160}
                                paddingAngle={2}
                                dataKey="value"
                                stroke="none"
                            >
                                {data.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip content={<CustomTooltip />} />
                            <Legend 
                                layout="vertical" 
                                verticalAlign="middle" 
                                align="right"
                                wrapperStyle={{ fontFamily: 'Cormorant Upright', fontSize: '14px', color: '#666' }}
                            />
                        </PieChart>
                    </ResponsiveContainer>
                    <p className="text-xs text-neutral-400 font-serif mt-4 tracking-widest">
                        基于当前 {pieces.length} 件藏品的风格标签分析
                    </p>
                </div>
            ) : (
                <div className="text-neutral-400 font-serif">
                    暂无足够数据生成图表
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default DataVisualizationModal;
