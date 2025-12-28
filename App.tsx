import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { HistoryItem, GenerationConfig } from './types';
import { generateVideo, generateImage, checkApiKey, promptForApiKey, optimizeUserPrompt } from './services/geminiService';
import { IconVideo, IconUser, IconImage, IconLoader, IconPlay, IconZap, IconHome, IconHistory, IconTrash, IconDice, IconMagic, IconDownload, IconEye, IconRefresh } from './components/Icons';

// --- Constants ---
const DEFAULT_VIDEO_CONFIG: GenerationConfig = {
  model: 'veo-3.1-fast-generate-preview',
  resolution: '720p',
  aspectRatio: '16:9',
  duration: '10s',
  viewpoint: '正面', // Not used for video
  count: 1
};

const DEFAULT_IMAGE_CONFIG: GenerationConfig = {
  model: 'gemini-2.5-flash-image',
  resolution: '1024x1024',
  aspectRatio: '1:1',
  duration: '10s', // Not used for image
  viewpoint: '正面',
  count: 1
};

const RANDOM_PROMPTS = [
  // 1. 动物 (Animals)
  "草原夕阳下，一只威武的狮子在岩石上休憩，金色的阳光洒在鬃毛上，眼神深邃，超高清，国家地理摄影风格，细节丰富",
  "雾气缭绕的竹林中，一只憨态可掬的大熊猫正在吃竹子，毛发蓬松，光影柔和，生态摄影，可爱治愈，4K分辨率",
  "热带雨林上空，一只色彩斑斓的金刚鹦鹉展翅飞翔，羽毛细节清晰，背景是茂密的绿色植被，充满活力，动态捕捉",
  "雪覆盖的针叶林中，一群灰狼在奔跑，眼神犀利，呼出的白气清晰可见，寒冷的氛围，电影级镜头，压迫感",
  "清澈的海水中，一只巨大的座头鲸跃出水面，水花四溅，阳光透过水面折射出光斑，震撼场面，海洋生物摄影",
  "森林深处，一只灵动的小鹿在溪边饮水，晨雾弥漫，丁达尔光效穿过树叶，梦幻童话氛围，静谧美好",

  // 2. 自然风景 (Natural Landscapes)
  "壮观的瀑布从悬崖飞流直下，落入碧绿的水潭，溅起水雾，周围是苍翠的树木，阳光穿过水雾形成彩虹，4k壁纸，长曝光摄影",
  "宁静的高山湖泊，如镜面般倒映着远处的雪山和蓝天，日出时分，山尖染上金红色，静谧唯美，广角镜头，风光大片",
  "广袤的沙漠，起伏的沙丘在星空下延伸，银河横跨天际，神秘而壮阔，极简构图，夜景摄影，冷暖对比",
  "深秋的森林，阳光穿过树梢，地面铺满红黄相间的落叶，一条蜿蜒的小径通向远方，温暖治愈的色调，油画质感",
  "极光爆发的冰原之夜，绿色的极光在空中舞动，照亮了下方的冰川和雪地，神秘莫测，天文摄影，震撼视觉",
  "春日的樱花大道，粉色的樱花漫天飞舞，街道两旁是古老的建筑，阳光明媚，浪漫唯美，日系空气感"
];

// --- IndexedDB Utilities ---
const DB_NAME = 'PhantomProDB';
const STORE_NAME = 'history_store';
const KEY = 'main_history';

const openDB = () => {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof window === 'undefined') {
        reject(new Error("No window"));
        return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
};

const saveHistoryToDB = async (history: HistoryItem[]) => {
  try {
    // SAFETY FIX: Deep clone via JSON to strip any accidental circular references 
    // or DOM nodes before saving. This prevents the "Converting circular structure to JSON" error.
    const cleanHistory = JSON.parse(JSON.stringify(history));
    
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(cleanHistory, KEY);
  } catch (err) {
    // Log a simple string message. Do NOT log the 'err' object if it potentially contains circular refs.
    console.warn("Failed to save history to DB. This is usually harmless if transient.");
  }
};

const loadHistoryFromDB = async (): Promise<HistoryItem[]> => {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(KEY);
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn("Could not load history from DB:", err);
    return [];
  }
};


// --- Shared UI Components ---

const Header = ({ onHome }: { onHome: () => void }) => (
  <header className="h-20 border-b border-brand-border bg-brand-panel flex items-center justify-between px-6 shrink-0 z-20 relative">
    <div className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity" onClick={onHome}>
      <h1 className="text-xl font-bold tracking-tight">幻影创作</h1>
    </div>
    <div className="flex items-center">
      <div className="px-4 py-1.5 rounded-full border border-brand-border bg-brand-dark text-sm font-medium text-slate-300 flex items-center gap-2">
        <IconZap className="w-4 h-4 text-yellow-500 fill-yellow-500" />
        <span className="text-green-400 font-bold">9,999</span>
      </div>
    </div>
  </header>
);

