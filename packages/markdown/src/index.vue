<!-- packages/markdown/src/index.vue -->
<template>
  <div class="markdown-viewer" v-html="htmlContent"></div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import MarkdownIt from 'markdown-it';

const props = defineProps<{
  src: string; // 由 Core 处理好的 URL
}>();

const emit = defineEmits(['success', 'error']);

const htmlContent = ref('');
const md = new MarkdownIt();

watch(() => props.src, async (url) => {
  if (!url) return;
  try {
    // 拉取文本内容
    const response = await fetch(url);
    if (!response.ok) throw new Error('网络请求失败');
    const text = await response.text();
    
    // 解析为 HTML
    htmlContent.value = md.render(text);
    emit('success', { type: 'markdown', chars: text.length });
  } catch (err: any) {
    emit('error', err.message);
  }
}, { immediate: true });
</script>

<style scoped>
.markdown-viewer {
  width: 100%;
  height: 100%;
  padding: 20px;
  text-align: left;
  background: #fff;
  box-sizing: border-box;
}
</style>