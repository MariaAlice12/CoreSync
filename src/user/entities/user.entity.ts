import { Exclude } from 'class-transformer';
import { Enrollment } from 'src/enrollment/entities/enrollment.entity';
import { Event } from 'src/event/entities/event.entity';
import { EventRegistration } from 'src/event-registration/entities/event-registration.entity';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  userType: TipoUser;

  @Column()
  telephone: string;

  @Column({ unique: true })
  email: string;

  @Column({ type: 'varchar', nullable: true })
  course: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  shift: Turno | null;

  @Column({ type: 'varchar', nullable: true })
  campus: string | null;

  @Exclude()
  @Column()
  password: string;

  /** SHA-256 do token de "esqueci minha senha" (o token em si só vai no e-mail). */
  @Exclude()
  @Column({ type: 'varchar', length: 64, nullable: true })
  resetTokenHash: string | null;

  @Exclude()
  @Column({ type: 'datetime', nullable: true })
  resetTokenExpiresAt: Date | null;

  /** Última redefinição de senha: tokens de login emitidos antes deixam de valer. */
  @Exclude()
  @Column({ type: 'datetime', nullable: true })
  passwordChangedAt: Date | null;

  @OneToMany(() => Enrollment, (enrollment) => enrollment.user)
  enrollments: Enrollment[];

  @OneToMany(() => Event, (event) => event.user)
  events: Event[];

  @OneToMany(() => EventRegistration, (reg) => reg.user)
  eventRegistrations: EventRegistration[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

export type TipoUser = 'aluno' | 'professor' | 'admin';

export const TURNOS = ['manha', 'tarde', 'noite', 'integral'] as const;
export type Turno = (typeof TURNOS)[number];
