export const UNASSIGNED_COURSE_LABEL = "暂不选课程";

export type MaterialType =
  "assignment" | "announcement" | "study_material" | "past_exam" | "other";

export type MaterialPreviewKind =
  "assignment" | "note" | "exam" | "diagram" | "sql" | "quote";

export type TaskStatus = "not_started" | "in_progress" | "completed";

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
