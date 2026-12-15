const DATABASE_NAME = "lattenote-task-comments";
const STORE_NAME = "comments";

export const demoCommentAuthor = "陈同学";

export interface TaskComment {
  id: string;
  taskId: string;
  author: string;
  text: string;
  createdAt: string;
  edited: boolean;
  files: File[];
}

const sampleComments: TaskComment[] = [
  {
    id: "sample-progress-1",
    taskId: "task-demo-progress",
    author: "林同学",
    text: "我整理了前三位同学的访谈记录，主要问题和初步建议写在附件里。大家可以补充遗漏。",
    createdAt: "2026-11-03T09:10:00+08:00",
    edited: false,
    files: [
      new File(
        [
          "# 访谈发现\n\n- 课程信息分散，找回资料需要反复翻找。\n- 建议按课程汇总资料和待办。\n",
        ],
        "访谈发现初稿.md",
        { type: "text/markdown" },
      ),
    ],
  },
  {
    id: "sample-progress-2",
    taskId: "task-demo-progress",
    author: "赵同学",
    text: "收到，我会继续补充小组协作部分，今晚把整理结果发在这里。",
    createdAt: "2026-11-03T09:25:00+08:00",
    edited: false,
    files: [],
  },
];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
      store.createIndex("taskId", "taskId");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withComments<T>(
  mode: IDBTransactionMode,
  execute: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = execute(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? request.error);
      transaction.onerror = () => reject(transaction.error ?? request.error);
    });
  } finally {
    database.close();
  }
}

export async function loadTaskComments(taskId: string): Promise<TaskComment[]> {
  const saved = await withComments("readonly", (store) =>
    store.index("taskId").getAll(taskId),
  );
  return [
    ...sampleComments.filter((comment) => comment.taskId === taskId),
    ...saved,
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function saveTaskComment(comment: TaskComment): Promise<void> {
  await withComments("readwrite", (store) => store.put(comment));
}

export async function deleteTaskComment(id: string): Promise<void> {
  await withComments("readwrite", (store) => store.delete(id));
}

export async function clearTaskComments(): Promise<void> {
  await withComments("readwrite", (store) => store.clear());
}
