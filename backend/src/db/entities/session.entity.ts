import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "./user.entity.js";

@Entity({ name: "sessions" })
export class Session {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Index("idx_sessions_user_id")
  @Column({ type: "int", name: "user_id" })
  userId!: number;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ type: "text", name: "refresh_token_hash", unique: true })
  refreshTokenHash!: string;

  @Column({ type: "text", name: "previous_token_hash", nullable: true, unique: true })
  previousTokenHash!: string | null;

  @Column({ type: "timestamptz", name: "rotated_at", nullable: true })
  rotatedAt!: Date | null;

  @Column({ type: "text", name: "user_agent", nullable: true })
  userAgent!: string | null;

  @Column({ type: "inet", nullable: true })
  ip!: string | null;

  @Column({ type: "timestamptz", name: "expires_at" })
  expiresAt!: Date;

  @Column({ type: "timestamptz", name: "revoked_at", nullable: true })
  revokedAt!: Date | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @Column({ type: "timestamptz", name: "last_used_at", default: () => "now()" })
  lastUsedAt!: Date;
}
