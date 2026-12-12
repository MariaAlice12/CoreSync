import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AuthService, RESET_TOKEN_TTL_MS } from './auth.service';

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

describe('AuthService: esqueci minha senha', () => {
  let users: Record<string, jest.Mock>;
  let mail: { send: jest.Mock };
  let service: AuthService;
  const ana = { id: 1, name: 'Ana', email: 'ana@x.com' };

  beforeEach(() => {
    process.env.FRONTEND_URL = 'https://site.exemplo/,http://localhost:5173';
    users = {
      findByEmail: jest.fn().mockResolvedValue(ana),
      setResetToken: jest.fn(),
      findByValidResetToken: jest.fn(),
      resetPassword: jest.fn(),
    };
    mail = { send: jest.fn().mockResolvedValue(true) };
    service = new AuthService(users as never, {} as never, mail as never);
  });

  it('gera token, guarda só o hash e envia o link por e-mail', async () => {
    const before = Date.now();
    await service.forgotPassword('ana@x.com');

    const [id, hash, expiresAt] = users.setResetToken.mock.calls[0];
    expect(id).toBe(1);
    const sent = mail.send.mock.calls[0][0];
    expect(sent.to).toBe('ana@x.com');
    const token = /redefinir-senha\?token=([0-9a-f]{64})/.exec(sent.text)![1];
    expect(sent.text).toContain('https://site.exemplo/redefinir-senha?token=');
    expect(hash).toBe(sha256(token));
    expect(hash).not.toBe(token);
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(
      before + RESET_TOKEN_TTL_MS,
    );
  });

  it('e-mail não cadastrado: mesma resposta e nenhum envio', async () => {
    const known = await service.forgotPassword('ana@x.com');
    jest.clearAllMocks();
    users.findByEmail.mockResolvedValue(null);

    const unknown = await service.forgotPassword('ninguem@x.com');
    expect(unknown).toEqual(known);
    expect(users.setResetToken).not.toHaveBeenCalled();
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('o nome do usuário é escapado no HTML do e-mail', async () => {
    users.findByEmail.mockResolvedValue({ ...ana, name: '<b>Ana</b>' });
    await service.forgotPassword('ana@x.com');
    expect(mail.send.mock.calls[0][0].html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
  });

  it('redefine a senha com token válido (procurando pelo hash)', async () => {
    const token = 'a'.repeat(64);
    users.findByValidResetToken.mockResolvedValue(ana);
    await service.resetPassword(token, 'nova123');
    expect(users.findByValidResetToken).toHaveBeenCalledWith(sha256(token));
    expect(users.resetPassword).toHaveBeenCalledWith(ana, 'nova123');
  });

  it('token inválido, expirado ou já usado: 400', async () => {
    users.findByValidResetToken.mockResolvedValue(null);
    await expect(
      service.resetPassword('b'.repeat(64), 'nova123'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(users.resetPassword).not.toHaveBeenCalled();
  });
});
