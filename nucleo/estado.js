// Tudo que a extensão guarda, sempre no próprio navegador (chrome.storage.local).

import { CONFIG_PADRAO, novaPessoa, pessoaCompleta } from './pessoa.js';

const LIMITE_HISTORICO = 30;

export async function lerConfig() {
    const { config } = await chrome.storage.local.get('config');
    return { ...CONFIG_PADRAO, ...config };
}

export async function salvarConfig(mudancas) {
    await chrome.storage.local.set({ config: { ...(await lerConfig()), ...mudancas } });
}

export const salvarPessoa = (pessoa) => chrome.storage.local.set({ pessoa });

// A pessoa atual fica guardada para o popup poder fechar e reabrir sem perder os dados.
export async function lerPessoa() {
    const { pessoa } = await chrome.storage.local.get('pessoa');
    return pessoaCompleta(pessoa) ? pessoa : trocarPessoa();
}

export async function trocarPessoa() {
    const pessoa = novaPessoa(await lerConfig());
    await salvarPessoa(pessoa);
    return pessoa;
}

export async function lerHistorico() {
    const { historico } = await chrome.storage.local.get('historico');
    return historico ?? [];
}

const siteDe = (url) => (/^https?:/.test(url) ? new URL(url).host : '');

// Só entra no histórico quem foi copiado ou usado em um site, uma vez por pessoa.
export async function registrarUso(pessoa, url) {
    const historico = await lerHistorico();
    const anterior = historico.find((item) => item.pessoa.id === pessoa.id);
    const item = { pessoa, site: siteDe(url) || anterior?.site || '', quando: Date.now() };
    const outros = historico.filter((outro) => outro !== anterior);
    await chrome.storage.local.set({ historico: [item, ...outros].slice(0, LIMITE_HISTORICO) });
}

export const limparHistorico = () => chrome.storage.local.remove('historico');
