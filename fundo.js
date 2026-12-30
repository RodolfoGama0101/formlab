// Serviço de fundo: atalhos, menu de contexto e pedidos do popup.

import { CASOS } from './nucleo/casos.js';
import { trocarPessoa } from './nucleo/estado.js';
import { CAMPOS, CATEGORIAS } from './nucleo/pessoa.js';
import { inserirDado, inserirTexto, preencherAba } from './nucleo/preenchimento.js';

// Fora do popup, o resultado aparece por instantes no ícone da extensão.
async function avisarNoIcone(tabId, texto, cor = '#2f4fd0') {
    try {
        await chrome.action.setBadgeBackgroundColor({ tabId, color: cor });
        await chrome.action.setBadgeTextColor({ tabId, color: '#ffffff' });
        await chrome.action.setBadgeText({ tabId, text: texto });
        setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}), 2500);
    } catch {
        // A aba fechou nesse meio-tempo: não há onde avisar.
    }
}

async function executarComAviso(aba, acao) {
    try {
        const resultado = await acao();
        if (typeof resultado === 'number') await avisarNoIcone(aba.id, String(resultado));
        else if (!resultado) await avisarNoIcone(aba.id, '!', '#b91c1c');
    } catch (erro) {
        console.warn('O Chrome não permite preencher esta página:', erro.message);
        await avisarNoIcone(aba.id, '!', '#b91c1c');
    }
}

chrome.commands.onCommand.addListener((comando, aba) =>
    executarComAviso(aba, async () => {
        if (comando === 'nova-pessoa') await trocarPessoa();
        return preencherAba(aba);
    }),
);

chrome.runtime.onMessage.addListener(({ acao, tabId }, _remetente, responder) => {
    if (acao !== 'preencher') return false;
    // Roda aqui, e não no popup, para terminar mesmo se o popup fechar.
    chrome.tabs
        .get(tabId)
        .then(preencherAba)
        .then((total) => responder({ total }))
        .catch(() => responder({ erro: true }));
    return true; // resposta assíncrona
});

/* ---------- Menu de contexto ---------- */

chrome.runtime.onInstalled.addListener(async () => {
    await chrome.contextMenus.removeAll();
    const criar = (id, title, parentId, type) =>
        chrome.contextMenus.create({ id, title, parentId, type, contexts: ['editable'] });

    criar('formulario', 'Preencher este formulário');
    criar('nova', 'Preencher com nova pessoa');
    criar('separador', undefined, undefined, 'separator');
    for (const { rotulo, campos } of CATEGORIAS) {
        criar(`categoria:${rotulo}`, rotulo);
        for (const campo of campos) {
            criar(`dado:${campo}`, CAMPOS[campo].rotulo, `categoria:${rotulo}`);
        }
    }
    criar('casos', 'Casos de teste');
    for (const { id, rotulo } of CASOS) criar(`caso:${id}`, rotulo, 'casos');
});

chrome.contextMenus.onClicked.addListener(({ menuItemId, frameId }, aba) =>
    executarComAviso(aba, async () => {
        const [tipo, id] = menuItemId.split(':');
        if (tipo === 'dado') return inserirDado(aba, frameId, id);
        if (tipo === 'caso') {
            return inserirTexto(aba, frameId, CASOS.find((caso) => caso.id === id).valor);
        }
        if (tipo === 'nova') await trocarPessoa();
        return preencherAba(aba, { frameId, soFormulario: true });
    }),
);
