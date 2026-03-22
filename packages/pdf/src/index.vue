<!-- packages/pdf/src/index.vue -->
<template>
  <div class="pdf-viewer-container" ref="containerRef">
    
    <!-- 悬浮工具栏 -->
    <div class="pdf-toolbar" v-if="numPages > 0">
      <!-- 缩放控制 -->
      <div class="tool-group">
        <button class="icon-btn" @click="changeScale(-0.2)" :disabled="scale <= 0.5" title="缩小">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
        </button>
        <span class="zoom-text">{{ Math.round(scale * 100) }}%</span>
        <button class="icon-btn" @click="changeScale(0.2)" :disabled="scale >= 3.0" title="放大">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>
        </button>
      </div>

      <div class="divider"></div>

      <!-- 页码跳转 -->
      <div class="tool-group">
        <input 
        ref="pageInputRef"
          type="number" 
          :value="inputPage" 
          @change="jumpToPage" 
          @keyup.enter="jumpToPage" 
          min="1" 
          :max="numPages" 
          class="page-input"
          title="输入页码并回车"
        />
        <span class="page-text">/ {{ numPages }}</span>
      </div>
    </div>

    <!-- PDF 容器 -->
    <div class="pdf-doc-wrapper" v-if="numPages > 0">
      <div 
        v-for="pageIndex in numPages" 
        :key="pageIndex"
        class="pdf-page-wrapper"
        :id="`pdf-page-wrapper-${pageIndex}`"
        :data-page="pageIndex"
        :style="{ minHeight: `${800 * (scale / 1.5)}px` }" 
      >
        <!-- 仅当进入视口时才渲染 Canvas -->
        <canvas 
          v-if="visiblePages.has(pageIndex)" 
          :id="`pdf-canvas-${pageIndex}`"
          class="pdf-canvas"
        ></canvas>
        <div v-else class="page-skeleton">
          <span class="loading-text">加载第 {{ pageIndex }} 页...</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount, shallowRef } from 'vue';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerSrc from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;

const props = defineProps<{ src: string }>();
const emit = defineEmits(['success', 'error', 'progress']);

const containerRef = ref<HTMLElement | null>(null);
const pdfDoc = shallowRef<pdfjsLib.PDFDocumentProxy | null>(null);
const numPages = ref(0);
const visiblePages = ref<Set<number>>(new Set());
const pageInputRef = ref<HTMLInputElement | null>(null);

// --- 新增状态：缩放与页码 ---
const scale = ref(1.2); // 默认缩放比例
const currentPage = ref(1);
const inputPage = ref(1); // 工具栏输入框的值

let observer: IntersectionObserver | null = null;

const loadPDF = async (url: string) => {
  try {
    const loadingTask = pdfjsLib.getDocument(url);
    loadingTask.onProgress = (progress) => {
      emit('progress', Math.round((progress.loaded / progress.total) * 100));
    };

    pdfDoc.value = await loadingTask.promise;
    numPages.value = pdfDoc.value.numPages;
    
    // 初始化状态
    scale.value = 1.2;
    currentPage.value = 1;
    inputPage.value = 1;
    visiblePages.value.clear();

    emit('success', { type: 'pdf', pages: numPages.value });
    
    // 延迟初始化监听器，等待 DOM 挂载
    setTimeout(initObserver, 100);
  } catch (err: any) {
    emit('error', 'PDF加载失败: ' + err.message);
  }
};

// 核心逻辑：虚拟列表/懒加载视口监听
const initObserver = () => {
  if (observer) observer.disconnect();
  
  observer = new IntersectionObserver((entries) => {
    const newVisible = new Set(visiblePages.value);
    
    entries.forEach(entry => {
      const pageNum = Number((entry.target as HTMLElement).dataset.page);
      if (entry.isIntersecting) {
        newVisible.add(pageNum);
        renderPage(pageNum);
      } else {
        newVisible.delete(pageNum);
      }
    });
    
    visiblePages.value = newVisible;

    // 推算当前阅读的页码（取视口内最小的页码，即最上方的一页）
    if (newVisible.size > 0) {
      const minPage = Math.min(...Array.from(newVisible));
      if (currentPage.value !== minPage) {
        currentPage.value = minPage;
        // 【关键修复】只有当用户没有聚焦在输入框打字时，才去同步更新输入框的数字
        if (document.activeElement !== pageInputRef.value) {
          inputPage.value = minPage;
        }
      }
    }
  }, {
    root: containerRef.value,
    rootMargin: '100% 0px 100% 0px', // 上下缓冲 1 个屏幕的高度
    threshold: 0.01
  });

  // 观察所有 Wrapper
  for (let i = 1; i <= numPages.value; i++) {
    const el = document.getElementById(`pdf-page-wrapper-${i}`);
    if (el) observer.observe(el);
  }
};

