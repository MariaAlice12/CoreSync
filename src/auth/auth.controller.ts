import { Controller, Post, Body, UseGuards, HttpCode } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBody, ApiResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Limita tentativas de login (10 por minuto por IP) contra força bruta.
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @ApiOperation({ summary: 'Login do usuário' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, description: 'Retorna o JWT e dados do usuário' })
  @ApiResponse({ status: 401, description: 'Credenciais inválidas' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // Também limitado: evita disparar e-mails em massa e testar tokens às cegas.
  @UseGuards(ThrottlerGuard)
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Envia por e-mail o link para redefinir a senha',
    description:
      'Responde igual exista ou não a conta, para não revelar e-mails cadastrados.',
  })
  @ApiBody({ type: ForgotPasswordDto })
  @ApiResponse({ status: 200, description: 'Pedido recebido' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @UseGuards(ThrottlerGuard)
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Define a nova senha com o token do e-mail' })
  @ApiBody({ type: ResetPasswordDto })
  @ApiResponse({ status: 200, description: 'Senha redefinida' })
  @ApiResponse({ status: 400, description: 'Link inválido ou expirado' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.password);
  }
}
