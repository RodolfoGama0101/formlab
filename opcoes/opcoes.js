import { ESTADOS } from '../dados/enderecos.js';
import { lerConfig, salvarConfig } from '../nucleo/estado.js';
import { CAMPOS, CATEGORIAS, CONFIG_PADRAO } from '../nucleo/pessoa.js';

const $ = (id) => document.getElementById(id);
const config = await lerConfig();

let temporizador;
function avisar(texto, erro = false) {
    clearTimeout(temporizador);
    $('status').textContent = texto;
    $('status').classList.toggle('erro', erro);
    if (!erro) temporizador = setTimeout(() => avisar(''), 1500);
}

async function salvar(mudancas) {
    await salvarConfig(mudancas);
    avisar('Salvo');
}

/* ---------- Dados gerados ---------- */

for (const [sigla, { nome }] of Object.entries(ESTADOS)) $('uf').add(new Option(nome, sigla));
$('uf').value = config.uf;
$('uf').addEventListener('change', () => salvar({ uf: $('uf').value }));

$('senhaFixa').value = config.senhaFixa;
$('senhaFixa').addEventListener('change', () => salvar({ senhaFixa: $('senhaFixa').value }));

$('dominio').value = config.dominio === CONFIG_PADRAO.dominio ? '' : config.dominio;
$('dominio').addEventListener('change', () => {
    // Aceita "@empresa.com" e "nome@empresa.com"
    const dominio = $('dominio').value.trim().toLowerCase().split('@').pop();
    const valido = dominio === '' || /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(dominio);
    $('dominio').setAttribute('aria-invalid', String(!valido));
    if (!valido) return avisar('Domínio inválido', true);
    $('dominio').value = dominio;
    return salvar({ dominio: dominio || CONFIG_PADRAO.dominio });
});

const idades = [$('idadeMin'), $('idadeMax')];
idades.forEach((el) => {
    el.value = config[el.id];
    el.addEventListener('change', () => {
        const [min, max] = idades.map((campo) => campo.valueAsNumber);
        const valido = idades.every((campo) => campo.value !== '' && campo.validity.valid) && min <= max;
        idades.forEach((campo) => campo.setAttribute('aria-invalid', String(!valido)));
        if (!valido) return avisar('Idades inválidas', true);
        return salvar({ idadeMin: min, idadeMax: max });
    });
});

/* ---------- Preenchimento ---------- */

for (const id of ['manterPreenchidos', 'aceitarTermos']) {
    $(id).checked = config[id];
    $(id).addEventListener('change', () => salvar({ [id]: $(id).checked }));
}

/* ---------- Campos personalizados ---------- */

const salvarRegras = () =>
    salvar({
        regras: [...document.querySelectorAll('.regra')].map((el) => ({
            contem: el.querySelector('.contem').value.trim(),
            campo: el.querySelector('.campo').value,
            texto: el.querySelector('.texto').value,
        })),
    });

function criarRegra({ contem = '', campo = '', texto = '' } = {}) {
    const el = $('modelo-regra').content.cloneNode(true).firstElementChild;
    const seletor = el.querySelector('.campo');
    for (const { rotulo, campos } of CATEGORIAS) {
        const grupo = document.createElement('optgroup');
        grupo.label = rotulo;
        grupo.append(...campos.map((id) => new Option(CAMPOS[id].rotulo, id)));
        seletor.append(grupo);
    }
    const campoTexto = el.querySelector('.texto');
    const atualizarTexto = () => {
        campoTexto.hidden = seletor.value !== '';
    };
    el.querySelector('.contem').value = contem;
    seletor.value = campo;
    campoTexto.value = texto;
    atualizarTexto();
    el.addEventListener('change', () => {
        atualizarTexto();
        salvarRegras();
    });
    el.querySelector('.remover').addEventListener('click', () => {
        el.remove();
        salvarRegras();
        $('nova-regra').focus();
    });
    $('regras').append(el);
    return el;
}

config.regras.forEach(criarRegra);
$('nova-regra').addEventListener('click', () => criarRegra().querySelector('.contem').focus());

/* ---------- Atalhos ---------- */

for (const { name, description, shortcut } of await chrome.commands.getAll()) {
    if (name.startsWith('_')) continue;
    const linha = document.createElement('div');
    linha.className = 'linha';
    const nome = document.createElement('dt');
    nome.textContent = description;
    const tecla = document.createElement('dd');
    tecla.textContent = shortcut || 'Sem atalho';
    linha.append(nome, tecla);
    $('atalhos').append(linha);
}
$('alterar-atalhos').addEventListener('click', () =>
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }),
);
