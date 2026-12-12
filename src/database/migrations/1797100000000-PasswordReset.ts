import { MigrationInterface, QueryRunner } from 'typeorm';

// "Esqueci minha senha": hash e validade do token enviado por e-mail, e a data
// da última redefinição (logins emitidos antes dela deixam de valer).
export class PasswordReset1797100000000 implements MigrationInterface {
  name = 'PasswordReset1797100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE \`user\` ADD \`resetTokenHash\` varchar(64) NULL, ADD \`resetTokenExpiresAt\` datetime NULL, ADD \`passwordChangedAt\` datetime NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX \`IDX_user_resetTokenHash\` ON \`user\` (\`resetTokenHash\`)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX \`IDX_user_resetTokenHash\` ON \`user\``,
    );
    await queryRunner.query(
      `ALTER TABLE \`user\` DROP COLUMN \`passwordChangedAt\`, DROP COLUMN \`resetTokenExpiresAt\`, DROP COLUMN \`resetTokenHash\``,
    );
  }
}
