
import React, { useState, useRef } from 'react';
import { UploadIcon, CloseIcon, LoaderIcon, ImageIconIcon, CopyIcon, CheckIcon } from './Icons';
import { analyzeText } from '../services/geminiService';
import { fileToBase64 } from '../services/storageService';
import Papa from 'papaparse';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TAG_CATEGORIES = {
  "艺术风格": ["印象派", "极简主义", "超现实主义", "油画", "水墨", "赛博朋克", "抽象", "波普艺术", "复古", "胶片感"],
  "颜色": ["黑白", "暖色调", "冷色调", "高饱和", "莫兰迪色", "霓虹"],
  "构图": ["对称", "特写", "广角", "留白"],
  "氛围": ["浪漫", "激烈", "先锋", "宁静", "忧郁", "梦幻", "神秘", "孤独", "松弛感"]
};

const UploadModal: React.FC<UploadModalProps> = ({ isOpen, onClose }) => {
  // State
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Metadata fields
  const [driveLink, setDriveLink] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>("艺术风格");

  // Output State
  const [generatedCSV, setGeneratedCSV] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [aiError, setAiError] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      const base64 = await fileToBase64(selectedFile);
      setPreviewUrl(base64);
      
      // Reset
      setTitle('');
      setDescription(''); // Keep empty for user/AI
      setTags([]);
      setGeneratedCSV(null);
      setDriveLink('');
      setAiError(false);
    }
  };

  const handleAIAnalyze = async () => {
    if (!description.trim()) return;
    setIsAnalyzing(true);
    setAiError(false);
    try {
        const result = await analyzeText(description);
        
        // Check if we got a valid result or the "missing key" fallback
        if (!result.title && result.tags.length === 0) {
            setAiError(true); // Indicate that AI is not available
        } else {
            setTitle(result.title);
            setTags(result.tags);
        }
    } catch (error) {
        console.error(error);
        setAiError(true);
    } finally {
        setIsAnalyzing(false);
    }
  };

  const toggleTag = (tag: string) => {
    setTags(prev => {
      const exists = prev.includes(tag);
      if (exists) return prev.filter(t => t !== tag);
      return [...prev, tag];
    });
  };

  const handleAddCustomTag = () => {
    if (!newTag.trim()) return;

    // 支持多种分隔符：中文顿号、中文逗号、英文逗号、空格
    // Split by: 、 , ， space
    const inputs = newTag.split(/[ ,，、]/);
    
    const validTags = inputs
        .map(t => t.trim())
        .filter(t => t && !tags.includes(t)); // 去重和去空

    if (validTags.length > 0) {
      setTags(prev => [...prev, ...validTags]);
      setNewTag('');
    }
  };

  const handleGenerateData = () => {
    // 匹配您 Google Sheets 的列顺序:
    // A: 文件名 (filename)
    // B: 标题描述 (title)
    // C: 图片预览 (url)
    // D: 完整提示词 (prompt)
    // E: 标签 (tags)
    
    const fileName = file ? file.name : "image.jpg";
    const finalLink = driveLink || "请填入链接";
    const finalTitle = title || "未命名";
    const finalDesc = description || "";
    const finalTags = tags.join("，"); // 使用中文逗号

    // 生成一行数据
    // Papa.unparse 接受一个对象数组或二维数组
    // Headers: 文件名, 标题描述, 图片预览, 完整提示词, 标签
    const csvRow = Papa.unparse([[
        fileName,
        finalTitle,
        finalLink,
        finalDesc,
        finalTags
    ]], { quotes: false, delimiter: "\t" }); // 使用制表符分隔，方便直接粘贴到 Excel/Sheets

    // 为了确保粘贴效果最好，我们构造一个用制表符分隔的字符串，这是 Excel/Sheets 粘贴的标准格式
    const textForClipboard = `${fileName}\t${finalTitle}\t${finalLink}\t${finalDesc}\t${finalTags}`;

    setGeneratedCSV(textForClipboard);
  };

  const handleCopyCSV = () => {
      if (generatedCSV) {
          navigator.clipboard.writeText(generatedCSV);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
      }
  };

  const handleReset = () => {
      setFile(null);
      setPreviewUrl(null);
      setTitle('');
      setDescription('');
      setTags([]);
      setDriveLink('');
      setGeneratedCSV(null);
      setAiError(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/90 backdrop-blur-md p-4">
      <div className="bg-white w-full max-w-6xl h-[90vh] rounded-none shadow-2xl flex flex-col overflow-hidden border border-neutral-100">
        
        {/* Header */}
        <div className="flex justify-between items-center px-8 py-4 border-b border-neutral-100 bg-white">
            <div className="flex items-center gap-3">
                <div className="bg-black text-white text-xs px-2 py-1 font-serif tracking-widest">CURATOR MODE</div>
                <h2 className="text-lg font-serif text-neutral-800">策展数据生成器</h2>
            </div>
            <button onClick={onClose} className="text-neutral-400 hover:text-black transition-colors">
                <CloseIcon className="w-6 h-6" />
            </button>
        </div>

        <div className="flex flex-1 overflow-hidden relative">
            
            {/* Left: Image Preview & Upload */}
            <div className="w-full md:w-1/3 bg-museum-50 p-8 flex flex-col border-r border-neutral-100 overflow-y-auto">
                {previewUrl ? (
                    <div className="space-y-4">
                        <div className="relative shadow-wall p-3 bg-white">
                            <img 
                            src={previewUrl} 
                            alt="Preview" 
                            className="w-full h-auto object-contain block" 
                            referrerPolicy="no-referrer"
                            />
                        </div>
                        <button 
                            onClick={handleReset} 
                            className="w-full text-xs text-neutral-400 hover:text-black py-2 border border-dashed border-neutral-300 hover:border-black transition-colors"
                        >
                            清除 / 重置
                        </button>
                    </div>
                ) : (
                    <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 cursor-pointer flex flex-col items-center justify-center border-2 border-dashed border-neutral-200 hover:border-museum-accent transition-colors group bg-white min-h-[300px]"
                    >
                    <UploadIcon className="w-8 h-8 text-neutral-300 group-hover:text-museum-accent mb-4 transition-colors" />
                    <p className="text-neutral-500 font-serif text-sm tracking-widest">上传参考图 (用于AI分析)</p>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileChange} 
                        accept="image/*" 
                        className="hidden" 
                    />
                    </div>
                )}
            </div>

            {/* Middle: Metadata Form */}
            <div className="w-full md:w-1/3 p-8 flex flex-col bg-white overflow-y-auto border-r border-neutral-100">
                <div className="space-y-6">
                    
                    {/* Description */}
                    <div>
                        <div className="flex justify-between items-end mb-2">
                            <label className="text-[10px] uppercase tracking-widest text-neutral-400 font-bold">
                                1. Prompt / 提示词
                            </label>
                            <button 
                                onClick={handleAIAnalyze}
                                disabled={!description || isAnalyzing}
                                className={`text-[10px] px-3 py-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 ${aiError ? 'bg-red-50 text-red-500' : 'bg-neutral-100 hover:bg-museum-accent hover:text-white'}`}
                            >
                                {isAnalyzing ? <LoaderIcon className="w-3 h-3 animate-spin" /> : aiError ? "API Key 未配置 (请手动输入)" : "AI 生成标题和标签"}
                            </button>
                        </div>
                        <textarea 
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            className="w-full bg-neutral-50 border border-neutral-100 p-3 text-neutral-600 focus:outline-none focus:border-museum-accent h-32 resize-none text-xs font-serif leading-relaxed"
                            placeholder="输入画作描述或提示词..."
                        />
                    </div>

                    {/* Title */}
                    <div>
                        <label className="block text-[10px] uppercase tracking-widest text-neutral-400 font-bold mb-2">2. Title / 标题</label>
                        <input 
                            type="text" 
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            className="w-full bg-white border-b border-neutral-200 py-2 text-lg font-serif text-black focus:outline-none focus:border-museum-accent placeholder-neutral-200"
                            placeholder="作品名称"
                        />
                    </div>

                    {/* Drive Link */}
                    <div>
                         <label className="block text-[10px] uppercase tracking-widest text-neutral-400 font-bold mb-2">3. Google Drive Image Link</label>
                         <input 
                            type="text" 
                            value={driveLink}
                            onChange={e => setDriveLink(e.target.value)}
                            className="w-full bg-neutral-50 border border-neutral-100 py-2 px-3 text-xs font-mono text-black focus:outline-none focus:border-museum-accent"
                            placeholder="粘贴云盘分享链接 (右键文件 -> 获取链接)"
                        />
                    </div>

                    {/* Tags */}
                    <div>
                        <label className="block text-[10px] uppercase tracking-widest text-neutral-400 font-bold mb-3">4. Tags / 标签</label>
                        
                        {/* Tag Selector */}
                        <div className="mb-4">
                             <div className="flex gap-2 overflow-x-auto pb-2 mb-2">
                                {Object.keys(TAG_CATEGORIES).map(cat => (
                                    <button key={cat} onClick={() => setActiveCategory(cat)} className={`text-[10px] px-2 py-1 ${activeCategory===cat ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-500'}`}>{cat}</button>
                                ))}
                             </div>
                             {activeCategory && (
                                <div className="flex flex-wrap gap-1.5 p-3 bg-neutral-50 rounded-sm">
                                    {(TAG_CATEGORIES as any)[activeCategory].map((tag: string) => (
                                        <button key={tag} onClick={() => toggleTag(tag)} className={`text-[10px] px-2 py-1 border ${tags.includes(tag) ? 'border-museum-accent text-museum-accent bg-white' : 'border-transparent text-neutral-500 hover:bg-white'}`}>
                                            {tag}
                                        </button>
                                    ))}
                                </div>
                             )}
                        </div>

                        {/* Selected Tags */}
                        <div className="flex flex-wrap gap-2 items-center bg-neutral-50 p-3 min-h-[40px]">
                            {tags.map(tag => (
                                <span key={tag} className="text-[10px] bg-museum-accent/10 text-museum-accent px-2 py-1 flex items-center gap-1">
                                    #{tag}
                                    <button onClick={() => toggleTag(tag)} className="hover:text-black">×</button>
                                </span>
                            ))}
                            
                            {/* Custom Tag Input Area */}
                            <div className="flex items-center gap-1 border-b border-neutral-200 focus-within:border-black transition-colors bg-white px-1">
                                <input 
                                    type="text" 
                                    value={newTag}
                                    onChange={e => setNewTag(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleAddCustomTag()}
                                    className="w-32 text-[10px] py-1 bg-transparent outline-none placeholder-neutral-300"
                                    placeholder="+自定义 (顿号/逗号分隔)"
                                />
                                <button 
                                    onClick={handleAddCustomTag}
                                    className="text-neutral-400 hover:text-museum-accent p-1 transition-colors"
                                    title="添加标签"
                                >
                                    <span className="text-lg leading-none font-light">+</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right: Output Generation */}
            <div className="w-full md:w-1/3 bg-neutral-900 p-8 flex flex-col text-white">
                <div className="flex-1 flex flex-col justify-center space-y-6">
                    <div>
                        <h3 className="text-xl font-serif mb-2">数据生成</h3>
                        <p className="text-neutral-500 text-xs leading-relaxed">
                            生成可直接粘贴到 Google Sheets 的数据行 (Tab分隔)。
                        </p>
                    </div>

                    <button 
                        onClick={handleGenerateData}
                        className="w-full bg-museum-accent hover:bg-white hover:text-black text-white py-4 text-sm tracking-[0.2em] uppercase transition-all duration-300"
                    >
                        生成表格数据
                    </button>

                    {generatedCSV && (
                        <div className="animate-fade-in space-y-2">
                            <div className="flex justify-between items-center">
                                <label className="text-[10px] uppercase tracking-widest text-neutral-500">Result (Click copy & paste to Sheet)</label>
                                <button 
                                    onClick={handleCopyCSV}
                                    className="text-[10px] flex items-center gap-1 text-museum-accent hover:text-white transition-colors"
                                >
                                    {copied ? <CheckIcon className="w-3 h-3"/> : <CopyIcon className="w-3 h-3" />}
                                    {copied ? "已复制" : "一键复制"}
                                </button>
                            </div>
                            <textarea 
                                readOnly
                                value={generatedCSV}
                                className="w-full h-32 bg-neutral-800 border border-neutral-700 p-3 text-xs font-mono text-neutral-300 focus:outline-none focus:border-museum-accent resize-none whitespace-pre"
                                onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                            />
                            <p className="text-[10px] text-neutral-600 text-center">
                                对应列: 文件名 | 标题描述 | 图片预览 | 完整提示词 | 标签
                            </p>
                        </div>
                    )}
                </div>
            </div>

        </div>
      </div>
    </div>
  );
};

export default UploadModal;
