import * as estado from '../nucleo/estado.js';
import { CAMPOS, CATEGORIAS, gerarCampo, textoDoCampo } from '../nucleo/pessoa.js';

const DURACAO_AVISO = 1500;
const DURACAO_RESULTADO = 2500;

const $ = (id) => document.getElementById(id);

const [config, [aba], atalhos] = await Promise.all([
    estado.lerConfig(),
    chrome.tabs.query({ active: true, currentWindow: true }),
    chrome.commands.getAll(),
]);
let pessoa = await estado.lerPessoa();
let categoria = CATEGORIAS[0];

/* ---------- Campos ---------- */

function criarCampo(id) {
    const { rotulo, gera } = CAMPOS[id];
    const el = $('modelo-campo').content.cloneNode(true).firstElementChild;
    el.id = id;
    el.querySelector('.rotulo').textContent = rotulo;
    el.querySelector('.valor').addEventListener('click', () => copiar(id));

    const botaoGerar = el.querySelector('.gerar');
    if (gera) {
        botaoGerar.title = 'Gerar outro e copiar';
        botaoGerar.setAttribute('aria-label', `Gerar outro ${rotulo} e copiar`);
        botaoGerar.addEventListener('click', () => gerarOutro(id));
    } else {
        botaoGerar.style.visibility = 'hidden';
    }
    return el;
}

function atualizarValores() {
    for (const id of categoria.campos) {
        const texto = textoDoCampo(pessoa, id, config.pontuacao);
        const el = $(id);
        el.querySelector('.texto').textContent = texto;
        const valor = el.querySelector('.valor');
        valor.title = `Copiar ${texto}`;
        valor.setAttribute('aria-label', `Copiar ${CAMPOS[id].rotulo}: ${texto}`);
        limparAviso(el);
    }
}

function limparAviso(el) {
    clearTimeout(el.temporizador);
    delete el.dataset.aviso;
    el.querySelector('.aviso').textContent = '';
}

async function copiar(id) {
    const texto = textoDoCampo(pessoa, id, config.pontuacao);
    let copiou = true;
    try {
        await navigator.clipboard.writeText(texto);
    } catch (erro) {
        console.error('Erro ao copiar:', erro);
        copiou = false;
    }

    const el = $(id);
    if (el) {
        limparAviso(el);
        el.dataset.aviso = copiou ? 'ok' : 'erro';
        el.querySelector('.aviso').textContent = copiou ? 'Copiado' : 'Não copiou';
        el.temporizador = setTimeout(() => limparAviso(el), DURACAO_AVISO);
    }
    const { rotulo } = CAMPOS[id];
    $('status').textContent = copiou ? `${rotulo} copiado` : `Não foi possível copiar ${rotulo}`;
    if (copiou) await estado.registrarUso(pessoa, aba?.url);
}

async function gerarOutro(id) {
    pessoa = gerarCampo(pessoa, id, config);
    atualizarValores();
    await Promise.all([estado.salvarPessoa(pessoa), copiar(id)]);
}

/* ---------- Abas ---------- */

function abrirCategoria(nova) {
    categoria = nova;
    for (const botao of $('abas').children) {
        const ativa = botao.textContent === nova.rotulo;
        botao.setAttribute('aria-selected', String(ativa));
        botao.tabIndex = ativa ? 0 : -1;
        if (ativa) $('painel').setAttribute('aria-labelledby', botao.id);
    }
    $('painel').replaceChildren(...nova.campos.map(criarCampo));
    if (nova.nota) {
        const nota = document.createElement('p');
        nota.className = 'nota';
        nota.textContent = nova.nota;
        $('painel').append(nota);
    }
    atualizarValores();
}

CATEGORIAS.forEach((item, i) => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.id = `aba-${i}`;
    botao.setAttribute('role', 'tab');
    botao.setAttribute('aria-controls', 'painel');
    botao.textContent = item.rotulo;
    botao.addEventListener('click', () => abrirCategoria(item));
    $('abas').append(botao);
});

