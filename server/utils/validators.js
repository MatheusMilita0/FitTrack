export function validateCpf(cpf) {
  if (!cpf || typeof cpf !== "string") return false;
  const clean = cpf.replace(/\D/g, "");
  if (clean.length !== 11) return false;

  if (/^(\d)\1{10}$/.test(clean)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(clean.charAt(i), 10) * (10 - i);
  }
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(9), 10)) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(clean.charAt(i), 10) * (11 - i);
  }
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(10), 10)) return false;

  return true;
}

export function validatePassword(senha) {
  if (!senha || typeof senha !== "string") return false;
  if (senha.length < 6) return false;
  const hasUpper = /[A-Z]/.test(senha);
  const hasLower = /[a-z]/.test(senha);
  return hasUpper && hasLower;
}

export function validateName(nome) {
  if (!nome || typeof nome !== "string") return false;
  const trimmed = nome.trim();
  if (trimmed.length < 2 || trimmed.length > 100) return false;
  return /^[A-Za-zÀ-ÖØ-öø-ÿ ]+$/u.test(trimmed);
}

export function validateEmail(email) {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 150) return false;

  if (trimmed.startsWith(".") || trimmed.endsWith(".")) return false;

  const emailRegex =
    /^[a-zA-Z0-9_!#$%&'*+/=?`{|}~^.-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;

  if (!emailRegex.test(trimmed)) return false;
  if (trimmed.includes("..")) return false;

  const [localPart, domain] = trimmed.split("@");
  if (!localPart || !domain) return false;
  if (localPart.startsWith(".") || localPart.endsWith(".")) return false;
  if (domain.startsWith(".") || domain.endsWith(".")) return false;

  return true;
}

export function validateWeight(peso) {
  if (peso === undefined || peso === null || peso === "") return true;
  const num = Number(peso);
  if (!Number.isFinite(num)) return false;
  return num >= 20 && num <= 400;
}

// Aceita altura em metros (1.0-2.5) ou centímetros (100-250) e normaliza para cm.
export function normalizeAndValidateHeight(altura) {
  if (altura === undefined || altura === null || altura === "") {
    return { valid: true, heightCm: null };
  }
  const num = Number(altura);
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, heightCm: null };
  }

  if (num >= 1.0 && num <= 2.5) {
    return { valid: true, heightCm: Math.round(num * 100) };
  }

  if (num >= 100 && num <= 250) {
    return { valid: true, heightCm: Math.round(num) };
  }

  return { valid: false, heightCm: null };
}

export function validateLoginIdentifier(identifier) {
  if (!identifier || typeof identifier !== "string") return false;
  const trimmed = identifier.trim();
  if (trimmed.includes("@")) {
    return validateEmail(trimmed);
  }
  const cleanCpf = trimmed.replace(/\D/g, "");
  return cleanCpf.length === 11 && validateCpf(cleanCpf);
}
