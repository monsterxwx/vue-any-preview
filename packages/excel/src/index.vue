<!-- packages/excel/src/index.vue -->
<template>
  <div class="excel-viewer-container" v-loading="isParsing">
    <!-- 解析时的 Loading 遮罩层 -->
    <div v-if="isParsing" class="parsing-mask">
      <div class="spinner"></div>
      <span>Excel 正在独立线程极速解析中...</span>
    </div>

    <!-- 顶部 Sheet 切换标签卡 -->
    <div class="sheet-tabs" v-if="sheets.length > 0">
      <button 
        v-for="(sheet, index) in sheets" 
        :key="sheet.id"
        :class="['tab-btn', { active: activeSheetIndex === index }]"
        @click="switchSheet(index)"
      >
        {{ sheet.name }} ({{ sheet.rowCount }}行)
      </button>
    </div>

    <!-- 虚拟列表核心容器 -->
    <div class="virtual-scroll-container" ref="scrollContainer" @scroll="onScroll" v-if="activeSheet">
      
      <!-- 幽灵撑高层：用来撑出真实的滚动条高度 -->
      <div class="virtual-phantom" :style="{ height: `${activeSheet.rowCount * rowHeight}px` }"></div>
      
      <!-- 实际渲染的数据层：通过 translateY 永远保持在视口内 -->
      <div class="virtual-list" :style="{ transform: `translateY(${offsetY}px)` }">
        
        <!-- 只渲染计算出来的可视区域的数据 -->
        <div 
          class="tr" 
          v-for="(row, rowIndex) in visibleData" 
          :key="startIndex + rowIndex"
        >
          <!-- 行号 -->
          <div class="td row-index">{{ startIndex + rowIndex + 1 }}</div>
          <!-- 单元格数据 -->
          <div class="td" v-for="(cell, colIndex) in row" :key="colIndex" :title="String(cell || '')">
            {{ cell }}
          </div>
        </div>

      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, shallowRef, onBeforeUnmount } from 'vue';
// Vite 引入 Worker 的专属语法，末尾加 ?worker
import ExcelWorker from './excel.worker.ts?worker';

const props = defineProps<{ src: string | File | Blob }>();
const emit = defineEmits(['success', 'error']);

// 状态管理
const isParsing = ref(false);
const sheets = shallowRef<any[]>([]);
const activeSheetIndex = ref(0);

// --- 虚拟列表核心配置 ---
const rowHeight = 32; // 固定每行高度 32px
const visibleCount = 30; // 屏幕上最多同时渲染的行数（可以稍微多给点做缓冲）
const scrollContainer = ref<HTMLElement | null>(null);

const startIndex = ref(0);
const offsetY = ref(0);

// 当前激活的表格数据
const activeSheet = computed(() => sheets.value[activeSheetIndex.value] || null);

// 核心计算：根据 startIndex 截取真正要渲染的那几十条数据
const visibleData = computed(() => {
  if (!activeSheet.value) return[];
  return activeSheet.value.rows.slice(startIndex.value, Math.min(startIndex.value + visibleCount, activeSheet.value.rowCount));
});

// 滚动事件监听
const onScroll = () => {
  if (!scrollContainer.value) return;
  const scrollTop = scrollContainer.value.scrollTop;
  
  // 计算当前滚动到了第几行
  startIndex.value = Math.floor(scrollTop / rowHeight);
  
  // 计算列表需要往下偏移的距离，让它始终贴合视口顶部
  // 减去 (scrollTop % rowHeight) 是为了让滚动有平滑的像素级过渡，而不是一格一格跳
  offsetY.value = scrollTop - (scrollTop % rowHeight);
};

const switchSheet = (index: number) => {
  activeSheetIndex.value = index;
  // 切换 Sheet 时重置滚动位置
  if (scrollContainer.value) scrollContainer.value.scrollTop = 0;
  startIndex.value = 0;
  offsetY.value = 0;
};

let worker: Worker | null = null;

const loadExcel = async (source: string | File | Blob) => {
  isParsing.value = true;
  sheets.value =[];
  
  // 获取 ArrayBuffer 喂给 Worker
  let arrayBuffer: ArrayBuffer;
  if (source instanceof File || source instanceof Blob) {
    arrayBuffer = await source.arrayBuffer();
  } else {
    const res = await fetch(source);
    arrayBuffer = await res.arrayBuffer();
  }

  // 初始化 Web Worker
  if (worker) worker.terminate();
  worker = new ExcelWorker();

  // 接收 Worker 解析完成的数据
  worker.onmessage = (e) => {
    isParsing.value = false;
    if (e.data.type === 'success') {
      // 使用 shallowRef 避免 Vue 递归劫持百万级数据，提升 10 倍性能！
      sheets.value = e.data.sheets;
      activeSheetIndex.value = 0;
      emit('success', { type: 'xlsx', sheetsCount: sheets.value.length });
    } else {
      emit('error', 'Excel解析失败: ' + e.data.error);
    }
  };

  // 发送数据给 Worker
  worker.postMessage(arrayBuffer);
};

watch(() => props.src, (newSrc) => {
  if (newSrc) loadExcel(newSrc);
}, { immediate: true });

onBeforeUnmount(() => {
  if (worker) worker.terminate(); // 组件销毁时杀死 Worker 释放内存
});
</script>

<style scoped>
.excel-viewer-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: #fff;
  position: relative;
}

/* --- Loading 动画 --- */
.parsing-mask {
  position: absolute; inset: 0;
  background: rgba(255,255,255,0.9);
  z-index: 50;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  color: #3b82f6; font-weight: bold;
}
.spinner {
  width: 40px; height: 40px; border: 4px solid #e5e7eb; border-top-color: #3b82f6;
  border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 16px;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* --- 顶部 Tabs --- */
.sheet-tabs {
  display: flex; gap: 4px; padding: 8px 12px; background-color: #f3f4f6;
  border-bottom: 1px solid #d1d5db; overflow-x: auto;
}
.tab-btn {
  padding: 6px 16px; border: 1px solid transparent; background: transparent;
  border-radius: 6px 6px 0 0; cursor: pointer; color: #4b5563; font-size: 13px;
  white-space: nowrap; transition: all 0.2s;
}
.tab-btn:hover { background: #e5e7eb; }
.tab-btn.active {
  background: #fff; border-color: #d1d5db; border-bottom-color: #fff;
  color: #3b82f6; font-weight: bold; transform: translateY(1px);
}

/* --- 虚拟滚动表格区 --- */
.virtual-scroll-container {
  flex: 1; overflow: auto; position: relative;
  /* 加上原生滚动条样式，让它更像 Excel */
  scrollbar-width: thin;
}

.virtual-phantom {
  position: absolute; left: 0; top: 0; right: 0; z-index: -1;
}

.virtual-list {
  position: absolute; left: 0; top: 0; right: 0; width: max-content; min-width: 100%;
}

/* --- 表格样式 --- */
.tr {
  display: flex; height: 32px; box-sizing: border-box;
  border-bottom: 1px solid #e5e7eb;
}
.tr:hover .td { background-color: #f9fafb; }

.td {
  padding: 0 8px; line-height: 31px; border-right: 1px solid #e5e7eb;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  font-size: 13px; color: #1f2937; min-width: 120px; max-width: 300px;
}
/* 左侧行号列特殊样式 */
.td.row-index {
  min-width: 50px; max-width: 50px; background-color: #f3f4f6;
  color: #6b7280; text-align: center; font-weight: bold; position: sticky; left: 0; z-index: 10;
}
</style>