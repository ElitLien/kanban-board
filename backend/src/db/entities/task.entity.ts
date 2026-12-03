import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Project } from "./project.entity.js";
import { User } from "./user.entity.js";

@Entity({ name: "tasks" })
export class Task {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "text" })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Index("idx_tasks_project_status")
  @Column({ type: "text", default: "todo" })
  status!: string;

  @Column({ type: "text", default: "medium" })
  priority!: string;

  @Column({ type: "timestamptz", name: "due_date", nullable: true })
  dueDate!: Date | null;

  @Column({ type: "double precision", default: 1000 })
  position!: number;

  @Column({ type: "int", name: "project_id" })
  projectId!: number;

  @ManyToOne(() => Project, { onDelete: "CASCADE" })
  @JoinColumn({ name: "project_id" })
  project!: Project;

  @Index("idx_tasks_assignee_id")
  @Column({ type: "int", name: "assignee_id", nullable: true })
  assigneeId!: number | null;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "assignee_id" })
  assignee!: User | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}
