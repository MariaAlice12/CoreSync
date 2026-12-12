import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { UserService } from '../user/user.service';
import { MailService } from '../notification/mail.service';
import { LoginDto } from './dto/login.dto';

/** Validade do link de "esqueci minha senha". */
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );

/** Endereço do site usado nos links dos e-mails (primeiro de FRONTEND_URL). */
const frontendUrl = () =>
  (process.env.FRONTEND_URL ?? 'http://localhost:5173')
    .split(',')[0]
    .replace(/\/$/, '');

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private userService: UserService,
    private jwtService: JwtService,
    private mailService: MailService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.userService.findByEmail(dto.email);
    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Credenciais inválidas');
    }
    const payload = {
      sub: user.id,
      email: user.email,
      userType: user.userType,
    };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        userType: user.userType,
      },
    };
  }

  /**
   * Envia o link de redefinição de senha. A resposta é a mesma exista ou não
   * a conta, para não revelar quais e-mails estão cadastrados. No banco fica
   * só o hash do token; o token em si vai apenas no e-mail.
   */
  async forgotPassword(email: string) {
    const user = await this.userService.findByEmail(email);
    if (user) {
      const token = randomBytes(32).toString('hex');
      await this.userService.setResetToken(
        user.id,
        sha256(token),
        new Date(Date.now() + RESET_TOKEN_TTL_MS),
      );
      const link = `${frontendUrl()}/redefinir-senha?token=${token}`;
      const sent = await this.mailService.send({
        to: user.email,
        subject: '[CoreSync] Redefinição de senha',
        text:
          `Olá, ${user.name}!\n\n` +
          `Recebemos um pedido para redefinir a senha da sua conta no CoreSync.\n` +
          `Para criar uma nova senha, abra o link abaixo (válido por 1 hora):\n\n${link}\n\n` +
          `Se não foi você, ignore este e-mail: sua senha continua a mesma.`,
        html:
          `<p>Olá, ${escapeHtml(user.name)}!</p>` +
          `<p>Recebemos um pedido para redefinir a senha da sua conta no CoreSync.</p>` +
          `<p><a href="${escapeHtml(link)}">Criar uma nova senha</a> (link válido por 1 hora)</p>` +
          `<p>Se não foi você, ignore este e-mail: sua senha continua a mesma.</p>`,
      });
      if (!sent) {
        // Sem SMTP o e-mail não sai; o link fica no log da API para testes locais.
        this.logger.warn(
          `E-mail de redefinição não enviado (SMTP desligado ou falhou) para o usuário #${user.id}. Link: ${link}`,
        );
      }
    }
    return {
      message:
        'Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha.',
    };
  }

  /** Troca a senha com o token do e-mail; o token só pode ser usado uma vez. */
  async resetPassword(token: string, password: string) {
    const user = await this.userService.findByValidResetToken(sha256(token));
    if (!user) {
      throw new BadRequestException(
        'Link inválido ou expirado. Peça um novo em "Esqueci minha senha".',
      );
    }
    await this.userService.resetPassword(user, password);
    return { message: 'Senha redefinida. Entre com a nova senha.' };
  }
}
