<!-- packages/pptx/src/index.vue -->
<template>
  <div class="pptx-viewer-container" v-loading="loading">
    <!-- 顶部状态栏 -->
    <div class="pptx-toolbar" v-if="!loading">
      <span class="mode-text">幻灯片预览模式 (纯前端)</span>
    </div>

    <!-- 核心渲染区 -->
    <div class="pptx-scroll-wrapper">
      <div ref="pptxContainer" class="pptx-render-target"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue';
// 引入 pptx-preview 的初始化方法
import { init } from 'pptx-preview';

const props = defineProps<{ src: string | File | Blob }>();
const emit = defineEmits(['success', 'error']);

const pptxContainer = ref<HTMLElement | null>(null);
const loading = ref(false);

// 保存预览器实例
let pptxPreviewer: any = null;

const loadPptx = async (source: string | File | Blob) => {
  if (!pptxContainer.value) return;
  loading.value = true;
  
  try {
    // pptx-preview 核心需要 ArrayBuffer 格式的数据
    let arrayBuffer: ArrayBuffer;
    
    if (source instanceof File || source instanceof Blob) {
      arrayBuffer = await source.arrayBuffer();
    } else {
      const res = await fetch(source);
      if (!res.ok) throw new Error('网络请求失败');
      arrayBuffer = await res.arrayBuffer();
    }

    // 清空上次的渲染 DOM
    pptxContainer.value.innerHTML = '';

    // 初始化预览器引擎
    if (!pptxPreviewer) {
      // 获取外部容器的真实宽度，如果获取不到给个保底值 1000
      const containerWidth = pptxContainer.value.clientWidth || 1000;
      
      // 让 PPT 占据容器宽度的 80%，两边留出呼吸感白边
      const renderWidth = containerWidth * 0.8; 
      
      // 严格按照目前最主流的 PPT 比例 (16:9) 计算高度
      const renderHeight = renderWidth * (9 / 16); 

      // 传入动态计算好的宽和高
      pptxPreviewer = init(pptxContainer.value, { 
        width: renderWidth, 
        height: renderHeight 
      });
    }

    // 丢入二进制流，开始渲染
    await pptxPreviewer.preview(arrayBuffer);

    emit('success', { type: 'pptx' });
  } catch (err: any) {
    emit('error', 'PPTX 解析失败: ' + err.message);
  } finally {
    loading.value = false;
  }
};

watch(() => props.src, (newSrc) => {
  if (newSrc) {
    // 放入宏任务队列，等待 DOM 挂载完成
    setTimeout(() => loadPptx(newSrc), 0);
  }
}, { immediate: true });

onBeforeUnmount(() => {
  if (pptxContainer.value) {
    pptxContainer.value.innerHTML = ''; // 组件销毁时清空内存中的 DOM
  }
});
</script>

<style scoped>
.pptx-viewer-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #2c313c; /* 幻灯片常用的深灰背景，更具沉浸感 */
}

/* 顶部状态栏 */
.pptx-toolbar {
  height: 40px;
  background-color: #1e222b;
  border-bottom: 1px solid #111;
  display: flex;
  align-items: center;
  padding: 0 16px;
  z-index: 10;
}

.mode-text {
  font-size: 13px;
  color: #d16e3a; /* PPT 的经典橙红色 */
  font-weight: bold;
}

/* 滚动区域 */
.pptx-scroll-wrapper {
  flex: 1;
  overflow-y: auto;
  padding: 30px 0;
  scroll-behavior: smooth;
}

/* 
 * 强制居中并美化生成的幻灯片卡片 
 * :deep() 用于穿透作用域，修改 pptx-preview 动态生成的节点样式
 */
:deep(.pptx-render-target > div) {
  margin: 0 auto 24px auto !important; /* 让每张幻灯片居中并保持间距 */
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4) !important; /* 增加高级悬浮阴影 */
  border-radius: 4px; /* 幻灯片微圆角 */
  overflow: hidden;
  background-color: white; /* 确保没设背景的 PPT 是白底而不是透明 */
}
</style>    