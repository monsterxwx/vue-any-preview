<!-- play/src/App.vue -->
<template>
  <div class="playground-layout">
    <!-- 左侧侧边栏 -->
    <aside class="sidebar">
      <div class="logo">
        <span class="icon">📦</span>
        <h1>Vue Any Preview</h1>
      </div>
      <div class="nav-group">
        <div class="nav-title">支持的文件格式</div>
        <ul class="nav-list">
          <li 
            v-for="item in menuItems" 
            :key="item.type"
            :class="['nav-item', { active: currentType === item.type, disabled: item.disabled }]"
            @click="selectMenu(item)"
          >
            <span class="nav-icon" v-html="item.icon"></span>
            <span class="nav-name">{{ item.name }}</span>
            <span v-if="item.disabled" class="badge">开发中</span>
          </li>
        </ul>
      </div>
    </aside>

    <!-- 右侧主内容区 -->
    <main class="main-content">
      <!-- 顶部工具栏 -->
      <header class="topbar">
        <div class="file-info">
          <span class="file-name">{{ currentFileInfo.name }}</span>
          <span class="file-size" v-if="currentFileInfo.size">{{ currentFileInfo.size }}</span>
        </div>
        
        <div class="actions">
          <button class="btn primary" @click="triggerUpload">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
            打开本地文件
          </button>
          <input 
            type="file" 
            ref="fileInputRef" 
            style="display: none;" 
            @change="handleFileUpload" 
          />
        </div>
      </header>

      <!-- 核心预览区域 -->
      <div class="preview-wrapper">
        <div class="preview-container">
          <!-- 引入我们写的核心组件 -->
          <FilePreview 
            :src="currentSrc" 
            :type="currentType"
            @success="handleSuccess" 
            @error="handleError"
            @progress="handleProgress"
          />
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { FilePreview } from '../../packages/core/src/index';

// ================= 数据准备 =================
const fileInputRef = ref<HTMLInputElement | null>(null);
const currentSrc = ref<string | File | Blob>('');
const currentType = ref<string>('md');
const currentFileInfo = ref({ name: '欢迎使用.md', size: '' });

// 菜单配置 (SVG图标为了不引入外部依赖直接写内联)
const menuItems =[
  { 
    type: 'md', 
    name: 'Markdown', 
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 19V5h20v14H2zm3-3h2v-4l2 2 2-2v4h2V9h-2l-2 2-2-2H5v7zm10 0h2l3-4h-2V9h-2v6z"/></svg>',
    disabled: false 
  },
  { 
    type: 'pdf', 
    name: 'PDF 文档', 
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>',
    disabled: false 
  },
  { 
    type: 'xlsx', 
    name: 'Excel 表格', 
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>',
    disabled: false 
  },
  { 
    type: 'docx', 
    name: 'Word 文档', 
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4z"/><path d="M8 8h8M8 12h8M8 16h6"/></svg>',
    disabled: false 
  },
  { 
    type: 'pptx', 
    name: 'PPT 演示', 
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2" ry="2"></rect><line x1="12" y1="16" x2="12" y2="20"></line><line x1="8" y1="20" x2="16" y2="20"></line><path d="M7 8l5 3-5 3V8z"></path></svg>',
    disabled: false // <-- 启用状态
  }
];

// 默认生成一个稍微好看点的 Markdown 用于首页展示
const initDefaultMd = () => {
  const sampleMdContent = `
# 🚀 Vue Any Preview 

欢迎使用新一代的高性能 Vue3 文件预览组件！

## 当前已实现功能：
- [x] **Monorepo 架构**：核心调度与子包隔离
-[x] **Markdown 预览**：原生渲染支持
- [x] **PDF 性能引擎**：视口监听 + 动态 Canvas 挂载，万页不卡顿！

## 为什么选择我们？
> 传统的 PDF 预览往往会造成浏览器内存溢出。我们采用了硬核的 \`IntersectionObserver\` 技术，实现了真正的 DOM 级懒加载。

你可以点击左侧菜单切换格式，或者点击右上角 **[打开本地文件]** 选择你电脑里的 PDF 测试性能！
`;
  const blob = new Blob([sampleMdContent], { type: 'text/markdown' });
  currentSrc.value = URL.createObjectURL(blob) + '#.md';
};

// ================= 事件交互 =================

