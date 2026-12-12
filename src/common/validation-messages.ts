import { BadRequestException, ValidationError } from '@nestjs/common';

/** Nome de cada campo na tela; `f` marca feminino (obrigatória, inválida). */
const FIELDS: Record<string, { label: string; f?: boolean }> = {
  name: { label: 'Nome' },
  email: { label: 'E-mail' },
  password: { label: 'Senha', f: true },
  telephone: { label: 'Telefone' },
  course: { label: 'Curso' },
  shift: { label: 'Turno' },
  campus: { label: 'Campus' },
  userType: { label: 'Tipo de usuário' },
  modality: { label: 'Modalidade', f: true },
  description: { label: 'Descrição', f: true },
  weekdays: { label: 'Dias da semana' },
  hour: { label: 'Horário' },
  durationMinutes: { label: 'Duração', f: true },
  address: { label: 'Local' },
  maxStudents: { label: 'Máximo de alunos' },
  minStudents: { label: 'Mínimo de alunos' },
  professorId: { label: 'Professor' },
  trainingId: { label: 'Treino' },
  eventId: { label: 'Evento' },
  userId: { label: 'Usuário' },
  selfLevel: { label: 'Nível' },
  title: { label: 'Título' },
  image: { label: 'URL da imagem', f: true },
  date: { label: 'Data', f: true },
  location: { label: 'Local' },
  organizerIds: { label: 'Organizadores' },
  bracketType: { label: 'Chaveamento' },
  teamCount: { label: 'Número de equipes' },
  rating: { label: 'Nota', f: true },
  notes: { label: 'Observações', f: true },
  metrics: { label: 'Métricas', f: true },
  value: { label: 'Valor' },
  unit: { label: 'Unidade', f: true },
  comment: { label: 'Comentário' },
  token: { label: 'Link de redefinição' },
  active: { label: 'Ativo' },
};

function field(property: string) {
  return FIELDS[property] ?? { label: property };
}

const firstNumber = (msg: string) => msg.match(/-?\d+(\.\d+)?/)?.[0] ?? '';

/** Traduz uma mensagem padrão do class-validator; mensagens próprias passam direto. */
export function translateConstraint(
  property: string,
  key: string,
  message: string,
): string {
  // Mensagens escritas nos DTOs já estão em português.
  if (!/\b(must|should|property)\b/.test(message)) return message;
  const { label, f } = field(property);
  const o = f ? 'a' : 'o';
  const n = firstNumber(message);
  switch (key) {
    case 'isNotEmpty':
    case 'isDefined':
      return `${label} é obrigatóri${o}`;
    case 'isString':
      return `${label} deve ser um texto`;
    case 'isEmail':
      return `${label} inválid${o}`;
    case 'minLength':
      return `${label} deve ter pelo menos ${n} caracteres`;
    case 'maxLength':
      return `${label} deve ter no máximo ${n} caracteres`;
    case 'isInt':
    case 'isNumber':
      return `${label} deve ser um número`;
    case 'isPositive':
      return `${label} deve ser maior que zero`;
    case 'min':
      return `${label} deve ser no mínimo ${n}`;
    case 'max':
      return `${label} deve ser no máximo ${n}`;
    case 'isIn':
    case 'isEnum':
      return `${label} tem um valor inválido`;
    case 'isDateString':
    case 'isDate':
      return `${label} deve ser uma data válida`;
    case 'isBoolean':
      return `${label} deve ser verdadeiro ou falso`;
    case 'isArray':
      return `${label} deve ser uma lista`;
    case 'arrayNotEmpty':
    case 'arrayMinSize':
      return `Escolha ao menos um item em ${label}`;
    case 'arrayMaxSize':
      return `${label}: no máximo ${n} itens`;
    case 'isUrl':
      return `${label} deve ser um endereço válido`;
    case 'whitelistValidation':
      return `O campo ${property} não é permitido`;
    default:
      return `${label} está em formato inválido`;
  }
}

/** Junta as mensagens de todos os campos, inclusive os aninhados (ex.: métricas). */
export function collectMessages(errors: ValidationError[]): string[] {
  const out: string[] = [];
  for (const err of errors) {
    for (const [key, msg] of Object.entries(err.constraints ?? {})) {
      out.push(translateConstraint(err.property, key, msg));
    }
    if (err.children?.length) out.push(...collectMessages(err.children));
  }
  return [...new Set(out)];
}

export const validationExceptionFactory = (errors: ValidationError[]) =>
  new BadRequestException(collectMessages(errors));
