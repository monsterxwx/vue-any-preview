<!-- packages/docx/src/index.vue -->
<template>
  <div class="docx-viewer-container" v-loading="loading">
    
    <!-- 顶部工具栏 -->
    <div class="docx-toolbar" v-if="!loading">
      <span class="mode-text">沉浸式 A4 阅读模式</span>
    </div>

    <!-- 核心渲染区 -->
    <div class="docx-scroll-wrapper">
      <!-- 这个容器将被 docx-preview 接管 -->
      <div ref="docxContainer" class="docx-render-target"></div>
    </div>
    
  </div>
</template>

<script setup lang="ts">
import { ref, watch, shallowRef } from 'vue';
import { renderAsync } from 'docx-preview';

const props = defineProps<{ src: string | File | Blob }>();
const emit = defineEmits(['success', 'error']);

const docxContainer = ref<HTMLElement | null>(null);
const loading = ref(false);

const loadDocx = async (source: string | File | Blob) => {
  if (!docxContainer.value) return;
  loading.value = true;
  
  try {
    // docx-preview 需要 Blob 或 ArrayBuffer
    let blobData: Blob;
    
    if (source instanceof File || source instanceof Blob) {
      blobData = source;
    } else {
      const res = await fetch(source);
      if (!res.ok) throw new Error('网络请求失败');
      blobData = await res.blob();
    }

    // 清空上次的渲染
    docxContainer.value.innerHTML = '';

    // 调用底层库进行渲染
    await renderAsync(blobData, docxContainer.value, docxContainer.value, {
      className: 'vue-any-preview-docx', // 统一的类名前缀，防止全局样式污染
      inWrapper: true,       // 启用外层包裹，模拟纸张
      ignoreWidth: false,    // 保留 Word 原本的页面宽度
      ignoreHeight: false,   // 保留 Word 原本的页面高度
      ignoreFonts: false,    // 保留内置字体
      breakPages: true,      // 完美还原 Word 的分页符
      ignoreLastRenderedPageBreak: false,
      experimental: true,    // 开启实验性功能（支持更多复杂公式和图表）
    });

    emit('success', { type: 'docx' });
  } catch (err: any) {
    emit('error', 'Docx 解析失败: ' + err.message);
  } finally {
    loading.value = false;
  }
};

watch(() => props.src, (newSrc) => {
  if (newSrc) {
    // 给 Vue 一点时间挂载 DOM
    setTimeout(() => loadDocx(newSrc), 0);
  }
}, { immediate: true });
</script>

<style scoped>
.docx-viewer-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #f0f2f5; /* 经典的 Word 外部灰背景 */
}

/* 顶部状态栏 */
.docx-toolbar {
  height: 40px;
  background-color: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  padding: 0 16px;
  box-shadow: 0 1px 2px rgba(0,0,0,0.05);
  z-index: 10;
}

.mode-text {
  font-size: 13px;
  color: #2b579a; /* 经典的 Word 蓝 */
  font-weight: bold;
}

/* 滚动区域 */
.docx-scroll-wrapper {
  flex: 1;
  overflow-y: auto;
  padding: 24px 0;
  /* 平滑滚动 */
  scroll-behavior: smooth;
}

/* 
 * 深度覆盖 docx-preview 的默认样式，打造极致 A4 观感！
 * 使用 :deep() 穿透 scoped，因为内部的 DOM 是 js 动态生成的
 */
:deep(.vue-any-preview-docx-wrapper) {
  background-color: transparent !important;
  padding: 0 !important;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px; /* 每一页之间的间距 */
}

:deep(.vue-any-preview-docx) {
  background-color: white !important;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15) !important; /* 纸张的高级阴影 */
  border-radius: 2px;
  /* 确保超长文字不会撑破 A4 纸 */
  word-wrap: break-word; 
}
</style>