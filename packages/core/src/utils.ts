// packages/core/src/utils.ts

export function getFileType(src: string | File | Blob): string {
    if (src instanceof File) {
        return src.name.split('.').pop()?.toLowerCase() || '';
    }

    if (typeof src === 'string') {
        // 1. 先尝试从 hash 中获取假后缀 (完美解决我们 App.vue 里带 #.md 的 Blob URL)
        const hashMatch = src.match(/#\.([a-zA-Z0-9]+)$/);
        if (hashMatch) return hashMatch[1].toLowerCase();

        // 2. 正常解析常规 URL
        try {
            const url = new URL(src);
            const path = url.pathname; // 不含 ? 和 # 的干净路径
            const parts = path.split('/');
            const filename = parts[parts.length - 1];
            if (filename.includes('.')) {
                return filename.split('.').pop()?.toLowerCase() || '';
            }
        } catch {
            // 3. 降级处理 (比如传入的是相对路径 '/test.md')
            const cleanSrc = src.split('?')[0].split('#')[0];
            if (cleanSrc.includes('.')) {
                return cleanSrc.split('.').pop()?.toLowerCase() || '';
            }
        }
    }

    // 处理纯 Blob 对象
    if (src instanceof Blob) {
        const mime = src.type;
        if (mime.includes('markdown')) return 'md';
        if (mime.includes('pdf')) return 'pdf';
    }

    return '';
}

// 下面的 normalizeSource 保持不变...
export async function normalizeSource(src: string | File | Blob): Promise<string> {
    if (typeof src === 'string') return src;
    if (src instanceof File || src instanceof Blob) {
        return URL.createObjectURL(src);
    }
    return '';
}