// Geração dos dados de teste. Sem DOM: roda no popup e nos testes (node --test).
// Todos os geradores devolvem o valor já pontuado; use semPontuacao() para remover.

export const DDDS = [
    11, 12, 13, 14, 15, 16, 17, 18, 19, // SP
    21, 22, 24, 27, 28,                 // RJ, ES
    31, 32, 33, 34, 35, 37, 38,         // MG
    41, 42, 43, 44, 45, 46, 47, 48, 49, // PR, SC
    51, 53, 54, 55,                     // RS
    61, 62, 63, 64, 65, 66, 67, 68, 69, // Centro-Oeste, TO, AC, RO
    71, 73, 74, 75, 77, 79,             // BA, SE
    81, 82, 83, 84, 85, 86, 87, 88, 89, // Nordeste
    91, 92, 93, 94, 95, 96, 97, 98, 99, // Norte, MA
];

const DIGITOS = '0123456789';
// Subconjunto das letras aceitas: evita as que se confundem com outros caracteres.
const LETRAS_CNPJ = 'ABCDEGHJKLMNPRSTVWXYZ';

const inteiro = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const sortear = (lista) => lista[inteiro(0, lista.length - 1)];
const caracteres = (tamanho, alfabeto = DIGITOS) =>
    Array.from({ length: tamanho }, () => sortear(alfabeto)).join('');

// Módulo 11, da direita para a esquerda, com pesos de 2 até pesoMaximo (e recomeçando).
// Cada caractere vale o código ASCII - 48, regra que também cobre o CNPJ alfanumérico.
function digitoVerificador(base, pesoMaximo) {
    let soma = 0;
    [...base].reverse().forEach((c, i) => {
        soma += (c.charCodeAt(0) - 48) * (2 + (i % (pesoMaximo - 1)));
    });
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
}

function comDigitos(base, pesoMaximo) {
    const primeiro = base + digitoVerificador(base, pesoMaximo);
    return primeiro + digitoVerificador(primeiro, pesoMaximo);
}

export const completarCPF = (base) => comDigitos(base, 11);
export const completarCNPJ = (base) => comDigitos(base, 9);

export function gerarCPF() {
    let base;
    do {
        base = caracteres(9);
    } while (/^(\d)\1+$/.test(base)); // 111.111.111-11 e afins são recusados por validadores
    return completarCPF(base).replace(/(.{3})(.{3})(.{3})(.{2})/, '$1.$2.$3-$4');
}

export function gerarCNPJ(alfanumerico = false) {
    let raiz;
    do {
        raiz = caracteres(8, alfanumerico ? DIGITOS + LETRAS_CNPJ : DIGITOS);
    } while (alfanumerico ? !/[A-Z]/.test(raiz) : /^(\d)\1+$/.test(raiz));
    return completarCNPJ(`${raiz}0001`).replace(
        /(.{2})(.{3})(.{3})(.{4})(.{2})/,
        '$1.$2.$3/$4-$5',
    );
}

export function gerarCelular() {
    return `(${sortear(DDDS)}) 9${inteiro(6, 9)}${caracteres(3)}-${caracteres(4)}`;
}

export function gerarTelefoneFixo() {
    return `(${sortear(DDDS)}) ${inteiro(2, 5)}${caracteres(3)}-${caracteres(4)}`;
}

// Data de nascimento de alguém com idade entre 18 e 80 anos em `hoje`.
export function gerarNascimento(hoje = new Date()) {
    const ano = hoje.getFullYear();
    const maisNovo = new Date(ano - 18, hoje.getMonth(), hoje.getDate());
    const diasPossiveis = Math.floor(62 * 365.25);
    const data = new Date(maisNovo);
    data.setDate(data.getDate() - inteiro(0, diasPossiveis));
    const dois = (n) => String(n).padStart(2, '0');
    return `${dois(data.getDate())}/${dois(data.getMonth() + 1)}/${data.getFullYear()}`;
}

// 80% dos sorteios saem dos nomes comuns; o resto traz variedade.
const sortearNome = ({ comuns, outros }) => sortear(Math.random() < 0.8 ? comuns : outros);

export function gerarNome(dados, completo = true) {
    const nome = sortearNome(dados.nomes);
    return completo ? `${nome} ${sortearNome(dados.sobrenomes)}` : nome;
}

// example.com é reservado (RFC 2606): nunca chega à caixa de uma pessoa real.
export function gerarEmail(nome) {
    const usuario = nome
        .normalize('NFD')
        .replace(/[\u0300-\u036f']/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.');
    return `${usuario}${inteiro(1, 99)}@example.com`;
}

export const semPontuacao = (valor) => valor.replace(/[^0-9A-Za-z]/g, '');
