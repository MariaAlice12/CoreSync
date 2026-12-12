import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const findAuthState = jest.fn();
  const strategy = new JwtStrategy({ findAuthState } as never);
  const payload = (iat: number) => ({
    sub: 1,
    email: 'a@x.com',
    userType: 'aluno',
    iat,
  });
  const at = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

  it('aceita token de conta sem redefinição de senha', async () => {
    findAuthState.mockResolvedValue({ id: 1, passwordChangedAt: null });
    await expect(
      strategy.validate(payload(at('2026-12-01T10:00:00Z'))),
    ).resolves.toMatchObject({ id: 1 });
  });

  it('recusa token emitido antes da redefinição de senha', async () => {
    findAuthState.mockResolvedValue({
      id: 1,
      passwordChangedAt: new Date('2026-12-10T10:00:00Z'),
    });
    await expect(
      strategy.validate(payload(at('2026-12-09T10:00:00Z'))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('aceita token emitido depois (inclusive no mesmo segundo)', async () => {
    findAuthState.mockResolvedValue({
      id: 1,
      passwordChangedAt: new Date('2026-12-10T10:00:00.700Z'),
    });
    await expect(
      strategy.validate(payload(at('2026-12-10T10:00:00Z'))),
    ).resolves.toBeDefined();
  });

  it('recusa token de conta removida', async () => {
    findAuthState.mockResolvedValue(null);
    await expect(
      strategy.validate(payload(at('2026-12-10T10:00:00Z'))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
