// Preenche os campos da página. Injetado sob demanda, depois de detectar.js.
// Roda no mundo isolado da extensão: `el.value = x` usa sempre o setter nativo, então
// React, Vue, Angular e máscaras percebem a mudança pelos eventos disparados.

(() => {
    const { detectar, normalizar } = globalThis.formlab;

    const TIPOS_IGNORADOS = ['hidden', 'submit', 'button', 'reset', 'image', 'file', 'range', 'color'];
    const TERMOS = /termo|aceit|concord|\bli\b|privacidade|lgpd|terms|agree|accept|consent/;
    const MARKETING = /novidade|newsletter|promoc|marketing|ofertas/;

    const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
    const sortear = (lista) => lista[Math.floor(Math.random() * lista.length)];
    const soAlfanumericos = (texto) => texto.replace(/[^0-9A-Za-z]/g, '');

    /* ---------- Encontrar campos ---------- */

    // Inclui os que estão dentro de web components (shadow DOM aberto)
    function encontrarCampos(raiz) {
        const campos = [];
        for (const el of raiz.querySelectorAll('*')) {
            if (el.matches('input, select, textarea')) campos.push(el);
            if (el.shadowRoot) campos.push(...encontrarCampos(el.shadowRoot));
        }
        return campos;
    }

    function campoAtivo() {
        let el = document.activeElement;
        while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
        return el;
    }

    const ehMarcavel = (el) => el.type === 'checkbox' || el.type === 'radio';

    function estaVisivel(el) {
        if (!el.checkVisibility({ checkVisibilityCSS: true })) return false;
        const { width, height, right, bottom } = el.getBoundingClientRect();
        // Selects "bonitos" encolhem o original para 1px, mas ainda dependem dele
        if (el.tagName === 'SELECT') return true;
        // Campo minúsculo ou fora da tela costuma ser armadilha para robôs
        return width > 2 && height > 2 && right + scrollX > 0 && bottom + scrollY > 0;
    }

    function ehPreenchivel(el) {
        if (el.disabled || el.readOnly || TIPOS_IGNORADOS.includes(el.type)) return false;
        // Caixas personalizadas escondem o input e mostram só o rótulo
        if (ehMarcavel(el)) return estaVisivel(el) || [...(el.labels ?? [])].some(estaVisivel);
        return estaVisivel(el);
    }

    /* ---------- Descobrir o que cada campo pede ---------- */

    function textoDe(el) {
        if (!el) return '';
        const copia = el.cloneNode(true);
        copia.querySelectorAll('select, textarea, script, style').forEach((filho) => filho.remove());
        return copia.textContent.trim();
    }

    function rotuloDe(el) {
        const referencias = (el.getAttribute('aria-labelledby') ?? '')
            .split(/\s+/)
            .filter(Boolean)
            .map((id) => el.getRootNode().getElementById(id));
        const textos = [...(el.labels ?? []), ...referencias].map(textoDe);
        textos.push(el.getAttribute('aria-label') ?? '');
        return textos.join(' ').trim();
    }

    // Formulários sem <label>: usa o texto logo antes do campo ou da célula da tabela
    function textoVizinho(el) {
        const candidatos = [
            el.previousElementSibling,
            el.closest('td')?.previousElementSibling,
            el.parentElement?.previousElementSibling,
        ];
        for (const candidato of candidatos) {
            if (!candidato || candidato.matches('input, select, textarea')) continue;
            if (candidato.querySelector('input, select, textarea')) continue;
            const texto = textoDe(candidato);
            if (texto && texto.length <= 60) return texto;
        }
        return '';
    }

    function descrever(el) {
        const rotulo = rotuloDe(el);
        const textos = [
            el.name,
            el.id,
            el.getAttribute('formcontrolname'),
            rotulo,
            el.placeholder,
            el.title,
        ];
        // Em botões de opção, o rótulo é a resposta; a pergunta está em volta
        if (el.type === 'radio') {
            const grupo = el.closest('fieldset, [role="radiogroup"]');
            textos.push(grupo?.getAttribute('aria-label'), textoDe(grupo?.querySelector('legend')));
        } else if (!rotulo && !el.placeholder) {
            textos.push(textoVizinho(el));
        }
        return {
            tipo: el.type,
            autocomplete: el.autocomplete ?? '',
            maxLength: el.maxLength ?? -1,
            textos: textos.filter(Boolean),
        };
    }

    const textoCompleto = (el) => normalizar(descrever(el).textos.join(' | '));

    // Alguns rótulos só fazem sentido olhando o formulário inteiro
    function ajustarAoFormulario(id, el, ids) {
        if (id === 'nome' && ids.has('sobrenome')) return 'primeiroNome';
        if (id === 'telefone') {
            // Fixo tem 10 dígitos, ou 14 caracteres com pontuação
            const soCabeFixo = [10, 14].includes(el.maxLength) || /\) ?\d{4}-?\d{4}$/.test(el.placeholder);
            return ids.has('celular') || soCabeFixo ? 'telefoneFixo' : 'celular';
        }
        if (id === 'uf' && el.tagName !== 'SELECT') {
            return el.maxLength === 2 || /\buf\b/.test(textoCompleto(el)) ? 'uf' : 'estado';
        }
        return id;
    }

    /* ---------- Escrever ---------- */

    function disparar(el, Evento, tipo, opcoes = {}) {
        el.dispatchEvent(new Evento(tipo, { bubbles: true, composed: true, ...opcoes }));
    }

    function escrever(el, valor) {
        el.focus({ preventScroll: true });
        if (el.value !== '') {
            // Algumas máscaras misturam o valor novo com o antigo se o campo não for limpo antes
            el.value = '';
            disparar(el, InputEvent, 'input', { inputType: 'deleteContentBackward' });
        }
        el.value = valor;
        disparar(el, InputEvent, 'input', { inputType: 'insertText', data: valor });
        disparar(el, Event, 'change');
    }

    function concluir(el) {
        const tinhaFoco = document.hasFocus();
        el.blur();
        if (!tinhaFoco) {
            // Sem foco na janela (popup aberto) o navegador não avisa a página
            disparar(el, FocusEvent, 'blur', { bubbles: false });
            disparar(el, FocusEvent, 'focusout');
        }
        el.animate?.(
            [{ boxShadow: '0 0 0 3px rgb(47 79 208 / 45%)' }, { boxShadow: '0 0 0 3px rgb(47 79 208 / 0%)' }],
            { duration: 1200, easing: 'ease-in' },
        );
    }

    function atendePadrao(el, valor) {
        if (!el.pattern) return true;
        try {
            return new RegExp(`^(?:${el.pattern})$`, 'v').test(valor);
        } catch {
            return true;
        }
    }

    // Com ou sem pontuação? Decide pelas dicas do campo; a outra forma fica de reserva.
    function formatosPara(el, valor) {
        const cru = soAlfanumericos(valor);
        const cabe = el.maxLength < 0 || valor.length <= el.maxLength;
        const exemploCru = /^\d+$/.test(el.placeholder) && el.placeholder.length >= cru.length;
        const soCru = !cabe || exemploCru || (!atendePadrao(el, valor) && atendePadrao(el, cru));
        const formatos = soCru ? [cru, valor] : [valor, cru];
        if (/^\+55/.test(el.placeholder)) formatos.unshift(`+55 ${valor}`);
        return formatos;
    }

    function escreverPontuado(el, valor) {
        const esperado = soAlfanumericos(valor);
        for (const formato of formatosPara(el, valor)) {
            escrever(el, formato);
            // Uma máscara pode cortar ou recusar o valor: nesse caso tenta a outra forma
            if (soAlfanumericos(el.value).includes(esperado)) return;
        }
    }

    const limitar = (valor, min, max) => {
        if (min && valor < min) return min;
        if (max && valor > max) return max;
        return valor;
    };

    function dataPara(el, id, dados) {
        const [dia, mes, ano] = (/^data|^nascimento$/.test(id) ? dados[id] : dados.data).split('/');
        const iso = `${ano}-${mes}-${dia}`;
        switch (el.type) {
            case 'date': return limitar(iso, el.min, el.max);
            case 'month': return limitar(iso.slice(0, 7), el.min, el.max);
            case 'datetime-local': return limitar(`${iso}T10:30`, el.min, el.max);
            case 'week': return `${ano}-W10`;
            case 'time': return limitar('10:30', el.min, el.max);
        }
        if (/(a{4}|y{4})-mm-dd/i.test(el.placeholder)) return iso;
        if (/mm\/dd\/y{4}/i.test(el.placeholder)) return `${mes}/${dia}/${ano}`;
        return `${dia}/${mes}/${ano}`;
    }

    function numeroPara(el, texto) {
        const min = el.min === '' ? 1 : Number(el.min);
        const max = el.max === '' ? Math.max(min, 1e15) : Number(el.max);
        const numero = Number.parseFloat((texto ?? '').replace(/[^\d,]/g, '').replace(',', '.'));
        return String(Math.min(max, Math.max(min, Number.isNaN(numero) ? min : numero)));
    }

    function textoLivre(el, dados) {
        let texto = el.tagName === 'TEXTAREA' ? dados.texto : 'Teste';
        while (texto.length < el.minLength) texto += ` ${texto}`;
        return el.maxLength > 0 ? texto.slice(0, el.maxLength) : texto;
    }

    function preencherTexto(el, id, contexto) {
        const { dados, pontuados } = contexto;
        const valor = dados[id];
        if (['date', 'month', 'datetime-local', 'week', 'time'].includes(el.type)) {
            escrever(el, dataPara(el, id, dados));
        } else if (el.type === 'number') {
            escrever(el, numeroPara(el, valor));
        } else if (/^data|^nascimento$/.test(id)) {
            escreverPontuado(el, dataPara(el, id, dados));
        } else if (pontuados.includes(id)) {
            escreverPontuado(el, valor);
        } else if (valor) {
            escrever(el, el.maxLength > 0 ? valor.slice(0, el.maxLength) : valor);
        } else {
            escrever(el, textoLivre(el, dados));
        }
        return true;
    }

    /* ---------- Listas, opções e caixas ---------- */

    const opcoesReais = (select) =>
        [...select.options].filter(
            (o) => !o.disabled && o.value !== '' && !/^(selecione|escolha|select|choose|--)/i.test(o.text.trim()),
        );

    // itens: [{ item, textos }]. Compara o valor e o rótulo com as formas aceitas do dado.
    function escolherPorTexto(itens, alternativas) {
        const alvos = alternativas.map(normalizar);
        const preparados = itens.map(({ item, textos }) => ({ item, textos: textos.map(normalizar) }));
        for (const alvo of alvos) {
            const exato = preparados.find(({ textos }) => textos.includes(alvo));
            if (exato) return exato.item;
        }
        for (const alvo of alvos.filter((a) => a.length > 1)) {
            const parcial = preparados.find(({ textos }) =>
                textos.some((texto) => ` ${texto} `.includes(` ${alvo} `)),
            );
            if (parcial) return parcial.item;
        }
        return undefined;
    }

    // Devolve 'pendente' quando a lista ainda não carregou (ex.: cidades dependem do estado)
    function preencherSelect(el, id, { alternativas, dados }, ultimaChance) {
        const opcoes = opcoesReais(el);
        if (opcoes.length === 0) return 'pendente';
        const formas = alternativas[id] ?? (dados[id] ? [dados[id]] : []);
        const escolhida = escolherPorTexto(
            opcoes.map((o) => ({ item: o, textos: [o.value, o.text] })),
            formas,
        );
        if (!escolhida && id === 'cidade' && !ultimaChance) return 'pendente';
        el.focus({ preventScroll: true });
        (escolhida ?? sortear(opcoes)).selected = true;
        disparar(el, Event, 'input');
        disparar(el, Event, 'change');
        return true;
    }

    const grupoDe = (el) =>
        el.name
            ? [...el.getRootNode().querySelectorAll(`input[type="${el.type}"]`)].filter(
                  (outro) => outro.name === el.name && outro.form === el.form && ehPreenchivel(outro),
              )
            : [el];

    function preencherRadio(el, id, { alternativas, manterPreenchidos }) {
        const grupo = grupoDe(el);
        if (manterPreenchidos && grupo.some((opcao) => opcao.checked)) return false;
        const escolhida = escolherPorTexto(
            grupo.map((opcao) => ({ item: opcao, textos: [opcao.value, rotuloDe(opcao)] })),
            alternativas[id] ?? [],
        );
        if (!escolhida && grupo.some((opcao) => opcao.checked)) return false;
        const alvo = escolhida ?? sortear(grupo);
        if (!alvo.checked) alvo.click();
        return true;
    }

    function preencherCheckbox(el, { aceitarTermos }) {
        const grupo = grupoDe(el);
        if (grupo.some((caixa) => caixa.checked)) return false;
        const texto = textoCompleto(el) || normalizar(textoDe(el.parentElement));
        const obrigatoria = el.required || el.getAttribute('aria-required') === 'true';
        const ehTermo = TERMOS.test(texto) && !MARKETING.test(texto);
        const marcar = grupo.length > 1 || (aceitarTermos && (obrigatoria || ehTermo));
        if (marcar) el.click();
        return marcar;
    }

    /* ---------- Preenchimento da página ---------- */

    const estaVazio = (el) =>
        el.tagName === 'SELECT' ? !opcoesReais(el).includes(el.selectedOptions[0]) : el.value === '';

    // No select, a primeira opção pode ser só o padrão: não conta como preenchido
    const jaPreenchido = (el) => !estaVazio(el) && !(el.tagName === 'SELECT' && el.selectedIndex === 0);

    function identificar(el, contexto) {
        const texto = textoCompleto(el);
        const regra = contexto.regras.findIndex(({ contem }) => texto.includes(normalizar(contem)));
        // As regras do usuário vencem a detecção; o valor delas entra em `dados`
        return regra >= 0 ? `regra${regra}` : detectar(descrever(el));
    }

    async function preencher(contexto) {
        contexto.regras.forEach(({ valor }, i) => {
            contexto.dados[`regra${i}`] = valor;
        });
        const raiz = (contexto.soFormulario && campoAtivo()?.closest('form')) || document;
        const tentativas = new Map();
        const preenchidos = new Set();
        const gruposVistos = new Set();

        // Devolve quantos campos ainda dependem de algo que a página vai carregar
        function passada(ultimaChance = false) {
            const campos = encontrarCampos(raiz).filter(ehPreenchivel);
            const ids = new Map(campos.map((el) => [el, identificar(el, contexto)]));
            const idsPresentes = new Set(ids.values());
            let pendentes = 0;

            for (const el of campos) {
                const id = ajustarAoFormulario(ids.get(el), el, idsPresentes);
                if (id === 'ignorar') continue;

                if (ehMarcavel(el)) {
                    const chave = el.name ? `${el.type}:${el.name}` : el;
                    if (gruposVistos.has(chave)) continue;
                    gruposVistos.add(chave);
                    const mudou = el.type === 'radio'
                        ? preencherRadio(el, id, contexto)
                        : preencherCheckbox(el, contexto);
                    if (mudou) preenchidos.add(el);
                    continue;
                }

                // Repassa só o que a página limpou, e no máximo três vezes
                const vezes = tentativas.get(el) ?? 0;
                if (preenchidos.has(el) && !estaVazio(el)) continue;
                if (vezes >= 3) continue;
                if (contexto.manterPreenchidos && vezes === 0 && jaPreenchido(el)) continue;

                const resultado = el.tagName === 'SELECT'
                    ? preencherSelect(el, id, contexto, ultimaChance)
                    : preencherTexto(el, id, contexto);
                if (resultado === 'pendente') {
                    pendentes++;
                    continue;
                }
                tentativas.set(el, vezes + 1);
                preenchidos.add(el);
                concluir(el);
            }
            return { pendentes, temCep: idsPresentes.has('cep') };
        }

        let { pendentes, temCep } = passada();
        // Dá tempo para campos condicionais, busca de CEP e listas de cidade
        const inicio = Date.now();
        const prazoMinimo = temCep ? 1200 : 100;
        do {
            await esperar(pendentes || temCep ? 250 : 100);
            ({ pendentes, temCep } = passada());
        } while (Date.now() - inicio < (pendentes ? 3000 : prazoMinimo));
        if (pendentes) passada(true);

        return preenchidos.size;
    }

    /* ---------- Um campo só (menu de contexto) ---------- */

    function inserir({ valor, pontuado }) {
        const el = campoAtivo();
        if (el?.isContentEditable) return document.execCommand('insertText', false, valor);
        if (!el?.matches('input, textarea') || el.disabled || el.readOnly) return false;
        if (el.type === 'date') {
            const data = soAlfanumericos(valor); // ddmmaaaa
            escrever(el, `${data.slice(4)}-${data.slice(2, 4)}-${data.slice(0, 2)}`);
        } else if (pontuado) {
            escreverPontuado(el, valor);
        } else {
            escrever(el, valor);
        }
        return el.value !== '';
    }

    Object.assign(globalThis.formlab, { preencher, inserir });
})();