const SidebarLeft = ({ activeTab, onTabChange }: { activeTab: string, onTabChange: (tab: string) => void }) => {
  const getButtonClass = (isActive: boolean) => `
    relative w-full flex items-center gap-3 px-4 py-4 rounded-xl border overflow-hidden group cursor-pointer
    transition-all duration-75 ease-out active:scale-95
    ${isActive 
      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 border-blue-400 text-white shadow-[0_0_20px_rgba(59,130,246,0.5)]' 
      : 'bg-brand-dark border-brand-border text-slate-400 hover:border-blue-400 hover:text-slate-100 hover:shadow-[0_0_30px_rgba(59,130,246,0.4)] hover:bg-slate-800'
    }
  `;
  
  const HoverGlow = ({ isActive }: { isActive: boolean }) => {
    if (isActive) return null;
    return (
      <>
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none" />
        <div className="absolute inset-0 bg-blue-400/5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none" />
      </>
    );
  };

  const getIconClass = (isActive: boolean) => `
    w-6 h-6 relative z-10 transition-all duration-75 shrink-0
    ${isActive 
      ? 'text-white drop-shadow-[0_0_5px_rgba(255,255,255,0.5)]' 
      : 'group-hover:text-blue-400 group-hover:drop-shadow-[0_0_8px_rgba(59,130,246,0.8)]'
    }
  `;

  return (
    <aside className="w-20 md:w-52 border-r border-brand-border bg-brand-panel flex flex-col justify-between shrink-0 z-10 h-[calc(100vh-5rem)]">
      <div className="flex flex-col h-full">
        <nav className="px-4 pb-4 pt-8 space-y-4 flex-grow">
          <button onClick={() => onTabChange('home')} className={getButtonClass(activeTab === 'home')}>
            <HoverGlow isActive={activeTab === 'home'} />
            <IconHome className={getIconClass(activeTab === 'home')} />
            <span className="hidden md:block font-medium text-base relative z-10 tracking-widest whitespace-nowrap">首页</span>
          </button>

          <button onClick={() => onTabChange('video')} className={getButtonClass(activeTab === 'video')}>
            <HoverGlow isActive={activeTab === 'video'} />
            <IconVideo className={getIconClass(activeTab === 'video')} />
            <span className="hidden md:block font-medium text-base relative z-10 tracking-widest whitespace-nowrap">视频创作</span>
          </button>

          <button onClick={() => onTabChange('image')} className={getButtonClass(activeTab === 'image')}>
            <HoverGlow isActive={activeTab === 'image'} />
            <IconImage className={getIconClass(activeTab === 'image')} />
            <span className="hidden md:block font-medium text-base relative z-10 tracking-widest whitespace-nowrap">图片创作</span>
          </button>
        </nav>
        <div className="p-4 border-t border-brand-border">
          <button onClick={() => onTabChange('user')} className={getButtonClass(activeTab === 'user')}>
            <HoverGlow isActive={activeTab === 'user'} />
            <IconUser className={getIconClass(activeTab === 'user')} />
            <span className="hidden md:block font-medium text-base tracking-widest whitespace-nowrap">用户中心</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

const ProcessingOverlay = () => {
  const [percentage, setPercentage] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPercentage((prev) => {
        if (prev >= 95) return 95 + (Math.random() > 0.8 ? 1 : 0);
        return Math.min(99, prev + Math.random() * 2 + 0.5);
      });
    }, 200);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/20 backdrop-blur-[1px]">
      <div className="flex flex-col items-center gap-1.5 transform translate-y-[-2px]">
        <div className="relative">
          <div className="absolute inset-0 bg-brand-accent/40 rounded-full blur-md animate-pulse"></div>
          <IconLoader className="w-5 h-5 text-white relative z-10 drop-shadow-[0_0_5px_rgba(59,130,246,0.8)]" />
        </div>
        <span className="text-[10px] font-bold text-white/90 font-mono tracking-wider drop-shadow-md">{Math.floor(percentage)}%</span>
      </div>
      <div className="absolute bottom-0 left-0 w-full h-[3px] bg-slate-800/80">
        <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-400 shadow-[0_0_10px_rgba(59,130,246,0.6)]" style={{ width: `${percentage}%`, transition: 'width 0.2s ease-out' }} />
      </div>
    </div>
  );
};

