import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as g from '../geradores.js';

const dados = JSON.parse(readFileSync(new URL('../nomes.json', import.meta.url)));
const repetir = (fn, vezes = 20000) => Array.from({ length: vezes }, () => fn());
const todos = (valores, regex) => valores.forEach((v) => assert.match(v, regex));

test('dígitos verificadores batem com exemplos conhecidos', () => {
    assert.equal(g.completarCPF('529982247'), '52998224725');
    assert.equal(g.completarCNPJ('112223330001'), '11222333000181');
    // Exemplo oficial da Receita Federal para o CNPJ alfanumérico
    assert.equal(g.completarCNPJ('12ABC34501DE'), '12ABC34501DE35');
});

test('CPF: formato e dígitos', () => {
    const cpfs = repetir(g.gerarCPF);
    todos(cpfs, /^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    cpfs.map(g.semPontuacao).forEach((c) => assert.equal(g.completarCPF(c.slice(0, 9)), c));
});

test('CNPJ: numérico e alfanumérico', () => {
    todos(repetir(() => g.gerarCNPJ()), /^\d{2}\.\d{3}\.\d{3}\/0001-\d{2}$/);
    const alfa = repetir(() => g.gerarCNPJ(true));
    todos(alfa, /^[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/0001-\d{2}$/);
    todos(alfa, /[A-Z]/);
});

test('telefones: DDD existente e faixa correta', () => {
    assert.equal(new Set(g.DDDS).size, 67);
    const celulares = repetir(g.gerarCelular);
    const fixos = repetir(g.gerarTelefoneFixo);
    todos(celulares, /^\(\d{2}\) 9[6-9]\d{3}-\d{4}$/);
    todos(fixos, /^\(\d{2}\) [2-5]\d{3}-\d{4}$/);
    [...celulares, ...fixos].forEach((t) => assert.ok(g.DDDS.includes(Number(t.slice(1, 3))), t));
    assert.ok(celulares.some((t) => t.includes(') 99')));
});

test('nascimento: data real, entre 18 e 80 anos', () => {
    for (const hoje of [new Date(2026, 11, 29), new Date(2028, 1, 29)]) {
        const limite = (anos) => new Date(hoje.getFullYear() - anos, hoje.getMonth(), hoje.getDate());
        for (const valor of repetir(() => g.gerarNascimento(hoje))) {
            const [d, m, a] = valor.split('/').map(Number);
            const data = new Date(a, m - 1, d);
            assert.ok(data.getDate() === d && data.getMonth() === m - 1, valor);
            assert.ok(data <= limite(18) && data >= limite(80), valor);
        }
    }
});

test('e-mail: sem acento, espaço ou apóstrofo', () => {
    assert.match(g.gerarEmail("João D'Ávila"), /^joao\.davila\d{1,2}@example\.com$/);
    todos(repetir(() => g.gerarEmail(g.gerarNome(dados))), /^[a-z]+(\.[a-z]+)*\d{1,2}@example\.com$/);
});

test('nomes.json: listas sem repetição', () => {
    for (const { comuns, outros } of Object.values(dados)) {
        const lista = [...comuns, ...outros].map((n) => n.toLowerCase());
        assert.equal(new Set(lista).size, lista.length);
        assert.ok(comuns.length && outros.length);
    }
});

test('semPontuacao', () => {
    assert.equal(g.semPontuacao('(11) 98765-4321'), '11987654321');
    assert.equal(g.semPontuacao('12.ABC.345/01DE-35'), '12ABC34501DE35');
});
