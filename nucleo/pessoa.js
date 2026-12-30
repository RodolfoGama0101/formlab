// Uma "pessoa" é o conjunto de todos os dados de teste, coerentes entre si:
// o e-mail vem do nome, o DDD, o CPF e o título vêm do estado do endereço.

import * as g from './geradores.js';

export const CATEGORIAS = [
    {
        rotulo: 'Pessoa',
        campos: ['nome', 'primeiroNome', 'sobrenome', 'cpf', 'nascimento', 'nomeMae', 'email', 'senha', 'celular', 'telefone'],
    },
    {
        rotulo: 'Endereço',
        campos: ['cep', 'rua', 'numero', 'complemento', 'bairro', 'cidade', 'estado', 'uf'],
    },
    {
        rotulo: 'Empresa',
        campos: ['empresa', 'fantasia', 'cnpj', 'cnpjAlfanumerico', 'site', 'cargo'],
    },
    {
        rotulo: 'Documentos',
        campos: ['rg', 'cnh', 'pis', 'titulo', 'cns', 'renavam', 'placa', 'placaAntiga'],
    },
    {
        rotulo: 'Cartão',
        campos: ['cartaoNumero', 'cartaoNome', 'cartaoValidade', 'cartaoCvv', 'bandeira'],
        nota: 'Números públicos de teste. Só funcionam em ambientes de teste.',
    },
];

// `pontuado`: a opção "Com pontuação" se aplica.
// `gera`: o campo tem botão de gerar outro. Os demais mudam junto com outro campo.
export const CAMPOS = {
    nome: { rotulo: 'Nome completo', gera: gerarIdentidade },
    primeiroNome: { rotulo: 'Primeiro nome' },
    sobrenome: { rotulo: 'Sobrenome' },
    cpf: { rotulo: 'CPF', pontuado: true, gera: (p) => ({ cpf: g.gerarCPF(p.uf) }) },
    nascimento: {
        rotulo: 'Nascimento',
        pontuado: true,
        gera: (p, config) => ({ nascimento: g.gerarNascimento(config.idadeMin, config.idadeMax) }),
    },
    nomeMae: {
        rotulo: 'Nome da mãe',
        gera: (p) => ({ nomeMae: `${g.gerarNome('Feminino')} ${p.sobrenome}` }),
    },
    email: {
        rotulo: 'E-mail',
        gera: (p, config) => ({ email: g.gerarEmail(p.nome, config.dominio) }),
    },
    senha: { rotulo: 'Senha', gera: (p, config) => ({ senha: config.senhaFixa || g.gerarSenha() }) },
    celular: { rotulo: 'Celular', pontuado: true, gera: (p) => ({ celular: g.gerarCelular(p.ddd) }) },
    telefone: {
        rotulo: 'Telefone fixo',
        pontuado: true,
        gera: (p) => ({ telefone: g.gerarTelefoneFixo(p.ddd) }),
    },

    cep: { rotulo: 'CEP', pontuado: true, gera: (p, config) => g.gerarEndereco(config.uf) },
    rua: { rotulo: 'Rua' },
    numero: { rotulo: 'Número' },
    complemento: { rotulo: 'Complemento' },
    bairro: { rotulo: 'Bairro' },
    cidade: { rotulo: 'Cidade' },
    estado: { rotulo: 'Estado' },
    uf: { rotulo: 'UF' },

    empresa: { rotulo: 'Razão social', gera: g.gerarEmpresa },
    fantasia: { rotulo: 'Nome fantasia' },
    cnpj: { rotulo: 'CNPJ', pontuado: true, gera: () => ({ cnpj: g.gerarCNPJ() }) },
    cnpjAlfanumerico: {
        rotulo: 'CNPJ alfanum.',
        pontuado: true,
        gera: () => ({ cnpjAlfanumerico: g.gerarCNPJ(true) }),
    },
    site: { rotulo: 'Site' },
    cargo: { rotulo: 'Cargo', gera: () => ({ cargo: g.gerarCargo() }) },

    rg: { rotulo: 'RG', pontuado: true, gera: () => ({ rg: g.gerarRG() }) },
    cnh: { rotulo: 'CNH', gera: () => ({ cnh: g.gerarCNH() }) },
    pis: { rotulo: 'PIS', pontuado: true, gera: () => ({ pis: g.gerarPIS() }) },
    titulo: {
        rotulo: 'Título de eleitor',
        pontuado: true,
        gera: (p) => ({ titulo: g.gerarTitulo(p.uf) }),
    },
    cns: { rotulo: 'Cartão SUS', pontuado: true, gera: () => ({ cns: g.gerarCNS() }) },
    renavam: { rotulo: 'Renavam', gera: () => ({ renavam: g.gerarRenavam() }) },
    placa: { rotulo: 'Placa Mercosul', gera: () => ({ placa: g.gerarPlaca() }) },
    placaAntiga: {
        rotulo: 'Placa antiga',
        pontuado: true,
        gera: () => ({ placaAntiga: g.gerarPlacaAntiga() }),
    },

    cartaoNumero: { rotulo: 'Número', pontuado: true, gera: () => g.gerarCartao() },
    cartaoNome: { rotulo: 'Nome impresso' },
    cartaoValidade: { rotulo: 'Validade' },
    cartaoCvv: { rotulo: 'CVV' },
    bandeira: { rotulo: 'Bandeira' },
};

export const CONFIG_PADRAO = {
    pontuacao: true,
    manterPreenchidos: false,
    aceitarTermos: true,
    dominio: 'example.com',
    senhaFixa: '',
    uf: '',
    idadeMin: 18,
    idadeMax: 80,
    regras: [], // [{ contem, campo, texto }]: campo é um id de CAMPOS ou '' para texto fixo
};

function gerarIdentidade(p, config) {
    const genero = g.gerarGenero();
    const primeiroNome = g.gerarNome(genero);
    const sobrenome = g.gerarSobrenome();
    const nome = `${primeiroNome} ${sobrenome}`;
    return {
        genero,
        primeiroNome,
        sobrenome,
        nome,
        email: g.gerarEmail(nome, config.dominio),
        cartaoNome: g.semAcentos(nome).toUpperCase(),
    };
}

export function gerarCampo(pessoa, id, config) {
    return { ...pessoa, ...CAMPOS[id].gera(pessoa, config) };
}

export function novaPessoa(config = CONFIG_PADRAO) {
    // O endereço e o nome vêm antes: os outros campos dependem deles.
    const ordem = new Set(['cep', 'nome', ...Object.keys(CAMPOS).filter((id) => CAMPOS[id].gera)]);
    let pessoa = { id: crypto.randomUUID() };
    for (const id of ordem) pessoa = gerarCampo(pessoa, id, config);
    return pessoa;
}

// Falso para dados salvos por uma versão que ainda não tinha todos os campos.
export const pessoaCompleta = (pessoa) =>
    Boolean(pessoa?.id) && Object.keys(CAMPOS).every((id) => typeof pessoa[id] === 'string');

export function textoDoCampo(pessoa, id, pontuacao) {
    return CAMPOS[id].pontuado && !pontuacao ? g.semPontuacao(pessoa[id]) : pessoa[id];
}
