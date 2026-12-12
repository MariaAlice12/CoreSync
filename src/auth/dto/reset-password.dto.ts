import { ApiProperty } from '@nestjs/swagger';
import { IsHexadecimal, Length, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @IsHexadecimal({ message: 'Link de redefinição inválido' })
  @Length(64, 64, { message: 'Link de redefinição inválido' })
  @ApiProperty({ type: String, description: 'Token recebido no e-mail' })
  token: string;

  @MinLength(6, { message: 'A senha deve ter pelo menos 6 caracteres' })
  @ApiProperty({ type: String, example: 'novaSenha123' })
  password: string;
}
