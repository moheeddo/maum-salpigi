import bcrypt from "bcryptjs";

const PEPPER = process.env.MASTER_PIN_PEPPER ?? "";

const ROUNDS = 10;

function withPepper(pin: string): string {
  return `${pin}::${PEPPER}`;
}

export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(withPepper(pin), ROUNDS);
}

export async function verifyPin(pin: string, hash: string): Promise<boolean> {
  return bcrypt.compare(withPepper(pin), hash);
}

export function generateStudentPin(): string {
  // 4자리 PIN, 0000~0009 같은 약한 패턴 회피
  let pin = "";
  while (pin === "" || /^(\d)\1{3}$/.test(pin) || /^0{3}/.test(pin)) {
    pin = String(Math.floor(1000 + Math.random() * 9000));
  }
  return pin;
}

export function isValidStudentPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function isValidMasterPin(pin: string): boolean {
  return /^\d{8}$/.test(pin);
}
