import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique
} from "typeorm";
import { User } from "./user.entity.js";
import { Project } from "./project.entity.js";

export type ProjectMemberRoleType = "owner" | "editor" | "viewer"

@Entity({ name: "project_members" })
@Unique("uq_project_members_project_user", ["projectId", "userId"])
export class ProjectMember {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "int", name: "project_id" })
  projectId!: number;

  @ManyToOne(() => Project, { onDelete: "CASCADE" })
  @JoinColumn({ name: "project_id" })
  project!: Project;

  @Column({ type: "int", name: "user_id" })
  userId!: number;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({
		type: "enum",
    enum: ["owner", "editor", "viewer"]
	})
	role!: ProjectMemberRoleType;

	@CreateDateColumn({ type: "timestamptz", name: "created_at" })
	createdAt!: Date;
}