// 切换左侧菜单
const selectMenu = (item: any) => {
  if (item.disabled) return;
  currentType.value = item.type;
  
  // 切换默认文件演示
  if (item.type === 'md') {
    initDefaultMd();
    currentFileInfo.value = { name: '介绍文档.md', size: '1.2 KB' };
  } else if (item.type === 'pdf') {
    // 切换到 PDF 时，由于没后端，我们给个空状态或者加载默认 PDF
    // 如果你在 public 下放了 test.pdf，这里改成 '/test.pdf'
    currentSrc.value = '/test.pdf'; 
    currentFileInfo.value = { name: '等待打开本地 PDF 文件...', size: '' };
  } else if (item.type === 'xlsx') {
    currentSrc.value = '/test5000.xlsx'; 
    currentFileInfo.value = { name: '等待打开本地 Excel 文件...', size: '' };
  } else if (item.type === 'docx') {
    currentSrc.value = '/docxtest.docx'; 
    currentFileInfo.value = { name: '等待打开本地 Word 文件...', size: '' };
  } else if (item.type === 'pptx') {
    currentSrc.value = '/testppt.pptx'; 
    currentFileInfo.value = { name: '等待打开本地 PPT 文件...', size: '' };
  }
};

// 触发本地文件上传
const triggerUpload = () => {
  fileInputRef.value?.click();
};

// 处理本地文件读取
const handleFileUpload = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  // 格式化文件大小
  const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
  currentFileInfo.value = { 
    name: file.name, 
    size: `${sizeMB} MB` 
  };

  // 根据后缀自动切换左侧激活状态
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (menuItems.find(m => m.type === ext && !m.disabled)) {
    currentType.value = ext;
  } else {
    currentType.value = ''; // 让 Core 去推断并抛出不支持
  }

  // 将原生 File 对象直接传给组件！(Core里面的 utils 会自动把它转成 Blob URL)
  currentSrc.value = file;
  
  // 清空 input 方便重复选择同名文件
  target.value = ''; 
};

// 组件回调
const handleSuccess = (meta: any) => console.log('✅ 渲染成功:', meta);
const handleError = (err: string) => console.error('❌ 渲染失败:', err);
const handleProgress = (percent: number) => console.log(`⏳ 加载进度: ${percent}%`);

onMounted(() => {
  initDefaultMd();
});
</script>

<style>
/* ================= 全局重置与基础变量 ================= */
:root {
  --theme-color: #3b82f6;
  --theme-color-hover: #2563eb;
  --bg-color: #f3f4f6;
  --sidebar-bg: #ffffff;
  --border-color: #e5e7eb;
  --text-main: #1f2937;
  --text-muted: #6b7280;
}

body {
  margin: 0;
  padding: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  background-color: var(--bg-color);
  color: var(--text-main);
}

.playground-layout {
  display: flex;
  height: 100vh;
  width: 100vw;
  overflow: hidden;
}

/* ================= 侧边栏 ================= */
.sidebar {
  width: 260px;
  background-color: var(--sidebar-bg);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
}

.logo {
  height: 60px;
  display: flex;
  align-items: center;
  padding: 0 20px;
  border-bottom: 1px solid var(--border-color);
}
.logo .icon { font-size: 24px; margin-right: 10px; }
.logo h1 { font-size: 16px; font-weight: 600; margin: 0; }

.nav-group { padding: 20px 0; }
.nav-title {
  padding: 0 20px;
  font-size: 12px;
  color: var(--text-muted);
  text-transform: uppercase;
  margin-bottom: 10px;
  letter-spacing: 0.5px;
}
.nav-list { list-style: none; padding: 0; margin: 0; }
.nav-item {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  cursor: pointer;
  transition: all 0.2s;
  color: var(--text-main);
}
.nav-item:hover:not(.disabled) { background-color: #f9fafb; }
.nav-item.active {
  background-color: #eff6ff;
  color: var(--theme-color);
  border-right: 3px solid var(--theme-color);
}
.nav-item.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.nav-icon { width: 18px; height: 18px; margin-right: 12px; display: flex;}
.nav-name { flex: 1; font-size: 14px; font-weight: 500;}
.badge {
  font-size: 10px;
  background-color: var(--border-color);
  padding: 2px 6px;
  border-radius: 10px;
  color: var(--text-muted);
}

/* ================= 主内容区 ================= */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topbar {
  height: 60px;
  background-color: #ffffff;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
}
.file-info { display: flex; align-items: center; gap: 12px; }
.file-name { font-size: 16px; font-weight: 600; }
.file-size { font-size: 12px; color: var(--text-muted); background: var(--bg-color); padding: 2px 8px; border-radius: 4px; }

.btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}
.btn.primary {
  background-color: var(--theme-color);
  color: white;
}
.btn.primary:hover { background-color: var(--theme-color-hover); }

/* ================= 核心预览区外壳 ================= */
.preview-wrapper {
  flex: 1;
  padding: 24px;
  overflow: hidden; /* 防止外层滚动，滚动交给组件内部 */
}

.preview-container {
  width: 100%;
  height: 100%;
  background-color: #ffffff;
  border-radius: 8px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
  border: 1px solid var(--border-color);
  overflow: hidden;
}
</style>