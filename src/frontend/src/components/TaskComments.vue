<script setup lang="ts">
import { nextTick, onMounted, ref, shallowRef } from "vue";
import AppIcon from "./AppIcon.vue";
import {
  deleteTaskComment,
  demoCommentAuthor,
  loadTaskComments,
  saveTaskComment,
  type TaskComment,
} from "../data/taskComments";
import { usePrototypeStore } from "../stores/prototype";
import { relativeCreatedLabel } from "../utils/date";

const props = defineProps<{ taskId: string }>();
const store = usePrototypeStore();
const comments = shallowRef<TaskComment[]>([]);
const files = shallowRef<File[]>([]);
const text = ref("");
const editor = ref<HTMLTextAreaElement | null>(null);
const editing = shallowRef<TaskComment | null>(null);
const withdrawing = ref<string | null>(null);
const error = ref("");
const loading = ref(true);
const busy = ref(false);

async function load(): Promise<void> {
  loading.value = true;
  error.value = "";
  try {
    comments.value = await loadTaskComments(props.taskId);
  } catch {
    error.value = "评论读取失败，请重试。";
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function selectFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  files.value = [...files.value, ...Array.from(input.files ?? [])];
  input.value = "";
}

function edit(comment: TaskComment): void {
  editing.value = comment;
  text.value = comment.text;
  files.value = [...comment.files];
  error.value = "";
  void nextTick(() => editor.value?.focus());
}

function clearDraft(): void {
  editing.value = null;
  text.value = "";
  files.value = [];
}

async function publish(): Promise<void> {
  if (busy.value || (!text.value.trim() && !files.value.length)) return;
  const previous = editing.value;
  const comment: TaskComment = {
    id: previous?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    taskId: props.taskId,
    author: previous?.author ?? demoCommentAuthor,
    text: text.value.trim(),
    createdAt: previous?.createdAt ?? `${store.demoNow}:00+08:00`,
    edited: previous !== null,
    files: [...files.value],
  };
  error.value = "";
  busy.value = true;
  try {
    await saveTaskComment(comment);
    comments.value = previous
      ? comments.value.map((item) => (item.id === comment.id ? comment : item))
      : [...comments.value, comment];
    clearDraft();
  } catch {
    error.value = "评论保存失败，请检查浏览器存储空间后重试。";
  } finally {
    busy.value = false;
  }
}

async function withdraw(comment: TaskComment): Promise<void> {
  if (busy.value) return;
  error.value = "";
  busy.value = true;
  try {
    await deleteTaskComment(comment.id);
    comments.value = comments.value.filter((item) => item.id !== comment.id);
    if (editing.value?.id === comment.id) clearDraft();
    withdrawing.value = null;
  } catch {
    error.value = "评论撤回失败，请重试。";
  } finally {
    busy.value = false;
  }
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>

<template>
  <section class="detail-section task-comments" aria-label="评论">
    <h3>评论</h3>
    <p v-if="loading" class="detail-copy">正在读取评论…</p>
    <p v-else-if="!comments.length && !error" class="detail-copy">还没有评论。</p>

    <article v-for="comment in comments" :key="comment.id" class="task-comment">
      <header class="task-comment__header">
        <span class="task-comment__avatar" aria-hidden="true">{{
          comment.author.slice(0, 1)
        }}</span>
        <strong>{{ comment.author }}</strong>
        <small
          >{{ relativeCreatedLabel(comment.createdAt)
          }}<template v-if="comment.edited"> · 已编辑</template></small
        >
      </header>
      <p v-if="comment.text" class="task-comment__text">{{ comment.text }}</p>
      <button
        v-for="(file, index) in comment.files"
        :key="index"
        type="button"
        class="attachment-row"
        @click="download(file)"
      >
        <AppIcon name="file" :size="17" />
        <span>{{ file.name }}</span>
        <AppIcon name="arrow-right" :size="15" />
      </button>
      <div v-if="comment.author === demoCommentAuthor" class="task-comment__actions">
        <template v-if="withdrawing === comment.id">
          <button
            type="button"
            class="secondary-button"
            :disabled="busy"
            @click="withdraw(comment)"
          >
            确认撤回
          </button>
          <button
            type="button"
            class="secondary-button"
            :disabled="busy"
            @click="withdrawing = null"
          >
            取消
          </button>
        </template>
        <template v-else>
          <button
            type="button"
            class="secondary-button"
            :disabled="busy"
            @click="edit(comment)"
          >
            编辑评论
          </button>
          <button
            type="button"
            class="secondary-button"
            :disabled="busy"
            @click="withdrawing = comment.id"
          >
            撤回评论
          </button>
        </template>
      </div>
    </article>

    <p v-if="error" class="field-error" role="alert">{{ error }}</p>
    <button
      v-if="error && !comments.length"
      type="button"
      class="secondary-button"
      @click="load"
    >
      重新读取评论
    </button>
    <form class="stack-form" @submit.prevent="publish">
      <label class="field">
        <span>{{ editing ? "编辑评论" : "添加评论" }}</span>
        <textarea ref="editor" v-model="text" rows="3" :disabled="busy" />
      </label>
      <label class="field">
        <span>评论附件（可多选）</span>
        <input type="file" multiple :disabled="busy" @change="selectFiles" />
      </label>
      <ul v-if="files.length" class="selected-files">
        <li v-for="(file, index) in files" :key="index">
          <AppIcon name="file" :size="17" />
          <span>{{ file.name }}</span>
          <button
            type="button"
            class="icon-button"
            :disabled="busy"
            :aria-label="`移除 ${file.name}`"
            @click="files = files.filter((_, fileIndex) => fileIndex !== index)"
          >
            <AppIcon name="close" :size="16" />
          </button>
        </li>
      </ul>
      <div class="task-comment__actions">
        <button
          v-if="editing"
          type="button"
          class="secondary-button"
          :disabled="busy"
          @click="clearDraft"
        >
          取消编辑
        </button>
        <button
          type="submit"
          class="primary-button"
          :disabled="loading || busy || (!text.trim() && !files.length)"
        >
          {{
            busy
              ? editing
                ? "正在保存…"
                : "正在发布…"
              : editing
                ? "保存评论"
                : "发布评论"
          }}
        </button>
      </div>
    </form>
  </section>
</template>
