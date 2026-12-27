export const UNASSIGNED_COURSE_LABEL = "暂不选课程";
export const OTHER_CATEGORY_LABEL = "其他";
export const SHARED_CATEGORY_LABEL = "他人分享";
export const ALL_FILTER_LABEL = "全部";
export const MATERIALS_PAGE_LABEL = "资料库";
export const EMPTY_TASKS_LABEL = "暂无待办";
export const FOREIGN_COURSE_FALLBACK = "对方课程";
export const FOREIGN_OWNER_FALLBACK = "其他成员";
export const CURRENT_USER_NAME = "陈同学";

export type MaterialType =
  "assignment" | "announcement" | "study_material" | "past_exam" | "other";

export type MaterialPreviewKind =
  "assignment" | "note" | "exam" | "diagram" | "sql" | "quote";

export type TaskStatus = "not_started" | "in_progress" | "completed";

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  not_started: "未开始",
  in_progress: "进行中",
  completed: "已完成",
};

export const TASK_STATUS_CYCLE: readonly TaskStatus[] = [
  "not_started",
  "in_progress",
  "completed",
];

export interface Course {
  id: string;
  name: string;
  shortName: string;
  instructor: string;
  location: string;
}

export interface StudyGroup {
  id: string;
  name: string;
  memberCount: number;
  members: string[];
}

export interface ScheduleBlock {
  id: string;
  courseId: string;
  dayIndex: number;
  startHour: number;
  endHour: number;
  location: string;
}

export interface MaterialPreview {
  kind: MaterialPreviewKind;
  eyebrow?: string;
  heading: string;
  lines: string[];
}

export interface Material {
  id: string;
  title: string;
  courseId: string | null;
  courseName?: string | null;
  ownerName?: string;
  type: MaterialType;
  preview: MaterialPreview;
  description: string;
  tags: string[];
  createdAt: string;
  attachmentNames: string[];
  sourceUrl: string | null;
  shareGroupIds: string[];
}

export interface Task {
  id: string;
  title: string;
  courseId: string | null;
  groupId: string | null;
  dueAt: string | null;
  status: TaskStatus;
  previousStatus?: Exclude<TaskStatus, "completed">;
  description?: string;
  sourceMaterialId: string | null;
  assignee: string;
}

export interface CourseMaterialFilter {
  query: string;
  courseId: string | null;
  type: MaterialType | null;
}
