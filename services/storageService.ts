
import { ArtPiece } from "../types";
import Papa from "papaparse";
import { GOOGLE_SHEET_CSV_URL, CURATOR_LINKS } from "../config";

// 辅助：获取 Sheet ID
const extractSheetId = (url: string): string | null => {
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
};

// 辅助：获取 GID
const extractGid = (url: string): string => {
    const hashMatch = url.match(/[#&?]gid=([0-9]+)/);
    return hashMatch ? `&gid=${hashMatch[1]}` : '&gid=0'; // Default to first sheet if missing
};

// 策略 1: GVIZ (通常 CORS 较好)
const getGvizUrl = (url: string): string => {
    const id = extractSheetId(url);
    const gid = extractGid(url);
    if (!id) return url;
    return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv${gid}`;
};

// 策略 2: Export (备用)
const getExportUrl = (url: string): string => {
    const id = extractSheetId(url);
    const gid = extractGid(url);
    if (!id) return url;
    return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid}`;
};

/**
 * URL 规范化处理
 * 1. 移除首尾空格和不可见字符
 * 2. 自动补全缺失的 https:// 协议头
 */
const normalizeUrl = (url: string): string => {
    if (!url) return '';
    // 移除零宽空格等隐形字符并 Trim
    let clean = url.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    
    // 如果已经有协议头，直接返回
    if (/^(https?:\/\/|ftp:\/\/|data:|blob:)/i.test(clean)) {
        return clean;
    }

    // 启发式检测：如果包含点且不以斜杠开头，且看起来像域名路径，自动补全 https://
    // 例如: "gd-hbimg.huaban.com/..." -> "https://gd-hbimg.huaban.com/..."
    if (clean.includes('.') && !clean.startsWith('/')) {
        return `https://${clean}`;
    }
    
    return clean;
};

/**
 * 核心稳定性修复：提取 Google Drive File ID
 * update: 增加了域名检查，防止误伤钉钉/OSS等包含 '/d/' 路径的普通 WebP 链接
 * update 2: 增加了 ID 长度校验 ({20,})，防止误伤类似 ".../d/image.jfif" 的短文件名路径
 * update 3: 如果链接包含图片后缀且不是 Drive 浏览链接，强制跳过提取，防止破坏直链
 */
const extractDriveId = (link: string): string | null => {
    if (!link) return null;
    
    // 1. 纯 ID 检查 (非 URL)
    // 如果没有斜杠和点，且长度足够，才视为纯 ID 输入
    const isUrl = link.includes('/') || link.includes('.');
    if (!isUrl) {
         const rawIdMatch = link.match(/^([a-zA-Z0-9_-]{25,})$/);
         if (rawIdMatch) return rawIdMatch[1];
    }

    // 2. URL 检查 - 必须包含 google 域名才尝试提取 Drive ID
    // 这解决了误伤 "dingtalk.com/.../d/..." 或 "alicdn.com/.../d/..." 的问题
    const isGoogle = link.includes('google.com') || link.includes('googleusercontent.com');

    if (isGoogle) {
        // Safe-guard: 如果链接以图片后缀结尾 (如 .jfif, .webp)，通常是直链，不应作为 ID 提取
        // 除非它是 Drive 的 /file/d/ 格式
        const isDriveViewer = link.includes('/file/d/');
        const hasExtension = /\.(jpg|jpeg|png|webp|gif|bmp|tiff|jfif)(\?|$)/i.test(link);

        if (hasExtension && !isDriveViewer) {
            return null;
        }

        // ID 通常是 33 字符或更长。强制匹配至少 20 个字符，避免匹配到短文件名 (如 image.jpg)
        const patterns = [
            /\/file\/d\/([a-zA-Z0-9_-]{20,})/, // Standard View Link
            /\/d\/([a-zA-Z0-9_-]{20,})/,       // Direct/LH3 Link
            /id=([a-zA-Z0-9_-]{20,})/          // ID parameter
        ];
        
        for (const pattern of patterns) {
            const match = link.match(pattern);
            if (match && match[1]) {
                return match[1];
            }
        }
    }
    
    return null;
};

// 辅助：生成固定 ID (基于字符串哈希) - 32位整数转Base36
const generateStableId = (str: string): string => {
    let hash = 0;
    const cleanStr = str.trim();
    if (cleanStr.length === 0) return 'unknown';
    
    for (let i = 0; i < cleanStr.length; i++) {
        const char = cleanStr.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    return 'art-' + Math.abs(hash).toString(36);
};

// 核心：获取画廊数据
export const fetchGalleryData = (urls: string[] = []): Promise<ArtPiece[]> => {
  const targetUrls = urls.length > 0 ? urls : [GOOGLE_SHEET_CSV_URL];
  const validUrls = targetUrls.filter(u => u && u.trim() !== '' && u !== '#');

  if (validUrls.length === 0) {
      console.warn("未配置有效的表格链接");
      return Promise.resolve([]);
  }

  // 使用 map 单独处理每个请求的错误，防止 Promise.all 因为一个失败而全部失败
  const promises = validUrls.map(url => {
      let curatorName = 'GAKING GALLERY';
      const matchedCurator = CURATOR_LINKS.find(c => c.url === url);
      if (matchedCurator) {
          curatorName = matchedCurator.name;
      }
      return fetchSingleSheet(url, curatorName).catch(err => {
          console.error(`Failed to fetch gallery data for ${curatorName} (${url}). Skipping this source. Error:`, err);
          return []; // 返回空数组，保证其他正常数据能显示
      });
  });

  return Promise.all(promises).then(results => {
      const allPieces = results.flat();
      return allPieces.reverse();
  });
};

const parseCSV = (csvText: string, curatorName: string): Promise<ArtPiece[]> => {
    return new Promise((resolve) => {
        Papa.parse(csvText, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                const pieces: ArtPiece[] = results.data
                    .map((row: any): ArtPiece | null => {
                        // 1. 字段映射
                        let rawImage = row['图片预览'] || row['Image'] || row['image'] || row['图片'] || row['图片链接'] || '';
                        
                        // Strict trimming and URL Normalization
                        if (typeof rawImage === 'string') {
                            rawImage = normalizeUrl(rawImage);
                        }
                        
                        // 允许 WebP 及其他 URL，只要是非空字符串
                        if (!rawImage || rawImage === '') {
                            return null;
                        }

                        const filename = row['文件名'] || row['File Name'] || row['filename'] || '';
                        const title = row['标题描述'] || row['Title'] || row['title'] || row['标题'] || row['标题 描述'] || '无题';
                        const description = row['完整提示词'] || row['Prompt'] || row['prompt'] || row['Description'] || row['description'] || row['提示词'] || '';
                        const tagsRaw = row['标签'] || row['Tags'] || row['tags'] || '';
                        const tags = tagsRaw.split(/[,，]/).map((t: string) => t.trim()).filter((t: string) => t && t !== '');

                        // 2. ID 和 图片 URL 处理
                        let stableId = '';
                        const manualId = row['ID'] || row['id'] || row['Id'] || row['编号'];
                        
                        // 仅当是 Google Drive 链接时，extractDriveId 才会返回 ID
                        const driveId = extractDriveId(rawImage);
                        let finalImageUrl = rawImage; // 默认为原始链接 (支持 WebP/DingTalk/JFIF)

                        if (manualId && manualId.trim() !== '') {
                            stableId = `manual-${manualId.trim()}`;
                            if (driveId) finalImageUrl = `https://lh3.googleusercontent.com/d/${driveId}`;
                        } else if (driveId) {
                            stableId = `drive-${driveId}`;
                            finalImageUrl = `https://lh3.googleusercontent.com/d/${driveId}`;
                        } else {
                            // 普通链接 (WebP, DingTalk, AliOSS, JFIF 等)
                            if (filename) {
                                stableId = generateStableId(filename);
                            } else if (title && title.trim() !== '无题' && description) {
                                const contentSeed = `${title.trim()}|${description.trim().substring(0, 50)}`;
                                stableId = generateStableId(contentSeed);
                            } else {
                                const urlNoParams = rawImage.split('?')[0];
                                stableId = generateStableId(urlNoParams);
                            }
                            // finalImageUrl 保持 rawImage，不被修改
                        }

                        return {
                            id: stableId,
                            type: 'piece', 
                            imageUrl: finalImageUrl,
                            title: title.trim(),
                            filename: filename.trim(),
                            description: description.trim(),
                            tags: tags.length > 0 ? tags : ['未分类'],
                            createdAt: Date.now(), 
                            storagePath: 'Cloud Storage',
                            aspectRatio: 1,
                            curator: curatorName
                        };
                    })
                    .filter((item): item is ArtPiece => item !== null);
                
                resolve(pieces);
            },
            error: (err: any) => {
                console.error(`CSV Parse Error:`, err);
                resolve([]);
            }
        });
    });
};

const fetchSingleSheet = async (url: string, curatorName: string): Promise<ArtPiece[]> => {
    // 检测是否误填了 HTML 浏览链接
    const isHtml = (text: string) => text.trim().toLowerCase().startsWith('<!doctype html') || text.trim().toLowerCase().startsWith('<html');

    // 1. Google Sheets 专用逻辑
    if (url.includes('google.com')) {
        const gvizUrl = getGvizUrl(url);
        try {
            const response = await fetch(gvizUrl);
            if (response.ok) {
                const text = await response.text();
                return await parseCSV(text, curatorName);
            }
        } catch (e) {
            console.warn(`GVIZ failed for ${curatorName}, trying fallback...`);
        }

        const exportUrl = getExportUrl(url);
        try {
            const response = await fetch(exportUrl);
            if (response.ok) {
                const text = await response.text();
                if (isHtml(text)) {
                     console.error(`Google Sheet Fetch returned HTML for ${curatorName}. Check permissions.`);
                     return [];
                }
                return await parseCSV(text, curatorName);
            }
        } catch (exportError) {
             console.error(`Google fetch failed for ${curatorName}`, exportError);
             return [];
        }
    }

    // 2. 通用 CSV 逻辑 (支持钉钉、本地服务器等)
    // 优先尝试直连
    try {
        const response = await fetch(url);
        if (response.ok) {
            const text = await response.text();
            if (!isHtml(text)) {
                return await parseCSV(text, curatorName);
            } else {
                 console.warn(`Direct fetch for ${curatorName} returned HTML. Likely a viewer link, attempting proxy fallback...`);
            }
        }
    } catch (directError) {
        console.warn(`Direct fetch failed for ${curatorName}, trying CORS Proxy...`);
    }

    // 3. CORS 代理回退 (解决跨域问题，针对钉钉、阿里等外部表格)
    try {
        // 使用 allorigins 代理绕过 CORS
        const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
        const response = await fetch(proxyUrl);
        if (response.ok) {
            const data = await response.json();
            const text = data.contents;
            if (!text) throw new Error("Proxy returned empty contents");
            
            if (isHtml(text)) {
                console.error(`Failed to fetch CSV for ${curatorName}: URL returned HTML (Viewer Link?). Please use a direct download link.`);
                return [];
            }
            return await parseCSV(text, curatorName);
        }
    } catch (proxyError) {
        // 不要在这里抛出异常，而是返回空数组，并打印日志
        console.error(`All fetch attempts failed for ${curatorName}. Check URL or CORS.`, proxyError);
    }

    return [];
};

export const processGoogleDriveLink = (link: string): string => {
    const id = extractDriveId(link);
    if (id) {
        return `https://lh3.googleusercontent.com/d/${id}`; 
    }
    return link;
};

export const getOptimizedImageUrl = (url: string, type: 'tiny' | 'thumbnail' | 'full' = 'thumbnail'): string => {
    if (!url) return '';

    // CASE 1: Google Drive ID-based URL (Constructed by our extractor: https://lh3.googleusercontent.com/d/ID)
    // We used this format because it is a direct download link, but it does not support =w resizing.
    // For resizing, we must use the thumbnail endpoint.
    const driveMatch = url.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
    
    if (driveMatch && driveMatch[1]) {
        const id = driveMatch[1];
        if (type === 'tiny') {
             // 20px blurred placeholder
            return `https://drive.google.com/thumbnail?id=${id}&sz=w20`;
        } else if (type === 'thumbnail') {
             // 500px thumbnail for grid
            return `https://drive.google.com/thumbnail?id=${id}&sz=w500`;
        } else {
             // Full size: stick to the direct /d/ link as it is most reliable for high quality
            return url;
        }
    }

    // CASE 2: Standard Google Photos / User Content URLs (often from Googleusercontent but NOT /d/)
    // These support dynamic resizing via =w... parameters
    if (url.includes('googleusercontent.com') && !url.includes('/d/')) {
        const baseUrl = url.split('=')[0];
        if (type === 'tiny') return `${baseUrl}=w20-rw`;
        if (type === 'thumbnail') return `${baseUrl}=w500-rw`;
        return `${baseUrl}=w2400`;
    }

    // CASE 3: Other URLs (Direct links, S3, DingTalk, etc.) - No optimization available
    return url;
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result); 
      } else {
        reject(new Error("Failed to convert file to base64"));
      }
    };
    reader.onerror = error => reject(error);
  });
};

export const getImageDimensions = (base64: string): Promise<{ width: number; height: number }> => {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = base64;
        img.onload = () => {
            resolve({ width: img.width, height: img.height });
        };
    });
};

// __EMBED_DATA_START__
// __EMBED_DATA_END__
