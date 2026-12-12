import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { TipoUser, Turno, User } from './entities/user.entity';
import { DataSource, FindOptionsWhere, In, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { CurrentUserPayload } from 'src/auth/decorators/current-user.decorator';

export interface UserFilters {
  userType?: TipoUser;
  course?: string;
  shift?: string;
  campus?: string;
}

@Injectable()
export class UserService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    private dataSource: DataSource,
  ) {}

  // Banco novo não tem como ganhar o primeiro admin pela API (só admin cria
  // admin). Com ADMIN_EMAIL/ADMIN_PASSWORD no ambiente, cria um se não houver
  // nenhum. Idempotente: com um admin existente, não faz nada.
  async onApplicationBootstrap() {
    const email = process.env.ADMIN_EMAIL?.trim();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) return;
    if (await this.userRepo.exists({ where: { userType: 'admin' } })) return;
    if (await this.findByEmail(email)) {
      this.logger.warn(
        `ADMIN_EMAIL ${email} já pertence a um usuário que não é admin; admin inicial não criado`,
      );
      return;
    }
    await this.userRepo.save(
      this.userRepo.create({
        name: process.env.ADMIN_NAME || 'Administrador',
        email,
        password: await bcrypt.hash(password, 10),
        userType: 'admin',
        telephone: '',
      }),
    );
    this.logger.log(`Admin inicial criado: ${email}`);
  }

  async create(dto: CreateUserDto, currentUser?: CurrentUserPayload) {
    // Cadastro público só cria atleta; professores e admins são criados por um admin.
    if (dto.userType !== 'aluno' && currentUser?.userType !== 'admin') {
      throw new ForbiddenException(
        dto.userType === 'admin'
          ? 'Apenas administradores podem cadastrar outros administradores'
          : 'Apenas administradores podem cadastrar professores',
      );
    }
    if (await this.findByEmail(dto.email)) {
      throw new ConflictException('E-mail já cadastrado');
    }
    const hashed = await bcrypt.hash(dto.password, 10);
    const user = this.userRepo.create({ ...dto, password: hashed });
    return this.userRepo.save(user);
  }

  findByEmail(email: string) {
    return this.userRepo.findOneBy({ email });
  }

  findAll(filters: UserFilters = {}) {
    const where: FindOptionsWhere<User> = {};
    if (filters.userType) where.userType = filters.userType;
    if (filters.course) where.course = filters.course;
    if (filters.shift) where.shift = filters.shift as Turno;
    if (filters.campus) where.campus = filters.campus;
    return this.userRepo.find({ where, order: { name: 'ASC' } });
  }

  findByIds(ids: number[]) {
    if (ids.length === 0) return Promise.resolve([]);
    return this.userRepo.findBy({ id: In(ids) });
  }

  async findIdsByType(userType: TipoUser): Promise<number[]> {
    const users = await this.userRepo.find({
      select: { id: true },
      where: { userType },
    });
    return users.map((u) => u.id);
  }

  async findOne(id: number) {
    const user = await this.userRepo.findOneBy({ id });
    if (!user) throw new NotFoundException(`Usuário #${id} não encontrado`);
    return user;
  }

  /** Busca pela API: aluno só vê o próprio cadastro; professor e admin, qualquer um. */
  findOneFor(id: number, currentUser: CurrentUserPayload) {
    if (currentUser.userType === 'aluno' && currentUser.id !== id) {
      throw new ForbiddenException('Você só pode ver o próprio cadastro');
    }
    return this.findOne(id);
  }

  async update(
    id: number,
    dto: UpdateUserDto,
    currentUser: CurrentUserPayload,
  ) {
    const isAdmin = currentUser.userType === 'admin';
    if (!isAdmin && currentUser.id !== id) {
      throw new ForbiddenException('Você só pode alterar o próprio perfil');
    }
    if (dto.userType !== undefined && !isAdmin) {
      throw new ForbiddenException(
        'Somente administradores podem alterar o tipo de usuário',
      );
    }

    const user = await this.findOne(id);
    if (
      dto.email &&
      dto.email !== user.email &&
      (await this.findByEmail(dto.email))
    ) {
      throw new ConflictException('E-mail já cadastrado');
    }

    const changes: Partial<User> = { ...dto };
    if (dto.password) changes.password = await bcrypt.hash(dto.password, 10);
    Object.assign(user, changes);
    return this.userRepo.save(user);
  }

  /** Dados mínimos para validar um token de login (existe? redefiniu a senha?). */
  findAuthState(id: number) {
    return this.userRepo.findOne({
      where: { id },
      select: { id: true, passwordChangedAt: true },
    });
  }

  /** Guarda o hash do token de redefinição de senha e a validade. */
  async setResetToken(id: number, tokenHash: string, expiresAt: Date) {
    await this.userRepo.update(id, {
      resetTokenHash: tokenHash,
      resetTokenExpiresAt: expiresAt,
    });
  }

  /** Usuário dono de um token de redefinição ainda válido. */
  async findByValidResetToken(tokenHash: string) {
    const user = await this.userRepo.findOneBy({ resetTokenHash: tokenHash });
    if (!user?.resetTokenExpiresAt || user.resetTokenExpiresAt <= new Date()) {
      return null;
    }
    return user;
  }

  /** Troca a senha pelo fluxo de "esqueci minha senha" e invalida o token e os logins antigos. */
  async resetPassword(user: User, newPassword: string) {
    user.password = await bcrypt.hash(newPassword, 10);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    user.passwordChangedAt = new Date();
    await this.userRepo.save(user);
  }

  /**
   * Remove o usuário e os vínculos dele. Presenças, notificações, Strava e
   * organização de eventos já saem em cascata pelo banco; matrículas,
   * inscrições e respostas de pesquisa não, então saem aqui na mesma
   * transação. Professor com treinos é recusado: apagar os treinos junto
   * levaria as matrículas e o histórico dos alunos.
   */
  async remove(id: number) {
    const user = await this.findOne(id);
    return this.dataSource.transaction(async (manager) => {
      const trainings = await manager.query(
        'SELECT COUNT(*) AS total FROM training WHERE professorId = ?',
        [id],
      );
      const total = Number(trainings[0]?.total ?? 0);
      if (total > 0) {
        throw new ConflictException(
          `${user.name} ainda é responsável por ${total} treino(s). ` +
            'Exclua os treinos ou passe para outro professor antes de remover.',
        );
      }
      await manager.query('DELETE FROM enrollment WHERE userId = ?', [id]);
      await manager.query('DELETE FROM event_registration WHERE userId = ?', [
        id,
      ]);
      await manager.query('DELETE FROM survey_response WHERE userId = ?', [id]);
      // Eventos criados pela pessoa continuam existindo, só sem criador.
      await manager.query('UPDATE event SET userId = NULL WHERE userId = ?', [
        id,
      ]);
      return manager.delete(User, id);
    });
  }
}
