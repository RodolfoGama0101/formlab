import * as g from './geradores.js';

const CHAVE = 'formlab';
const DURACAO_AVISO = 1500;

// `variantes` são as opções do campo (a primeira é a padrão); `pontuado` indica que
// a opção "Copiar com pontuação" se aplica; `usaNomes` depende do nomes.json.
const CAMPOS = [
    {
        id: 'nome',
        rotulo: 'Nome',
        variantes: { completo: 'Completo', primeiro: 'Primeiro' },
        usaNomes: true,
        gerar: (variante) => g.gerarNome(nomes, variante === 'completo'),
    },
    { id: 'cpf', rotulo: 'CPF', pontuado: true, gerar: g.gerarCPF },
    { id: 'nascimento', rotulo: 'Nascimento', pontuado: true, gerar: () => g.gerarNascimento() },
    {
        id: 'email',
        rotulo: 'E-mail',
        usaNomes: true,
        gerar: () => g.gerarEmail(estado.valores.nome),
    },
    {
        id: 'telefone',
        rotulo: 'Telefone',
        variantes: { celular: 'Celular', fixo: 'Fixo' },
        pontuado: true,
        gerar: (variante) => (variante === 'fixo' ? g.gerarTelefoneFixo() : g.gerarCelular()),
    },
    {
        id: 'cnpj',
        rotulo: 'CNPJ',
        variantes: { numerico: 'Numérico', alfanumerico: 'Alfanumérico' },
        pontuado: true,
        gerar: (variante) => g.gerarCNPJ(variante === 'alfanumerico'),
    },
];

const status = document.getElementById('status');
const estado = lerEstado();
const nomes = await carregarNomes();

// O popup fecha ao clicar na página. Guardar os valores permite colar um campo,
// reabrir e continuar com a mesma pessoa.
function lerEstado() {
    let salvo;
    try {
        salvo = JSON.parse(localStorage.getItem(CHAVE));
    } catch {
        // Estado corrompido: recomeça do zero.
    }
    return {
        pontuacao: salvo?.pontuacao ?? true,
        variantes: { ...salvo?.variantes },
        valores: { ...salvo?.valores },
    };
}

const salvarEstado = () => localStorage.setItem(CHAVE, JSON.stringify(estado));

async function carregarNomes() {
    try {
        const resposta = await fetch('nomes.json');
        return await resposta.json();
    } catch (erro) {
        console.error('Erro ao carregar nomes.json:', erro);
        return null;
    }
}

const disponivel = (campo) => !campo.usaNomes || nomes !== null;

function varianteAtual(campo) {
    if (!campo.variantes) return undefined;
    const escolhida = estado.variantes[campo.id];
    return escolhida in campo.variantes ? escolhida : Object.keys(campo.variantes)[0];
}

function textoDe(campo) {
    const valor = estado.valores[campo.id];
    return campo.pontuado && !estado.pontuacao ? g.semPontuacao(valor) : valor;
}

function gerar(campo) {
    estado.valores[campo.id] = campo.gerar(varianteAtual(campo));
}

function exibir(campo) {
    limparAviso(campo);
    const ok = disponivel(campo);
    const texto = ok ? textoDe(campo) : 'Indisponível';
    campo.el.querySelector('.texto').textContent = texto;

    const valor = campo.el.querySelector('.valor');
    valor.title = ok ? `Copiar ${texto}` : '';
    valor.setAttribute('aria-label', ok ? `Copiar ${campo.rotulo}: ${texto}` : `${campo.rotulo} indisponível`);
    campo.el.querySelectorAll('button').forEach((botao) => {
        botao.disabled = !ok;
    });
    campo.el.querySelectorAll('.variantes button').forEach((botao) => {
        botao.setAttribute('aria-pressed', String(botao.value === varianteAtual(campo)));
    });
}

function limparAviso(campo) {
    clearTimeout(campo.temporizador);
    delete campo.el.dataset.aviso;
    campo.el.querySelector('.aviso').textContent = '';
    status.textContent = '';
}

async function copiar(campo) {
    let copiou = true;
    try {
        await navigator.clipboard.writeText(textoDe(campo));
    } catch (erro) {
        console.error('Erro ao copiar:', erro);
        copiou = false;
    }

    limparAviso(campo);
    campo.el.dataset.aviso = copiou ? 'ok' : 'erro';
    campo.el.querySelector('.aviso').textContent = copiou ? 'Copiado' : 'Não copiou';
    status.textContent = copiou ? `${campo.rotulo} copiado` : `Não foi possível copiar ${campo.rotulo}`;
    campo.temporizador = setTimeout(() => limparAviso(campo), DURACAO_AVISO);
}

function gerarECopiar(campo) {
    gerar(campo);
    salvarEstado();
    exibir(campo);
    copiar(campo);
}

function montar(campo) {
    campo.el = document
        .getElementById('modelo-campo')
        .content.cloneNode(true).firstElementChild;
    campo.el.id = campo.id;
    campo.el.querySelector('h2').textContent = campo.rotulo;

    const grupo = campo.el.querySelector('.variantes');
    if (campo.variantes) {
        grupo.setAttribute('aria-label', `Tipo de ${campo.rotulo}`);
        for (const [valor, rotulo] of Object.entries(campo.variantes)) {
            const botao = document.createElement('button');
            botao.type = 'button';
            botao.value = valor;
            botao.textContent = rotulo;
            botao.addEventListener('click', () => {
                estado.variantes[campo.id] = valor;
                gerarECopiar(campo);
            });
            grupo.append(botao);
        }
    } else {
        grupo.remove();
    }

    const botaoGerar = campo.el.querySelector('.gerar');
    botaoGerar.title = 'Gerar outro e copiar';
    botaoGerar.setAttribute('aria-label', `Gerar outro ${campo.rotulo} e copiar`);
    botaoGerar.addEventListener('click', () => gerarECopiar(campo));
    campo.el.querySelector('.valor').addEventListener('click', () => copiar(campo));

    document.getElementById('campos').append(campo.el);
}

function gerarTudo() {
    CAMPOS.filter(disponivel).forEach(gerar); // o nome vem antes do e-mail, que depende dele
    salvarEstado();
    CAMPOS.forEach(exibir);
}

CAMPOS.forEach(montar);
CAMPOS.filter(disponivel).forEach((campo) => {
    if (typeof estado.valores[campo.id] !== 'string') gerar(campo);
});
salvarEstado();
CAMPOS.forEach(exibir);

document.getElementById('gerar-tudo').addEventListener('click', () => {
    gerarTudo();
    status.textContent = 'Novos dados gerados';
});

const pontuacao = document.getElementById('pontuacao');
pontuacao.checked = estado.pontuacao;
pontuacao.addEventListener('change', () => {
    estado.pontuacao = pontuacao.checked;
    salvarEstado();
    CAMPOS.forEach(exibir);
});
