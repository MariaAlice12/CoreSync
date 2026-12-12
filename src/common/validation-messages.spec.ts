import { translateConstraint, collectMessages } from './validation-messages';

describe('validation-messages', () => {
  it('traduz as mensagens padrão com o nome do campo na tela', () => {
    expect(
      translateConstraint(
        'password',
        'minLength',
        'password must be longer than or equal to 6 characters',
      ),
    ).toBe('Senha deve ter pelo menos 6 caracteres');
    expect(
      translateConstraint('name', 'isNotEmpty', 'name should not be empty'),
    ).toBe('Nome é obrigatório');
    expect(
      translateConstraint('email', 'isEmail', 'email must be an email'),
    ).toBe('E-mail inválido');
  });

  it('mantém mensagens já escritas em português', () => {
    expect(
      translateConstraint('email', 'isEmail', 'Informe um e-mail válido'),
    ).toBe('Informe um e-mail válido');
  });

  it('inclui erros de campos aninhados', () => {
    const msgs = collectMessages([
      {
        property: 'metrics',
        children: [
          {
            property: '0',
            children: [
              {
                property: 'name',
                constraints: { isNotEmpty: 'name should not be empty' },
                children: [],
              },
            ],
          },
        ],
      },
    ] as never);
    expect(msgs).toEqual(['Nome é obrigatório']);
  });
});