const HistoryThumbnail = ({ item }: { item: HistoryItem }) => {
  const [mediaError, setMediaError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Reset error/loading when the media URL changes
  useEffect(() => {
    setMediaError(false);
    setLoaded(false);
  }, [item.videoUrl, item.imageUrl]);

  // 1. Processing/Pending
  if (item.status === 'processing' || item.status === 'pending') {
    return (
      <div className="absolute inset-0 w-full h-full bg-slate-800 overflow-hidden group">
        {item.thumbnailUrl ? (
          <div className="w-full h-full relative">
            <img 
              src={item.thumbnailUrl} 
              className="w-full h-full object-cover opacity-60 blur-[2px]" 
              alt="Processing Ref"
            />
            <div className="absolute inset-0 bg-black/30" />
          </div>
        ) : (
          <div className="w-full h-full bg-slate-800 animate-pulse" />
        )}
        <ProcessingOverlay />
      </div>
    );
  }

  // 2. Error State
  if (item.status === 'error') {
     return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-red-900/20 text-red-400 relative border border-red-900/30">
         <div className="z-10 bg-red-950/70 p-1.5 rounded-lg backdrop-blur-sm"><span className="text-[10px] font-bold">FAILED</span></div>
      </div>
     );
  }

  // 3. Success State
  if (item.status === 'success') {
    // Video
    if (item.type === 'video') {
        if (item.videoUrl && !mediaError) {
            // Append time hash to ensure first frame shows if server supports it, otherwise browser handles it
            const src = item.videoUrl.includes('#') ? item.videoUrl : `${item.videoUrl}#t=0.1`;
            return (
                <div className="w-full h-full bg-black relative">
                     {!loaded && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-800 z-0">
                            <IconLoader className="w-4 h-4 text-slate-500 animate-spin"/>
                        </div>
                     )}
                     <video 
                        src={src}
                        className={`w-full h-full object-cover relative z-10 transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
                        preload="metadata"
                        muted
                        playsInline
                        crossOrigin="anonymous" 
                        onLoadedData={() => setLoaded(true)}
                        onMouseOver={e => {
                            const p = e.currentTarget.play(); 
                            if(p !== undefined) p.catch(() => {});
                        }}
                        onMouseOut={e => { 
                            e.currentTarget.pause(); 
                        }}
                        onError={() => {
                            // SAFETY: Do not log the event 'e' here to avoid circular JSON error
                            setMediaError(true);
                        }}
                     />
                </div>
            );
        }
        // Fallback to Reference Image if video fails
        if (item.thumbnailUrl) {
             return (
                <div className="w-full h-full relative">
                    <img src={item.thumbnailUrl} className="w-full h-full object-cover opacity-80" alt="Ref Video Fallback" />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <IconVideo className="w-5 h-5 text-white/90 drop-shadow-md" />
                    </div>
                </div>
             );
        }
    }
    
    // Image
    if (item.type === 'image') {
        if (item.imageUrl && !mediaError) {
            return (
                <div className="w-full h-full bg-slate-800 relative">
                     {!loaded && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-800 z-0">
                            <IconLoader className="w-4 h-4 text-slate-500 animate-spin"/>
                        </div>
                     )}
                    <img 
                        src={item.imageUrl} 
                        className={`w-full h-full object-cover relative z-10 transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
                        alt={item.prompt}
                        loading="lazy"
                        onLoad={() => setLoaded(true)}
                        onError={() => {
                             // SAFETY: Do not log the event 'e' here to avoid circular JSON error
                            setMediaError(true);
                        }}
                    />
                </div>
            );
        }
        // Fallback to Reference Image if generation fails
        if (item.thumbnailUrl) {
             return <img src={item.thumbnailUrl} className="w-full h-full object-cover opacity-70 grayscale" alt="Ref Image Fallback" />;
        }
    }
  }

  // 4. Ultimate Fallback (Icon)
  return (
    <div className="w-full h-full flex items-center justify-center bg-slate-800/50">
      {item.type === 'video' ? <IconVideo className="w-6 h-6 text-slate-700"/> : <IconImage className="w-6 h-6 text-slate-700"/>}
    </div>
  );
};