const renderPage = async (pageNumber: number) => {
  if (!pdfDoc.value) return;
  await new Promise(resolve => setTimeout(resolve, 0)); // 等待 v-if 挂载
  
  const canvas = document.getElementById(`pdf-canvas-${pageNumber}`) as HTMLCanvasElement;
  if (!canvas) return; 

  const page = await pdfDoc.value.getPage(pageNumber);
  const pixelRatio = window.devicePixelRatio || 1;
  
  // 使用当前的 scale 计算视口大小
  const viewport = page.getViewport({ scale: scale.value });

  canvas.width = viewport.width * pixelRatio;
  canvas.height = viewport.height * pixelRatio;
  canvas.style.width = `${viewport.width}px`;
  canvas.style.height = `${viewport.height}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  
  // 清空上一次的渲染残留（解决缩放时的重影问题）
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(pixelRatio, pixelRatio);

  const renderContext = { canvasContext: ctx, viewport };

  try {
    await page.render(renderContext).promise;
  } catch (e) { /* 渲染取消忽略 */ }
};

// --- 新增动作：调整缩放 ---
const changeScale = (delta: number) => {
  const newScale = Number((scale.value + delta).toFixed(1));
  if (newScale >= 0.5 && newScale <= 3.0) {
    scale.value = newScale;
    // 比例改变后，强行重绘当前视野内存在的页面！极度节省性能！
    visiblePages.value.forEach(pageNum => renderPage(pageNum));
  }
};

// --- 新增动作：跳转页码 ---
const jumpToPage = (e: Event) => {
  // 直接从原生事件对象中拿到最新输入的值！无视 Vue 绑定的延迟
  const targetVal = (e.target as HTMLInputElement).value;
  let target = Number(targetVal);
  
  if (isNaN(target) || target < 1) target = 1;
  if (target > numPages.value) target = numPages.value;
  
  inputPage.value = target; // 修正合法输入并回显
  
  const el = document.getElementById(`pdf-page-wrapper-${target}`);
  if (el && containerRef.value) {
    // 【关键修复】跳页时强制让输入框失去焦点，防止和滚动监听冲突！
    pageInputRef.value?.blur(); 
    
    // 如果跨度太大（比如1跳到500），smooth 滚动会很慢且耗性能，改为瞬间跳转 'auto'
    const isFar = Math.abs(currentPage.value - target) > 10;
    el.scrollIntoView({ behavior: isFar ? 'auto' : 'smooth', block: 'start' });
  }
};


watch(() => props.src, (newUrl) => {
  if (newUrl) loadPDF(newUrl);
}, { immediate: true });

onBeforeUnmount(() => {
  if (observer) observer.disconnect();
  if (pdfDoc.value) pdfDoc.value.destroy();
});
</script>

<style scoped>
.pdf-viewer-container {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  background-color: #525659;
  position: relative; /* 为悬浮工具栏提供定位基准 */
  scroll-behavior: smooth;
}

/* ================= 悬浮工具栏样式 ================= */
.pdf-toolbar {
  position: sticky; /* 吸顶定位 */
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  
  background-color: rgba(30, 30, 30, 0.85);
  backdrop-filter: blur(8px);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  color: #fff;
  transition: opacity 0.3s;
}

/* 鼠标不在容器里时，工具栏半透明淡化 */
.pdf-viewer-container:not(:hover) .pdf-toolbar {
  opacity: 0.3;
}
.pdf-toolbar:hover {
  opacity: 1 !important;
}

.tool-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon-btn {
  background: none;
  border: none;
  color: #fff;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}
.icon-btn:hover:not(:disabled) {
  background-color: rgba(255, 255, 255, 0.2);
}
.icon-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.zoom-text {
  font-size: 13px;
  min-width: 40px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.divider {
  width: 1px;
  height: 16px;
  background-color: rgba(255, 255, 255, 0.3);
}

.page-input {
  width: 46px;
  height: 24px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #fff;
  border-radius: 4px;
  text-align: center;
  font-size: 13px;
  outline: none;
  font-variant-numeric: tabular-nums;
}
.page-input:focus {
  border-color: #3b82f6;
  background: rgba(255, 255, 255, 0.2);
}
/* 隐藏输入框的上下箭头 */
.page-input::-webkit-outer-spin-button,
.page-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.page-text {
  font-size: 13px;
  color: #ccc;
}

/* ================= PDF 页面容器样式 ================= */
.pdf-doc-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 20px 0 60px 0; /* 底部多留点空间 */
}

.pdf-page-wrapper {
  position: relative;
  background: #fff;
  box-shadow: 0 2px 10px rgba(0,0,0,0.2);
  display: flex;
  justify-content: center;
  align-items: center;
  transition: min-height 0.2s; /* 缩放时容器高度有过渡动画 */
}

.pdf-canvas {
  display: block;
}

.page-skeleton {
  color: #999;
  font-size: 14px;
  position: absolute;
}
</style>