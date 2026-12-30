// Leva os dados da pessoa para a página. Usado pelo serviço de fundo (fundo.js).

import { lerConfig, lerPessoa, registrarUso } from './estado.js';
import { calcularIdade } from './geradores.js';
import { CAMPOS, textoDoCampo } from './pessoa.js';

const SCRIPTS = ['pagina/detectar.js', 'pagina/preencher.js'];

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto',
    'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];

function dataEmDias(dias, hoje) {
    const data = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias);
    return [data.getDate(), data.getMonth() + 1, data.getFullYear()]
        .map((n) => String(n).padStart(2, '0'))
        .join('/');
}

// Completa a pessoa com o que os formulários pedem, mas não aparece no popup.
export function dadosParaPagina(pessoa, hoje = new Date()) {
    const [dia, mes, ano] = pessoa.nascimento.split('/');
    const [cartaoMes, cartaoAno] = pessoa.cartaoValidade.split('/');
    return {
        ...pessoa,
        telefoneFixo: pessoa.telefone,
        usuario: pessoa.email.split('@')[0],
        nascimentoDia: dia,
        nascimentoMes: mes,
        nascimentoAno: ano,
        idade: String(calcularIdade(pessoa.nascimento, hoje)),
        cartaoMes,
        cartaoAno,
        enderecoCompleto: `${pessoa.rua}, ${pessoa.numero}, ${pessoa.complemento}, ${pessoa.bairro}, ${pessoa.cidade} - ${pessoa.uf}, ${pessoa.cep}`,
        pais: 'Brasil',
        nacionalidade: 'Brasileira',
        estadoCivil: 'Solteiro',
        orgaoEmissor: 'SSP',
        cnhCategoria: 'B',
        isento: 'ISENTO',
        quantidade: '1',
        valor: '1500,00',
        data: dataEmDias(0, hoje),
        dataFutura: dataEmDias(30, hoje),
        dataPassada: dataEmDias(-1000, hoje),
        texto: 'Este é um texto de teste gerado pelo FormLab para validar o formulário.',
    };
}

// Formas que o mesmo dado pode ter nas opções de um select ou grupo de botões.
export function alternativasPara(dados) {
    const feminino = dados.genero === 'Feminino';
    const mes = (numero) => {
        const i = Number(numero) - 1;
        return [numero, String(i + 1), MESES[i], MESES[i].slice(0, 3), MONTHS[i], MONTHS[i].slice(0, 3)];
    };
    return {
        uf: [dados.uf, dados.estado],
        genero: feminino
            ? ['Feminino', 'Mulher', 'Female', 'Woman', 'F']
            : ['Masculino', 'Homem', 'Male', 'Man', 'M'],
        pais: ['Brasil', 'Brazil', 'BR', 'BRA'],
        nacionalidade: ['Brasileira', 'Brasileiro', 'Brasil', 'Brazil', 'BR'],
        estadoCivil: ['Solteiro', 'Solteira', 'Single', 'S'],
        nascimentoDia: [dados.nascimentoDia, String(Number(dados.nascimentoDia))],
        nascimentoMes: mes(dados.nascimentoMes),
        cartaoMes: mes(dados.cartaoMes),
        cartaoAno: [dados.cartaoAno, `20${dados.cartaoAno}`],
        bandeira: [dados.bandeira, dados.bandeira === 'American Express' ? 'Amex' : dados.bandeira],
    };
}

async function executar(alvo, func, argumento) {
    await chrome.scripting.executeScript({ target: alvo, files: SCRIPTS });
    const resultados = await chrome.scripting.executeScript({ target: alvo, func, args: [argumento] });
    return resultados.map(({ result }) => result);
}

// Devolve quantos campos preencheu. Rejeita se o Chrome não permitir mexer na página.
export async function preencherAba(aba, { frameId, soFormulario = false } = {}) {
    const [pessoa, config] = await Promise.all([lerPessoa(), lerConfig()]);
    const dados = dadosParaPagina(pessoa);
    const contexto = {
        dados,
        alternativas: alternativasPara(dados),
        pontuados: [...Object.keys(CAMPOS).filter((id) => CAMPOS[id].pontuado), 'telefoneFixo'],
        regras: config.regras
            .filter(({ contem }) => contem.trim())
            .map(({ contem, campo, texto }) => ({ contem, valor: campo ? pessoa[campo] : texto })),
        manterPreenchidos: config.manterPreenchidos,
        aceitarTermos: config.aceitarTermos,
        soFormulario,
    };
    const alvo = frameId === undefined
        ? { tabId: aba.id, allFrames: true }
        : { tabId: aba.id, frameIds: [frameId] };
    const totais = await executar(alvo, (c) => globalThis.formlab.preencher(c), contexto);
    const total = totais.reduce((soma, n) => soma + (n ?? 0), 0);
    if (total > 0) await registrarUso(pessoa, aba.url);
    return total;
}

async function inserir(aba, frameId, item) {
    const alvo = { tabId: aba.id, frameIds: [frameId] };
    const [inseriu] = await executar(alvo, (i) => globalThis.formlab.inserir(i), item);
    return inseriu;
}

export async function inserirDado(aba, frameId, id) {
    const [pessoa, config] = await Promise.all([lerPessoa(), lerConfig()]);
    const item = {
        valor: textoDoCampo(pessoa, id, config.pontuacao),
        pontuado: config.pontuacao && Boolean(CAMPOS[id].pontuado),
    };
    const inseriu = await inserir(aba, frameId, item);
    if (inseriu) await registrarUso(pessoa, aba.url);
    return inseriu;
}

export const inserirTexto = (aba, frameId, valor) =>
    inserir(aba, frameId, { valor, pontuado: false });