const HistoryList = ({ history, title, onSelect, onClear, allowClear }: { history: HistoryItem[], title: string, onSelect: (item: HistoryItem) => void, onClear: () => void, allowClear?: boolean }) => {
  return (
    <aside className="w-80 2xl:w-96 border-l border-brand-border bg-brand-panel flex flex-col shrink-0 z-10 h-full">
      <div className="p-4 border-b border-brand-border flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-200">{title}</h2>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">{history.length} 条</span>
            {allowClear && (
              <button onClick={(e) => { e.stopPropagation(); onClear(); }} className="group flex items-center justify-center w-7 h-7 rounded-md bg-brand-dark hover:bg-red-500/20 active:scale-95 transition-all cursor-pointer border border-transparent hover:border-red-500/30">
                <IconTrash className="w-4 h-4 text-slate-500 group-hover:text-red-400 transition-colors" />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
        {history.length === 0 && (
          <div className="text-center text-slate-500 py-10 text-sm flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-full bg-brand-dark flex items-center justify-center">
              <IconHistory className="w-6 h-6 opacity-50"/>
            </div>
            暂无记录
          </div>
        )}
        {history.map((item) => (
          <div key={item.id} onClick={() => onSelect(item)} className="group cursor-pointer rounded-lg border border-brand-border bg-brand-dark overflow-hidden hover:border-brand-accent transition-all flex h-20 shadow-sm hover:shadow-md relative">
            <div className="w-24 h-full bg-slate-900 relative flex-shrink-0 border-r border-brand-border overflow-hidden">
               <HistoryThumbnail item={item} />
            </div>
            <div className="flex-1 p-2 flex flex-col justify-between min-w-0 bg-brand-dark group-hover:bg-slate-800/30 transition-colors">
              <div className="flex-1 mb-0.5"><p className="text-[11px] text-slate-300 line-clamp-2 leading-tight font-medium">{item.prompt || "无提示词"}</p></div>
              <div className="flex flex-col gap-1 mt-auto">
                 <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span className="font-mono">{new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                    <span className="opacity-70">{item.status}</span>
                 </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
};

const Lightbox = ({ url, onClose }: { url: string, onClose: () => void }) => {
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = url;
    link.download = `generated-image-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm transition-all duration-300 cursor-zoom-out"
      onClick={onClose}
    >
      <div className="relative max-w-[95vw] max-h-[95vh] flex items-center justify-center group">
        <img 
            src={url} 
            className="max-w-full max-h-full object-contain rounded shadow-2xl select-none" 
        />
        <div className="absolute top-4 right-4 flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
            <button 
                onClick={handleDownload}
                className="p-3 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/10 transition-all hover:scale-105 shadow-lg active:scale-95"
                title="下载原图"
            >
                <IconDownload className="w-5 h-5" />
            </button>
             <button 
                onClick={(e) => { e.stopPropagation(); onClose(); }}
                className="p-3 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/10 transition-all hover:scale-105 shadow-lg active:scale-95"
                title="关闭"
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
        </div>
      </div>
    </div>
  );
};

// --- MANAGER: Video Creation ---
// This component manages EVERYTHING related to Video Creation independently.
const VideoCreationManager = ({ 
  globalHistory, 
  onHistoryUpdate 
}: { 
  globalHistory: HistoryItem[], 
  onHistoryUpdate: (items: HistoryItem[] | ((prev: HistoryItem[]) => HistoryItem[])) => void 
}) => {
  const [prompt, setPrompt] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [viewingItemId, setViewingItemId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  
  const [config, setConfig] = useState<GenerationConfig>(DEFAULT_VIDEO_CONFIG);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const videoHistory = globalHistory.filter(item => item.type === 'video');
  const activeItem = videoHistory.find(item => item.id === viewingItemId);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const f = e.dataTransfer.files[0];
      if (f.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          setFile(f);
          setPreviewUrl(ev.target?.result as string);
        };
        reader.readAsDataURL(f);
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (ev) => {
        setFile(f);
        setPreviewUrl(ev.target?.result as string);
      };
      reader.readAsDataURL(f);
    }
  };

  const handleGenerate = async () => {
    if (!prompt && !file) { alert("请输入提示词或上传参考图"); return; }
    if (!(await checkApiKey())) { await promptForApiKey(); return; }

    setIsGenerating(true);
    setViewingItemId(null);

    // Capture current values to prevent race conditions in async tasks if user modifies input
    const currentPrompt = prompt;
    const currentFile = file;
    const currentConfig = { ...config };

    const batchTimestamp = Date.now();
    const count = config.count || 1;
    const newItems: HistoryItem[] = Array.from({ length: count }).map((_, index) => ({
      id: `${batchTimestamp}-${index}`,
      prompt: currentPrompt,
      videoUrl: null,
      type: 'video',
      status: 'processing',
      timestamp: batchTimestamp,
      model: currentConfig.model,
      thumbnailUrl: previewUrl || undefined,
      aspectRatio: currentConfig.aspectRatio // Save aspect ratio
    }));

    // Optimistic update
    onHistoryUpdate(prev => [...newItems, ...prev]);
    
    // Allow immediate subsequent interactions
    setIsGenerating(false);
    
    // Auto-view the first of the new batch
    if (newItems.length > 0) {
        setViewingItemId(newItems[0].id);
    }

    // Process tasks in background with Staggering to prevent Rate Limits
    newItems.forEach(async (item, index) => {
      // Stagger requests by 1.5s each to prevent API rate limits (especially for fallbacks)
      await new Promise(resolve => setTimeout(resolve, index * 1500));

      try {
        const videoUrl = await generateVideo(currentPrompt, currentFile, currentConfig);
        onHistoryUpdate(prev => prev.map(pItem => 
           pItem.id === item.id ? { ...pItem, status: 'success' as const, videoUrl } : pItem
        ));
      } catch (error) {
        console.error(error);
        onHistoryUpdate(prev => prev.map(pItem => 
           pItem.id === item.id ? { ...pItem, status: 'error' as const } : pItem
        ));
      }
    });
  };

  const handleOptimizePrompt = async () => {
    if (!prompt.trim()) return;
    setIsOptimizing(true);
    const optimized = await optimizeUserPrompt(prompt);
    setPrompt(optimized);
    setIsOptimizing(false);
  };

  const renderMainDisplay = () => {
    // Show spinner in main display only if the specifically viewing item is processing
    if (activeItem?.status === 'processing') {
        return <div className="flex flex-col items-center"><IconLoader className="w-10 h-10 animate-spin text-blue-400 mb-2"/><p>处理中...</p></div>;
    }
    if (activeItem?.status === 'success' && activeItem.videoUrl) {
        return <video src={activeItem.videoUrl} controls autoPlay loop className="w-full h-full object-contain rounded-lg shadow-lg bg-black"/>;
    }
    if (activeItem?.status === 'error') return <div className="text-red-400">生成失败</div>;
    
    // Default / "Ready" state
    return (
      <div className="text-center flex flex-col items-center justify-center">
        <div className="w-16 h-16 bg-brand-panel rounded-full flex items-center justify-center mb-4"><IconPlay className="w-8 h-8 text-brand-accent ml-1" /></div>
        <h3 className="text-lg font-medium text-slate-300">视频预览区</h3>
      </div>
    );
  };

  return (
    <div className="flex flex-1 overflow-hidden h-full">
      {lightboxUrl && <Lightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />}
      {/* Middle Content */}
      <div className="flex-1 flex flex-col p-6 min-w-0 overflow-y-auto">
        <div className="w-full flex flex-col gap-6 h-full">
            {/* Top Area: Ref + Result */}
            <div className="flex flex-col lg:flex-row gap-6 h-[45%] min-h-[300px]">
                 {/* Reference Upload */}
                 <div 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`h-full aspect-square border-2 rounded-2xl bg-brand-panel/30 transition-colors relative flex items-center justify-center group shrink-0 ${previewUrl ? 'border-brand-accent border-solid' : 'border-dashed border-brand-border hover:border-brand-accent'} ${isDragging ? '!border-brand-accent !bg-blue-500/10' : ''}`}
                 >
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileSelect}/>
                    {previewUrl ? (
                      <div className="absolute inset-0 w-full h-full flex items-center justify-center p-1">
                        <img src={previewUrl} alt="Ref" className="max-w-full max-h-full rounded-2xl shadow-sm" />
                        {/* Hover Overlay */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-2xl flex items-center justify-center gap-3 backdrop-blur-[2px]">
                            <button 
                                onClick={(e)=>{e.stopPropagation(); setLightboxUrl(previewUrl);}} 
                                className="p-2.5 bg-white/10 hover:bg-white/20 rounded-full text-white border border-white/20 transition-all hover:scale-105"
                                title="放大查看"
                            >
                                <IconEye className="w-5 h-5"/>
                            </button>
                            <button 
                                onClick={(e)=>{e.stopPropagation(); fileInputRef.current?.click();}} 
                                className="p-2.5 bg-white/10 hover:bg-white/20 rounded-full text-white border border-white/20 transition-all hover:scale-105"
                                title="替换图片"
                            >
                                <IconRefresh className="w-5 h-5"/>
                            </button>
                            <button 
                                onClick={(e)=>{e.stopPropagation(); setFile(null); setPreviewUrl(null);}} 
                                className="p-2.5 bg-white/10 hover:bg-red-500/80 rounded-full text-white border border-white/20 transition-all hover:scale-105"
                                title="删除"
                            >
                                <IconTrash className="w-5 h-5"/>
                            </button>
                        </div>
                      </div>
                    ) : (
                      <div onClick={()=>fileInputRef.current?.click()} className="cursor-pointer text-center flex flex-col items-center">
                        <IconImage className="w-8 h-8 mb-2 text-slate-500 group-hover:text-brand-accent transition-colors"/>
                        <span className="text-slate-400 font-medium">上传参考图</span>
                        <span className="text-slate-500 text-xs mt-1">(用于风格 / 主体一致性)</span>
                      </div>
                    )}
                 </div>
                 {/* Result View */}
                 <div className="flex-1 border-2 border-dashed border-brand-border rounded-2xl bg-brand-panel/30 flex items-center justify-center overflow-hidden relative p-2">
                    {renderMainDisplay()}
                 </div>
            </div>

            {/* Bottom Area: Controls */}
            <div className="flex-1 bg-brand-panel rounded-2xl border border-brand-border p-6 flex flex-col">
                <div className="relative group flex-1 flex flex-col mb-6">
                    <textarea 
                        value={prompt} 
                        onChange={(e)=>setPrompt(e.target.value)} 
                        placeholder="描述视频内容..." 
                        className="w-full h-full bg-brand-dark border border-brand-border rounded-xl p-4 pr-24 text-slate-200 resize-none focus:border-brand-accent focus:outline-none"
                    />
                     <div className="absolute bottom-3 right-3 flex gap-2">
                       <button onClick={(e)=>{e.preventDefault(); setPrompt(RANDOM_PROMPTS[Math.floor(Math.random()*RANDOM_PROMPTS.length)])}} className="p-2 bg-brand-panel border border-brand-border rounded-lg hover:text-white text-slate-400"><IconDice className="w-4 h-4"/></button>
                       <button onClick={handleOptimizePrompt} disabled={isOptimizing} className="p-2 bg-brand-panel border border-brand-border rounded-lg hover:text-purple-300 text-slate-400">{isOptimizing?<IconLoader className="w-4 h-4"/>:<IconMagic className="w-4 h-4"/>}</button>
                     </div>
                </div>
                {/* Video Specific Controls */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-brand-border pt-6">
                    <div className="flex flex-wrap gap-4 items-center">
                        <select value={config.model} onChange={(e)=>setConfig({...config, model: e.target.value})} className="bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-accent">
                            <option value="veo3">Veo</option>
                            <option value="sora-2">Sora</option>
                        </select>
                        <select value={config.duration} onChange={(e)=>setConfig({...config, duration: e.target.value})} className="bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-accent">
                            <option value="10s">10s</option>
                            <option value="15s">15s</option>
                        </select>
                        <select value={config.aspectRatio} onChange={(e)=>setConfig({...config, aspectRatio: e.target.value})} className="bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-accent">
                            <option value="16:9">16:9</option>
                            <option value="9:16">9:16</option>
                        </select>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-400">数量</span>
                            <input type="range" min="1" max="5" value={config.count} onChange={(e)=>setConfig({...config, count: parseInt(e.target.value)})} className="w-20 h-1.5 bg-brand-dark rounded-lg appearance-none cursor-pointer accent-brand-accent" />
                            <span className="text-xs bg-brand-dark px-2 py-0.5 rounded border border-brand-border">{config.count}</span>
                        </div>
                    </div>
                    <button onClick={handleGenerate} disabled={isGenerating} className={`h-10 px-6 rounded-lg font-bold text-white transition-all ${isGenerating ? 'bg-slate-700' : 'bg-blue-600 hover:bg-blue-500'}`}>
                        {isGenerating ? '生成中...' : '生成视频'}
                    </button>
                </div>
            </div>
        </div>
      </div>
      
      {/* Video History Sidebar (Independent) */}
      <HistoryList 
         history={videoHistory} 
         title="视频历史" 
         onSelect={(item) => {
             setViewingItemId(item.id);
             // When selecting history, restore prompt
             setPrompt(item.prompt);
         }} 
         onClear={() => {
             if(confirm('清空视频历史？')) onHistoryUpdate(prev => prev.filter(h => h.type !== 'video'));
         }}
         allowClear={true}
      />
    </div>
  );
};

// --- MANAGER: Image Creation ---
// This component manages EVERYTHING related to Image Creation independently.
const ImageCreationManager = ({ 
  globalHistory, 
  onHistoryUpdate 
}: { 
  globalHistory: HistoryItem[], 
  onHistoryUpdate: (items: HistoryItem[] | ((prev: HistoryItem[]) => HistoryItem[])) => void 
}) => {
  const [prompt, setPrompt] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [viewingItemId, setViewingItemId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  
  const [config, setConfig] = useState<GenerationConfig>(DEFAULT_IMAGE_CONFIG);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const imageHistory = globalHistory.filter(item => item.type === 'image');
  const activeItem = imageHistory.find(item => item.id === viewingItemId);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const f = e.dataTransfer.files[0];
      if (f.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          setFile(f);
          setPreviewUrl(ev.target?.result as string);
        };
        reader.readAsDataURL(f);
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (ev) => {
        setFile(f);
        setPreviewUrl(ev.target?.result as string);
      };
      reader.readAsDataURL(f);
    }
  };

  const handleGenerate = async () => {
    if (!prompt && !file) { alert("请输入提示词或上传参考图"); return; }
    if (!(await checkApiKey())) { await promptForApiKey(); return; }

    setIsGenerating(true);
    setViewingItemId(null);

    // Capture current values
    const currentPrompt = prompt;
    const currentFile = file;
    const currentConfig = { ...config };

    const batchTimestamp = Date.now();
    const count = config.count || 1;
    const newItems: HistoryItem[] = Array.from({ length: count }).map((_, index) => ({
      id: `${batchTimestamp}-${index}`,
      prompt: currentPrompt,
      imageUrl: null,
      videoUrl: null, // Required field
      type: 'image',
      status: 'processing',
      timestamp: batchTimestamp,
      model: currentConfig.model,
      thumbnailUrl: previewUrl || undefined,
      aspectRatio: currentConfig.aspectRatio // Save aspect ratio
    }));

    // Optimistic update
    onHistoryUpdate(prev => [...newItems, ...prev]);

    // Release UI immediately
    setIsGenerating(false);

    // Auto-view the first of the new batch
    if (newItems.length > 0) {
        setViewingItemId(newItems[0].id);
    }

    // Process background tasks with Staggering
    newItems.forEach(async (item, index) => {
      // Stagger requests by 1.5s each to prevent API rate limits (especially for fallbacks)
      await new Promise(resolve => setTimeout(resolve, index * 1500));

      try {
        const imageUrl = await generateImage(currentPrompt, currentConfig);
        onHistoryUpdate(prev => prev.map(pItem => 
           pItem.id === item.id ? { ...pItem, status: 'success' as const, imageUrl } : pItem
        ));
      } catch (error) {
        console.error(error);
        onHistoryUpdate(prev => prev.map(pItem => 
           pItem.id === item.id ? { ...pItem, status: 'error' as const } : pItem
        ));
      }
    });
  };

  const handleOptimizePrompt = async () => {
    if (!prompt.trim()) return;
    setIsOptimizing(true);
    const optimized = await optimizeUserPrompt(prompt);
    setPrompt(optimized);
    setIsOptimizing(false);
  };

  const renderMainDisplay = () => {
    // Show spinner only if specifically viewing the processing item
    if (activeItem?.status === 'processing') {
        return <div className="flex flex-col items-center"><IconLoader className="w-10 h-10 animate-spin text-blue-400 mb-2"/><p>处理中...</p></div>;
    }
    if (activeItem?.status === 'success' && activeItem.imageUrl) {
        return (
            <div 
                className="relative group cursor-zoom-in w-full h-full flex items-center justify-center"
                onClick={() => setLightboxUrl(activeItem.imageUrl!)}
            >
                <img 
                    src={activeItem.imageUrl} 
                    alt="Generated" 
                    className="max-w-full max-h-full rounded-xl shadow-lg transition-transform duration-300 group-hover:scale-[1.01]"
                />
            </div>
        );
    }
    if (activeItem?.status === 'error') return <div className="text-red-400">生成失败</div>;
    
    return (
      <div className="text-center flex flex-col items-center justify-center">
        <div className="w-16 h-16 bg-brand-panel rounded-full flex items-center justify-center mb-4"><IconImage className="w-8 h-8 text-brand-accent" /></div>
        <h3 className="text-lg font-medium text-slate-300">图片预览区</h3>
      </div>
    );
  };

  return (
    <div className="flex flex-1 overflow-hidden h-full">
      {lightboxUrl && <Lightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />}
      {/* Middle Content */}
      <div className="flex-1 flex flex-col p-6 min-w-0 overflow-y-auto">
        <div className="w-full flex flex-col gap-6 h-full">
            {/* Top Area: Ref + Result */}
            <div className="flex flex-col lg:flex-row gap-6 h-[45%] min-h-[300px]">
                 {/* Reference Upload */}
                 <div 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`h-full aspect-square border-2 rounded-2xl bg-brand-panel/30 transition-colors relative flex items-center justify-center group shrink-0 ${previewUrl ? 'border-brand-accent border-solid' : 'border-dashed border-brand-border hover:border-brand-accent'} ${isDragging ? '!border-brand-accent !bg-blue-500/10' : ''}`}
                 >
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileSelect}/>
                    {previewUrl ? (
                      <div className="absolute inset-0 w-full h-full flex items-center justify-center p-1">
                        <img src={previewUrl} alt="Ref" className="max-w-full max-h-full rounded-2xl shadow-sm" />
                        {/* Hover Overlay */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-2xl flex items-center justify-center gap-3 backdrop-blur-[2px]">
                            <button 
                                onClick={(e)=>{e.stopPropagation(); setLightboxUrl(previewUrl);}} 
                                className="p-2.5 bg-white/10 hover:bg-white/20 rounded-full text-white border border-white/20 transition-all hover:scale-105"
                                title="放大查看"
                            >
                                <IconEye className="w-5 h-5"/>
                            </button>
                            <button 
                                onClick={(e)=>{e.stopPropagation(); fileInputRef.current?.click();}} 
                                className="p-2.5 bg-white/10 hover:bg-white/20 rounded-full text-white border border-white/20 transition-all hover:scale-105"
                                title="替换图片"
                            >
                                <IconRefresh className="w-5 h-5"/>
                            </button>
                            <button 
                                onClick={(e)=>{e.stopPropagation(); setFile(null); setPreviewUrl(null);}} 
                                className="p-2.5 bg-white/10 hover:bg-red-500/80 rounded-full text-white border border-white/20 transition-all hover:scale-105"
                                title="删除"
                            >
                                <IconTrash className="w-5 h-5"/>
                            </button>
                        </div>
                      </div>
                    ) : (
                      <div onClick={()=>fileInputRef.current?.click()} className="cursor-pointer text-center flex flex-col items-center">
                        <IconImage className="w-8 h-8 mb-2 text-slate-500 group-hover:text-brand-accent transition-colors"/>
                        <span className="text-slate-400 font-medium">上传参考图</span>
                        <span className="text-slate-500 text-xs mt-1">(用于风格 / 主体一致性)</span>
                      </div>
                    )}
                 </div>
                 {/* Result View */}
                 <div className="flex-1 border-2 border-dashed border-brand-border rounded-2xl bg-brand-panel/30 flex items-center justify-center overflow-hidden relative p-2">
                    {renderMainDisplay()}
                 </div>
            </div>

            {/* Bottom Area: Controls */}
            <div className="flex-1 bg-brand-panel rounded-2xl border border-brand-border p-6 flex flex-col">
                <div className="relative group flex-1 flex flex-col mb-6">
                    <textarea 
                        value={prompt} 
                        onChange={(e)=>setPrompt(e.target.value)} 
                        placeholder="描述图片内容..." 
                        className="w-full h-full bg-brand-dark border border-brand-border rounded-xl p-4 pr-24 text-slate-200 resize-none focus:border-brand-accent focus:outline-none"
                    />
                     <div className="absolute bottom-3 right-3 flex gap-2">
                       <button onClick={(e)=>{e.preventDefault(); setPrompt(RANDOM_PROMPTS[Math.floor(Math.random()*RANDOM_PROMPTS.length)])}} className="p-2 bg-brand-panel border border-brand-border rounded-lg hover:text-white text-slate-400"><IconDice className="w-4 h-4"/></button>
                       <button onClick={handleOptimizePrompt} disabled={isOptimizing} className="p-2 bg-brand-panel border border-brand-border rounded-lg hover:text-purple-300 text-slate-400">{isOptimizing?<IconLoader className="w-4 h-4"/>:<IconMagic className="w-4 h-4"/>}</button>
                     </div>
                </div>
                {/* Image Specific Controls */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-brand-border pt-6">
                    <div className="flex flex-wrap gap-4 items-center">
                        <select value={config.model} onChange={(e)=>setConfig({...config, model: e.target.value})} className="bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-accent">
                            <option value="gemini-2.5-flash-image">Gemini Flash</option>
                        </select>
                        <select value={config.viewpoint} onChange={(e)=>setConfig({...config, viewpoint: e.target.value})} className="bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-accent">
                            <option value="正面">正面</option>
                            <option value="俯拍">俯拍</option>
                            <option value="仰拍">仰拍</option>
                        </select>
                        <select value={config.aspectRatio} onChange={(e)=>setConfig({...config, aspectRatio: e.target.value})} className="bg-brand-dark border border-brand-border rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-brand-accent">
                            <option value="1:1">1:1</option>
                            <option value="16:9">16:9</option>
                            <option value="9:16">9:16</option>
                        </select>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-400">数量</span>
                            <input type="range" min="1" max="5" value={config.count} onChange={(e)=>setConfig({...config, count: parseInt(e.target.value)})} className="w-20 h-1.5 bg-brand-dark rounded-lg appearance-none cursor-pointer accent-brand-accent" />
                            <span className="text-xs bg-brand-dark px-2 py-0.5 rounded border border-brand-border">{config.count}</span>
                        </div>
                    </div>
                    <button onClick={handleGenerate} disabled={isGenerating} className={`h-10 px-6 rounded-lg font-bold text-white transition-all ${isGenerating ? 'bg-slate-700' : 'bg-blue-600 hover:bg-blue-500'}`}>
                        {isGenerating ? '生成中...' : '生成图片'}
                    </button>
                </div>
            </div>
        </div>
      </div>
      
      {/* Image History Sidebar (Independent) */}
      <HistoryList 
         history={imageHistory} 
         title="图片历史" 
         onSelect={(item) => {
             setViewingItemId(item.id);
             setPrompt(item.prompt);
         }} 
         onClear={() => {
             if(confirm('清空图片历史？')) onHistoryUpdate(prev => prev.filter(h => h.type !== 'image'));
         }}
         allowClear={true}
      />
    </div>
  );
};


// --- Main App Shell ---

const HomeView = ({ onNavigate }: { onNavigate: (tab: string) => void }) => (
  <div className="h-full w-full flex items-center justify-center gap-8 md:gap-16 p-8 animate-fade-in bg-brand-dark">
    <button 
      onClick={() => onNavigate('video')}
      className="group w-64 h-64 md:w-80 md:h-80 rounded-3xl bg-brand-panel border-2 border-brand-border hover:border-blue-400 hover:shadow-[0_0_60px_rgba(59,130,246,0.3)] transition-all duration-300 flex flex-col items-center justify-center gap-6 md:gap-8 relative overflow-hidden active:scale-95"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="absolute inset-0 bg-brand-accent/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="w-24 h-24 md:w-32 md:h-32 bg-brand-dark rounded-full flex items-center justify-center group-hover:scale-110 transition-all duration-300 border border-brand-border group-hover:border-blue-400 group-hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] relative z-10 shadow-xl">
        <IconVideo className="w-12 h-12 md:w-16 md:h-16 text-brand-accent transition-all duration-300 group-hover:text-blue-400 group-hover:drop-shadow-[0_0_15px_rgba(59,130,246,0.8)]" />
      </div>
      <span className="text-2xl md:text-3xl font-bold text-slate-200 tracking-[0.2em] group-hover:text-white group-hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] relative z-10 transition-all duration-300">视频创作</span>
    </button>

    <button 
      onClick={() => onNavigate('image')}
      className="group w-64 h-64 md:w-80 md:h-80 rounded-3xl bg-brand-panel border-2 border-brand-border hover:border-blue-400 hover:shadow-[0_0_60px_rgba(59,130,246,0.3)] transition-all duration-300 flex flex-col items-center justify-center gap-6 md:gap-8 relative overflow-hidden active:scale-95"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="absolute inset-0 bg-brand-accent/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="w-24 h-24 md:w-32 md:h-32 bg-brand-dark rounded-full flex items-center justify-center group-hover:scale-110 transition-all duration-300 border border-brand-border group-hover:border-blue-400 group-hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] relative z-10 shadow-xl">
        <IconImage className="w-12 h-12 md:w-16 md:h-16 text-brand-accent transition-all duration-300 group-hover:text-blue-400 group-hover:drop-shadow-[0_0_15px_rgba(59,130,246,0.8)]" />
      </div>
      <span className="text-2xl md:text-3xl font-bold text-slate-200 tracking-[0.2em] group-hover:text-white group-hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] relative z-10 transition-all duration-300">图片创作</span>
    </button>
  </div>
);

const App = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistoryLoaded, setIsHistoryLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadHistoryFromDB().then(data => {
      if (mounted) {
        setHistory(data);
        setIsHistoryLoaded(true);
      }
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (isHistoryLoaded) {
      saveHistoryToDB(history);
    }
  }, [history, isHistoryLoaded]);

  // Update history from children managers
  const handleHistoryUpdate = (newHistory: HistoryItem[] | ((prev: HistoryItem[]) => HistoryItem[])) => {
      setHistory(newHistory);
  };

  return (
    <div className="flex flex-col h-screen font-sans antialiased">
      <Header onHome={() => setActiveTab('home')} />
      <div className="flex flex-1 overflow-hidden h-[calc(100vh-5rem)]">
        <SidebarLeft activeTab={activeTab} onTabChange={setActiveTab} />
        
        {/* We keep instances alive by toggling visibility */}
        <div className="flex-1 flex flex-col relative bg-brand-dark overflow-hidden z-0 h-full">
            {activeTab === 'home' && <HomeView onNavigate={setActiveTab} />}
            
            <div className={`w-full h-full ${activeTab === 'video' ? 'flex' : 'hidden'}`}>
                <VideoCreationManager globalHistory={history} onHistoryUpdate={handleHistoryUpdate} />
            </div>

            <div className={`w-full h-full ${activeTab === 'image' ? 'flex' : 'hidden'}`}>
                <ImageCreationManager globalHistory={history} onHistoryUpdate={handleHistoryUpdate} />
            </div>

            {activeTab === 'user' && (
                <div className="flex items-center justify-center w-full h-full text-slate-500">
                    用户中心开发中...
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default App;

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);