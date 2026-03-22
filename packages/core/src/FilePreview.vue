<!-- packages/core/src/FilePreview.vue -->
<template>
  <div class="vue-any-preview" style="width: 100%; height: 100%; border: 1px solid #eee;">
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="errorMsg" class="error">{{ errorMsg }}</div>
    
    <!-- 动态渲染组件 -->
    <component 
      v-else-if="currentViewer"
      :is="currentViewer" 
      :src="normalizedSrc" 
      :options="options"
      @success="onSuccess"
      @error="onError"
    />
    <div v-else class="error">暂不支持该文件类型: {{ fileType }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, defineAsyncComponent, shallowRef } from 'vue';
import { getFileType, normalizeSource } from './utils';

const props = defineProps<{
  src: string | File | Blob;
  type?: string;
  options?: Record<string, any>;
}>();

const emit = defineEmits(['success', 'error']);

const loading = ref(false);
const errorMsg = ref('');
const normalizedSrc = ref('');
const fileType = computed(() => props.type || getFileType(props.src));

// 注册子渲染器 (实际打包时这里会指向各自独立的 npm 包，现在指向本地)
const renderers: Record<string, any> = {
  md: defineAsyncComponent(() => import('../../markdown/src/index.vue')),
  pdf: defineAsyncComponent(() => import('../../pdf/src/index.vue')),
  xlsx: defineAsyncComponent(() => import('../../excel/src/index.vue')),
  docx: defineAsyncComponent(() => import('../../docx/src/index.vue')),
  pptx: defineAsyncComponent(() => import('../../pptx/src/index.vue')),
};

const currentViewer = computed(() => renderers[fileType.value] || null);

watch(() => props.src, async (newSrc) => {
  if (!newSrc) return;
  loading.value = true;
  errorMsg.value = '';
  try {
    normalizedSrc.value = await normalizeSource(newSrc);
  } catch (e: any) {
    errorMsg.value = '文件解析失败: ' + e.message;
  } finally {
    loading.value = false;
  }
}, { immediate: true });

const onSuccess = (meta: any) => emit('success', meta);
const onError = (err: string) => { errorMsg.value = err; emit('error', err); };
</script>

<style scoped>
.vue-any-preview {
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: auto;
  background: #f9f9f9;
}
</style>