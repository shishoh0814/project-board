/** 開発用の見本データを作る。人名・案件名はすべて架空。既存の開発用 DB は作り直す。 */
import { rmSync } from "node:fs";

import { connectDatabase } from "../server/db/connect";
import { createProject } from "../server/db/projects";
import { members, weeklyReports } from "../server/db/schema";
import { projectInputSchema } from "../shared/schemas/project";
import type { ReportStatus } from "../shared/schemas/report";
import { addDays, todayInTokyo, weekStartOf } from "../shared/utils/date";

const path = ".data/board.db";
for (const suffix of ["", "-wal", "-shm"]) rmSync(path + suffix, { force: true });
const { db, client } = connectDatabase(path, "server/db/migrations");

const names = ["佐藤", "鈴木", "高橋", "田中", "伊藤", "渡辺", "山本", "中村", "小林", "加藤"];
const ids = names.map(
  (name, index) =>
    db
      .insert(members)
      .values({ name, isEditor: index < 5, isActive: true })
      .returning({ id: members.id })
      .get().id,
);
const memberId = (index: number) => ids[index] ?? 1;

const week = weekStartOf(todayInTokyo());
/** 今週の月曜日から n 週ずらした日付 */
const at = (weeks: number, days = 0) => addDays(week, weeks * 7 + days);

type Assigned = [member: number, from: number, to: number, percent: number];
interface Sample {
  name: string;
  period: [number, number];
  owner: number;
  team: Assigned[];
  milestones: [string, number][];
  report?: [ReportStatus, number, string];
}

const samples: Sample[] = [
  {
    name: "販売管理システム刷新",
    period: [-14, 10],
    owner: 0,
    team: [
      [0, -14, 10, 50],
      [5, -14, 10, 100],
      [6, -8, 6, 80],
    ],
    milestones: [
      ["設計完了", -6],
      ["結合テスト開始", 2],
      ["性能試験", 3],
      ["リリース", 9],
    ],
    report: ["on_track", 62, "受注画面の実装が完了。来週から結合テストの準備に入ります。"],
  },
  {
    name: "会員向けアプリ開発",
    period: [-8, 16],
    owner: 1,
    team: [
      [1, -8, 16, 60],
      [7, -6, 12, 100],
    ],
    milestones: [
      ["デザイン確定", -1],
      ["ベータ版", 7],
    ],
    report: [
      "at_risk",
      35,
      "ログイン方式の決定待ち。今週中に決まらない場合、ベータ版が1週間遅れます。",
    ],
  },
  {
    name: "倉庫在庫の可視化ダッシュボード構築と既存帳票の置き換え",
    period: [-10, 3],
    owner: 2,
    team: [
      [2, -10, 3, 70],
      [8, -10, 3, 60],
    ],
    milestones: [["検収", 2]],
    report: [
      "delayed",
      70,
      "データ連携の不具合で1週間遅れ。原因は特定済みで、対応者を1名追加します。",
    ],
  },
  {
    name: "問い合わせ対応の自動化",
    period: [-3, 8],
    owner: 3,
    team: [
      [3, -3, 8, 50],
      [9, -2, 8, 50],
    ],
    milestones: [["試験運用", 4]],
    report: ["on_track", 20, "回答文のひな形を整理中です。"],
  },
  {
    name: "社内ネットワーク更改",
    period: [-18, 1],
    owner: 4,
    team: [[4, -18, 1, 40]],
    milestones: [["切り替え", 0]],
    report: ["on_track", 90, "週末に本番切り替えを予定しています。"],
  },
  {
    name: "請求書の電子化",
    period: [-5, 12],
    owner: 0,
    team: [
      [0, -5, 12, 30],
      [9, -5, 12, 60],
    ],
    milestones: [["法務確認", 1]],
    report: ["at_risk", 30, "法務確認の結果待ちです。"],
  },
  {
    name: "EC サイト性能改善",
    period: [-2, 5],
    owner: 1,
    team: [
      [1, -2, 5, 30],
      [6, -1, 5, 40],
    ],
    milestones: [["負荷試験", 3]],
  },
  {
    name: "人事データ移行",
    period: [-6, 4],
    owner: 2,
    team: [[2, -6, 4, 30]],
    milestones: [["移行リハーサル", 1]],
    report: ["on_track", 55, ""],
  },
  {
    name: "セキュリティ診断対応",
    period: [-1, 3],
    owner: 4,
    team: [
      [4, -1, 3, 40],
      [8, 1, 3, 40],
    ],
    milestones: [["再診断", 3]],
  },
  {
    name: "データ分析基盤の検討",
    period: [2, 14],
    owner: 3,
    team: [[3, 2, 14, 40]],
    milestones: [["方針決定", 6]],
    report: ["on_track", 0, "来月の開始に向けて、要件を整理しています。"],
  },
];

const statuses: Record<ReportStatus, number> = { on_track: 8, at_risk: 4, delayed: 2 };
for (const sample of samples) {
  const input = projectInputSchema.parse({
    name: sample.name,
    startDate: at(sample.period[0]),
    endDate: at(sample.period[1], 4),
    ownerId: memberId(sample.owner),
    redmineUrl: "https://redmine.example.com/projects/sample",
    githubUrl: "https://github.com/example/sample",
    assignments: sample.team.map(([member, from, to, allocationPercent]) => ({
      memberId: memberId(member),
      startDate: at(from),
      endDate: at(to, 4),
      allocationPercent,
    })),
    milestones: sample.milestones.map(([name, weeks]) => ({ name, date: at(weeks, 3) })),
  });
  const saved = createProject(db, input, memberId(sample.owner));
  if (!saved.ok) throw new Error(`見本データを登録できません: ${saved.reason}`);

  if (!sample.report) continue;
  const [status, progressPercent, comment] = sample.report;
  const common = {
    projectId: saved.id,
    updatedAt: new Date().toISOString(),
    updatedBy: memberId(sample.owner),
  };
  db.insert(weeklyReports)
    .values([
      { ...common, weekStart: week, status, progressPercent, comment },
      {
        ...common,
        weekStart: at(-1),
        status: "on_track",
        progressPercent: Math.max(0, progressPercent - statuses[status]),
        comment: "予定どおり進んでいます。",
      },
    ])
    .run();
}

client.close();
console.log(`見本データを作成しました：${samples.length}案件、${names.length}名`);
