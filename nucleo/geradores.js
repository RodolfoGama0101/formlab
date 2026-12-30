// Geradores de cada dado, sem DOM nem APIs do Chrome: rodam na extensão e nos testes.
// Devolvem o valor já pontuado; use semPontuacao() para remover.

import { ENDERECOS, ESTADOS } from '../dados/enderecos.js';
import { NOMES } from '../dados/nomes.js';

const DIGITOS = '0123456789';
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// Subconjunto das letras aceitas no CNPJ: evita as que se confundem com outros caracteres.
const LETRAS_CNPJ = 'ABCDEGHJKLMNPRSTVWXYZ';

const inteiro = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const sortear = (lista) => lista[inteiro(0, lista.length - 1)];
const caracteres = (tamanho, alfabeto = DIGITOS) =>
    Array.from({ length: tamanho }, () => sortear(alfabeto)).join('');
const doisDigitos = (n) => String(n).padStart(2, '0');

// Preenche a máscara trocando cada # pelo próximo caractere do valor.
function mascara(valor, formato) {
    let i = 0;
    return formato.replace(/#/g, () => valor[i++]);
}

export const semPontuacao = (valor) => valor.replace(/[^0-9A-Za-z]/g, '');

export const semAcentos = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* ---------- Dígitos verificadores ---------- */

// Cada caractere vale o código ASCII - 48, regra que também cobre o CNPJ alfanumérico.
const somaPonderada = (base, pesos) =>
    [...base].reduce((soma, c, i) => soma + (c.charCodeAt(0) - 48) * pesos[i], 0);

// Módulo 11 mais comum: pesos de 2 a pesoMaximo, da direita para a esquerda, recomeçando.
function digitoModulo11(base, pesoMaximo) {
    const pesos = [...base].map((_, i) => 2 + ((base.length - 1 - i) % (pesoMaximo - 1)));
    const resto = somaPonderada(base, pesos) % 11;
    return resto < 2 ? 0 : 11 - resto;
}

function comDoisDigitos(base, pesoMaximo) {
    const parcial = base + digitoModulo11(base, pesoMaximo);
    return parcial + digitoModulo11(parcial, pesoMaximo);
}

export const completarCPF = (base) => comDoisDigitos(base, 11);
export const completarCNPJ = (base) => comDoisDigitos(base, 9);
export const completarPIS = (base) => base + digitoModulo11(base, 9);
export const completarRenavam = completarPIS;

export function completarRG(base) {
    const digito = (11 - (somaPonderada(base, [2, 3, 4, 5, 6, 7, 8, 9]) % 11)) % 11;
    return base + (digito === 10 ? 'X' : digito);
}

// Os casos em que o resto é 10 têm regras que variam entre validadores.
// Nesses casos devolve null, e quem gera sorteia outra base.
export function completarCNH(base) {
    const primeiro = somaPonderada(base, [9, 8, 7, 6, 5, 4, 3, 2, 1]) % 11;
    const segundo = somaPonderada(base, [1, 2, 3, 4, 5, 6, 7, 8, 9]) % 11;
    return primeiro === 10 || segundo === 10 ? null : `${base}${primeiro}${segundo}`;
}

export function completarTitulo(sequencia, codigoUF) {
    const uf = doisDigitos(codigoUF);
    const primeiro = somaPonderada(sequencia, [2, 3, 4, 5, 6, 7, 8, 9]) % 11;
    const segundo = somaPonderada(uf + primeiro, [7, 8, 9]) % 11;
    // SP e MG trocam 0 por 1; resto 10 varia. Evitar os dois mantém o título válido em toda parte.
    if ([0, 10].includes(primeiro) || [0, 10].includes(segundo)) return null;
    return `${sequencia}${uf}${primeiro}${segundo}`;
}

export function completarCNS(base) {
    const pesos = Array.from({ length: 14 }, (_, i) => 15 - i);
    const digito = (11 - (somaPonderada(base, pesos) % 11)) % 11;
    return digito === 10 ? null : base + digito;
}

function repetirAte(gerar) {
    let valor;
    do {
        valor = gerar();
    } while (!valor);
    return valor;
}

const todosIguais = (valor) => /^(.)\1+$/.test(valor);
const sequencia = (tamanho) =>
    repetirAte(() => {
        const base = caracteres(tamanho);
        return todosIguais(base) ? null : base;
    });

/* ---------- Documentos ---------- */

export function gerarCPF(uf) {
    const base = sequencia(8) + (uf ? ESTADOS[uf].cpf : inteiro(0, 9));
    return mascara(completarCPF(base), '###.###.###-##');
}

export function gerarCNPJ(alfanumerico = false) {
    const raiz = alfanumerico
        ? repetirAte(() => caracteres(8, DIGITOS + LETRAS_CNPJ).match(/.*[A-Z].*/)?.[0])
        : sequencia(8);
    return mascara(completarCNPJ(`${raiz}0001`), '##.###.###/####-##');
}

export const gerarRG = () =>
    mascara(completarRG(inteiro(1, 5) + caracteres(7)), '##.###.###-#');
export const gerarCNH = () => repetirAte(() => completarCNH(sequencia(9)));
export const gerarPIS = () => mascara(completarPIS(`1${sequencia(9)}`), '###.#####.##-#');
export const gerarRenavam = () => completarRenavam(`0${sequencia(9)}`);
export const gerarTitulo = (uf) =>
    mascara(
        repetirAte(() => completarTitulo(sequencia(8), ESTADOS[uf].titulo)),
        '#### #### ####',
    );
export const gerarCNS = () =>
    mascara(
        repetirAte(() => completarCNS(inteiro(7, 9) + caracteres(13))),
        '### #### #### ####',
    );
export const gerarPlaca = () =>
    caracteres(3, LETRAS) + caracteres(1) + caracteres(1, LETRAS) + caracteres(2);
export const gerarPlacaAntiga = () => `${caracteres(3, LETRAS)}-${caracteres(4)}`;

/* ---------- Pessoa ---------- */

const sortearNome = ({ comuns, outros }) => sortear(Math.random() < 0.8 ? comuns : outros);

export function gerarNome(genero) {
    const lista = genero === 'Feminino' ? NOMES.femininos : NOMES.masculinos;
    return sortearNome(lista);
}

export const gerarGenero = () => sortear(['Feminino', 'Masculino']);
export const gerarSobrenome = () => sortearNome(NOMES.sobrenomes);

const paraIdentificador = (texto, separador) =>
    semAcentos(texto)
        .toLowerCase()
        .replace(/'/g, '')
        .replace(/[^a-z0-9]+/g, separador);

// O domínio padrão é reservado (RFC 2606): nunca chega à caixa de uma pessoa real.
export const gerarEmail = (nome, dominio = 'example.com') =>
    `${paraIdentificador(nome, '.')}${inteiro(1, 99)}@${dominio}`;

export function gerarSenha() {
    // Sem caracteres parecidos (0/O, 1/l/I), com símbolos aceitos pela maioria dos sites
    const grupos = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '@#!$'];
    const senha = [
        ...caracteres(3, grupos[0]),
        ...caracteres(5, grupos[1]),
        ...caracteres(3, grupos[2]),
        ...caracteres(1, grupos[3]),
    ];
    for (let i = senha.length - 1; i > 0; i--) {
        const j = inteiro(0, i);
        [senha[i], senha[j]] = [senha[j], senha[i]];
    }
    return senha.join('');
}

export const gerarCelular = (ddd) => `(${ddd}) 9${inteiro(6, 9)}${caracteres(3)}-${caracteres(4)}`;
export const gerarTelefoneFixo = (ddd) =>
    `(${ddd}) ${inteiro(2, 5)}${caracteres(3)}-${caracteres(4)}`;

// data no formato dd/mm/aaaa
export function calcularIdade(data, hoje = new Date()) {
    const [dia, mes, ano] = data.split('/').map(Number);
    const jaFezAniversario =
        hoje.getMonth() + 1 > mes || (hoje.getMonth() + 1 === mes && hoje.getDate() >= dia);
    return hoje.getFullYear() - ano - (jaFezAniversario ? 0 : 1);
}

export function gerarNascimento(idadeMinima = 18, idadeMaxima = 80, hoje = new Date()) {
    return repetirAte(() => {
        const ano = hoje.getFullYear() - inteiro(idadeMinima, idadeMaxima + 1);
        const mes = inteiro(1, 12);
        const dia = inteiro(1, new Date(ano, mes, 0).getDate());
        const data = `${doisDigitos(dia)}/${doisDigitos(mes)}/${ano}`;
        const idade = calcularIdade(data, hoje);
        return idade >= idadeMinima && idade <= idadeMaxima ? data : null;
    });
}

/* ---------- Endereço ---------- */

const COMPLEMENTOS = [() => `Apto ${inteiro(1, 20)}${inteiro(1, 4)}`, () => `Casa ${inteiro(1, 9)}`,
    () => `Bloco ${sortear('ABCD')}`, () => `Sala ${inteiro(1, 30)}`];

export function gerarEndereco(uf) {
    const opcoes = uf ? ENDERECOS.filter((e) => e[4] === uf) : ENDERECOS;
    const [cep, rua, bairro, cidade, sigla, ddd] = sortear(opcoes);
    return {
        cep,
        rua,
        numero: String(inteiro(10, 1999)),
        complemento: sortear(COMPLEMENTOS)(),
        bairro,
        cidade,
        estado: ESTADOS[sigla].nome,
        uf: sigla,
        ddd: String(ddd),
    };
}

/* ---------- Empresa ---------- */

const RAMOS = ['Tecnologia', 'Engenharia', 'Consultoria', 'Transportes', 'Alimentos', 'Móveis',
    'Papelaria', 'Construções', 'Confecções', 'Logística', 'Eventos', 'Cosméticos'];
const CARGOS = ['Analista de Sistemas', 'Gerente de Vendas', 'Assistente de Compras', 'Dentista',
    'Especialista em Marketing', 'Economista', 'Jornalista', 'Motorista', 'Recepcionista'];

export function gerarEmpresa() {
    const fantasia = `${gerarSobrenome().replace(/^d[ae] /, '')} ${sortear(RAMOS)}`;
    return {
        empresa: `${fantasia} Ltda`,
        fantasia,
        site: `https://${paraIdentificador(fantasia, '-')}.example.com`,
    };
}

export const gerarCargo = () => sortear(CARGOS);

/* ---------- Cartão ---------- */

// Números de teste publicados por gateways de pagamento, não sorteados: um número
// aleatório com dígito válido poderia ser o cartão de alguém.
export const CARTOES = [
    ['Visa', '4111 1111 1111 1111'],
    ['Visa', '4242 4242 4242 4242'],
    ['Mastercard', '5555 5555 5555 4444'],
    ['Mastercard', '5105 1051 0510 5100'],
    ['American Express', '3782 822463 10005'],
    ['Elo', '6362 9700 0045 7013'],
    ['Hipercard', '6062 8256 2425 4001'],
];

export function gerarCartao(hoje = new Date()) {
    const [bandeira, cartaoNumero] = sortear(CARTOES);
    const ano = (hoje.getFullYear() + inteiro(2, 5)) % 100;
    return {
        bandeira,
        cartaoNumero,
        cartaoValidade: `${doisDigitos(inteiro(1, 12))}/${doisDigitos(ano)}`,
        cartaoCvv: caracteres(bandeira === 'American Express' ? 4 : 3),
    };
}
