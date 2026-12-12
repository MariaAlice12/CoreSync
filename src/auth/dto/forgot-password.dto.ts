import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class ForgotPasswordDto {
  @IsEmail({}, { message: 'Informe um e-mail válido' })
  @ApiProperty({ type: String, example: 'user@email.com' })
  email: string;
}
