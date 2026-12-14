import type { ReportStatus } from "../schemas/report";

export interface Member {
  id: number;
  name: string;
  isEditor: boolean;
  isActive: boolean;
  version: number;
}

export interface Assignment {
  id: number;
  memberId: number;
  startDate: string;
  endDate: string;
  allocationPercent: number;
}

export interface Milestone {
  id: number;
  name: string;
  date: string;
}

export interface Project {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  ownerId: number;
  redmineUrl: string | null;
  githubUrl: string | null;
  isArchived: boolean;
  version: number;
  updatedAt: string;
  updatedBy: number | null;
  assignments: Assignment[];
  milestones: Milestone[];
}

export interface WeeklyReport {
  id: number;
  projectId: number;
  weekStart: string;
  status: ReportStatus;
  progressPercent: number;
  comment: string;
  version: number;
  updatedAt: string;
  updatedBy: number | null;
}

export interface WeeklyReports {
  week: string;
  reports: WeeklyReport[];
  /** 案件ごとの、この週より前で最も新しい報告 */
  previous: WeeklyReport[];
}
