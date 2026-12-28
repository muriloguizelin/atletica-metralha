export const FULL_NAME_REGEX = /^[\p{L}]+(?:\s+[\p{L}'-]+)+$/u;
export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,100}$/;
export const CPF_REGEX = /^(\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})$/;
export const PHONE_REGEX = /^(\(\d{2}\)\s?9?\d{4}-\d{4}|\d{10,11})$/;
export const RG_REGEX = /^[A-Za-z0-9.\-/\s]{5,20}$/;
export const RA_REGEX = /^[A-Za-z0-9.\-/]{4,30}$/;

export function maskCpf(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function isValidCpf(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  let sum1 = 0;
  for (let i = 0; i < 9; i++) {
    sum1 += Number(digits[i]) * (10 - i);
  }
  let check1 = (sum1 * 10) % 11;
  if (check1 === 10) check1 = 0;
  if (check1 !== Number(digits[9])) return false;

  let sum2 = 0;
  for (let i = 0; i < 10; i++) {
    sum2 += Number(digits[i]) * (11 - i);
  }
  let check2 = (sum2 * 10) % 11;
  if (check2 === 10) check2 = 0;
  return check2 === Number(digits[10]);
}

export function isValidPhone(raw: string): boolean {
  if (!PHONE_REGEX.test(raw.trim())) return false;
  const digits = raw.replace(/\D/g, '');
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99) return false;
  if (digits.length === 11 && digits[2] !== '9') return false;
  return true;
}

export interface RegisterFields {
  name: string;
  email: string;
  password: string;
  cpf: string;
  rg: string;
  phone: string;
  ra: string;
}

export function validateRegisterFields(fields: RegisterFields): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedName = fields.name.trim().replace(/\s+/g, ' ');
  if (!trimmedName) {
    errors.name = 'Informe seu nome completo.';
  } else if (trimmedName.length < 3 || trimmedName.length > 120 || !FULL_NAME_REGEX.test(trimmedName)) {
    errors.name = 'Informe nome e sobrenome válidos (apenas letras).';
  }

  const trimmedEmail = fields.email.trim();
  if (!trimmedEmail) {
    errors.email = 'Informe seu e-mail.';
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Informe um e-mail válido (ex.: nome@dominio.com.br).';
  }

  if (!fields.password) {
    errors.password = 'Informe uma senha.';
  } else if (!PASSWORD_REGEX.test(fields.password)) {
    errors.password = 'Mínimo 8 caracteres, com pelo menos uma letra e um número.';
  }

  const trimmedCpf = fields.cpf.trim();
  if (!trimmedCpf) {
    errors.cpf = 'Informe seu CPF.';
  } else if (!CPF_REGEX.test(trimmedCpf) || !isValidCpf(trimmedCpf)) {
    errors.cpf = 'CPF inválido. Verifique os 11 dígitos.';
  }

  const trimmedPhone = fields.phone.trim();
  if (!trimmedPhone) {
    errors.phone = 'Informe seu WhatsApp com DDD.';
  } else if (!isValidPhone(trimmedPhone)) {
    errors.phone = 'WhatsApp inválido. Ex.: (65) 99999-9999.';
  }

  const trimmedRg = fields.rg.trim();
  if (trimmedRg && !RG_REGEX.test(trimmedRg)) {
    errors.rg = 'RG inválido (5 a 20 caracteres).';
  }

  const trimmedRa = fields.ra.trim();
  if (trimmedRa && !RA_REGEX.test(trimmedRa)) {
    errors.ra = 'RA inválido (4 a 30 caracteres sem espaços).';
  }

  return errors;
}