$('abas').addEventListener('keydown', ({ key }) => {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (!passo) return;
    const total = CATEGORIAS.length;
    const proxima = (CATEGORIAS.indexOf(categoria) + passo + total) % total;
    abrirCategoria(CATEGORIAS[proxima]);
    $(`aba-${proxima}`).focus();
});

/* ---------- Histórico ---------- */

function tempoAtras(quando) {
    const minutos = Math.round((quando - Date.now()) / 60000);
    const relativo = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
    if (minutos > -1) return 'agora';
    if (minutos > -60) return relativo.format(minutos, 'minute');
    if (minutos > -60 * 24) return relativo.format(Math.round(minutos / 60), 'hour');
    return relativo.format(Math.round(minutos / 60 / 24), 'day');
}

async function mostrarHistorico(mostrar) {
    $('dados').hidden = mostrar;
    $('historico').hidden = !mostrar;
    $('abrir-historico').setAttribute('aria-pressed', String(mostrar));
    if (!mostrar) return;

    const usadas = await estado.lerHistorico();
    $('historico-vazio').hidden = usadas.length > 0;
    $('limpar-historico').hidden = usadas.length === 0;
    $('pessoas-usadas').replaceChildren(
        ...usadas.map(({ pessoa: usada, site, quando }) => {
            const botao = document.createElement('button');
            botao.type = 'button';
            botao.className = 'usada';
            botao.setAttribute('aria-current', String(usada.id === pessoa.id));
            const titulo = document.createElement('span');
            const tempo = document.createElement('small');
            tempo.textContent = tempoAtras(quando);
            titulo.append(usada.nome, tempo);
            const detalhe = document.createElement('small');
            detalhe.textContent = [site, usada.email].filter(Boolean).join(' · ');
            botao.append(titulo, detalhe);
            botao.addEventListener('click', async () => {
                pessoa = usada;
                await estado.salvarPessoa(pessoa);
                atualizarValores();
                mostrarHistorico(false);
                $('status').textContent = `Usando os dados de ${pessoa.nome}`;
            });
            const item = document.createElement('li');
            item.append(botao);
            return item;
        }),
    );
}

$('abrir-historico').addEventListener('click', () => mostrarHistorico($('historico').hidden));
$('limpar-historico').addEventListener('click', async () => {
    await estado.limparHistorico();
    mostrarHistorico(true);
});

/* ---------- Rodapé ---------- */

$('pontuacao').checked = config.pontuacao;
$('pontuacao').addEventListener('change', async () => {
    config.pontuacao = $('pontuacao').checked;
    atualizarValores();
    await estado.salvarConfig({ pontuacao: config.pontuacao });
});

$('nova-pessoa').addEventListener('click', async () => {
    pessoa = await estado.trocarPessoa();
    atualizarValores();
    mostrarHistorico(false);
    $('status').textContent = 'Novos dados gerados';
});

$('atalho').textContent = atalhos.find(({ name }) => name === 'preencher')?.shortcut ?? '';

let temporizadorResultado;
$('preencher').addEventListener('click', async () => {
    clearTimeout(temporizadorResultado);
    const texto = $('texto-preencher');
    $('preencher').disabled = true;
    $('atalho').hidden = true;
    texto.textContent = 'Preenchendo…';

    const { total, erro } = await chrome.runtime.sendMessage({ acao: 'preencher', tabId: aba.id });
    if (erro) texto.textContent = 'Página não permitida';
    else if (total === 0) texto.textContent = 'Nenhum campo encontrado';
    else texto.textContent = total === 1 ? '1 campo preenchido' : `${total} campos preenchidos`;
    $('status').textContent = texto.textContent;
    $('preencher').disabled = false;

    temporizadorResultado = setTimeout(() => {
        texto.textContent = 'Preencher página';
        $('atalho').hidden = false;
    }, DURACAO_RESULTADO);
});

$('abrir-opcoes').addEventListener('click', () => chrome.runtime.openOptionsPage());

abrirCategoria(categoria);
