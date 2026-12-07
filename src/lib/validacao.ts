/** Validações de documentos e contatos brasileiros. Nunca incluem o valor recebido nas mensagens. */

export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/** CPF com os dois dígitos verificadores corretos (e que não seja uma sequência repetida). */
export function cpfValido(cpf: string): boolean {
  const digitos = somenteDigitos(cpf);
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) {
    return false;
  }
  const numeros = [...digitos].map(Number);
  for (const posicao of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < posicao; i++) {
      soma += numeros[i]! * (posicao + 1 - i);
    }
    const verificador = ((soma * 10) % 11) % 10;
    if (verificador !== numeros[posicao]) {
      return false;
    }
  }
  return true;
}

/**
 * Celular brasileiro → 11 dígitos (DDD + 9 + 8 dígitos), como fica gravado no banco.
 * Aceita máscara e o DDI 55. Devolve null se não for um celular válido.
 */
export function normalizarCelular(valor: string): string | null {
  let digitos = somenteDigitos(valor);
  if (digitos.length === 13 && digitos.startsWith('55')) {
    digitos = digitos.slice(2);
  }
  return /^[1-9]{2}9\d{8}$/.test(digitos) ? digitos : null;
}

/** Celular de 11 dígitos → formato do Supabase Auth (DDI + número, sem o "+"). */
export function celularParaAuth(celular: string): string {
  return `55${celular}`;
}
