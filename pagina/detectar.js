// Descobre que dado um campo espera, a partir dos textos em volta dele.
// Sem DOM, para ser testável. É injetado na página como script comum (não módulo),
// por isso se registra em globalThis.formlab.

(() => {
    // "nomeCompleto", "txt_CPF" e "Endereço (nº)" viram palavras separadas, sem acento
    const normalizar = (texto) =>
        texto
            .replace(/([a-zà-ú0-9])([A-ZÀ-Ú])/g, '$1 $2')
            .replace(/([A-ZÀ-Ú]+)([A-ZÀ-Ú][a-zà-ú])/g, '$1 $2')
            .replace(/n[º°]/gi, ' numero ')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();

    const IGNORAR = /\b(busca|buscar|pesquisar|search|q|captcha|recaptcha|otp|token|csrf|cupom|coupon|voucher)\b|codigo (promocional|de verificacao|de confirmacao)|verification code/;

    // A primeira regra que casa vence: das mais específicas para as mais genéricas.
    const DOCUMENTOS = [
        ['cpf', /cpf/],
        ['cnpj', /cnpj/],
        ['cns', /\bcns\b|cartao (do |nacional )?(sus|de saude)|\bsus\b/],
        ['titulo', /titulo (de |do )?eleitor|tituloeleitor/],
        ['pis', /\b(pis|pasep|nis|nit)\b/],
        ['renavam', /renavam/],
        ['placa', /\bplaca\b|license plate/],
        ['uf', /\b(uf|estado) .*(rg|emissor|expedidor|identidade)\b|\b(rg|emissor|expedidor|identidade) (uf|estado)\b/],
        ['dataPassada', /\b(data|dt|date)\b.*(emissao|expedicao)|emissao .*(rg|cnh|identidade)/],
        ['orgaoEmissor', /emissor|expedidor/],
        ['dataFutura', /validade.*(cnh|habilitacao|rg)|(cnh|habilitacao|rg).*validade/],
        ['cnhCategoria', /categoria.*(cnh|habilitacao)|(cnh|habilitacao).*categoria/],
        ['cnh', /\bcnh\b|habilitacao|driver s? ?licen/],
        ['genero', /identidade de genero/],
        ['rg', /\brg\b|\bidentidade\b|registro geral/],
        ['isento', /inscricao estadual|\bie\b/],
    ];

    const CARTAO = [
        ['cartaoCvv', /\b(cvv2?|cvc2?|csc)\b|codigo (de )?seguranca|security code/],
        ['cartaoNome', /(nome|name|titular|holder).*(cartao|card|impresso)|(cartao|card|\bcc\b).*(nome|name|titular|holder)/],
        ['cartaoValidade', /(?<!\bdd )\b(mm|mes|month) (aa|aaaa|yy|yyyy|ano|year)\b/],
        ['cartaoMes', /(cartao|card|\bcc\b|validade|exp\w*) .*(mes|month|mm)\b|\b(mes|month) .*(cartao|card|\bcc\b|validade|exp)/],
        ['cartaoAno', /(cartao|card|\bcc\b|validade|exp\w*) .*(ano|year|yy|aa)\b|\b(ano|year) .*(cartao|card|\bcc\b|validade|exp)/],
        ['cartaoValidade', /validade|expir|\bexp\b|vencimento.*(cartao|card)|(cartao|card).*vencimento/],
        ['bandeira', /bandeira|card ?(brand|type)/],
        ['cartaoNumero', /(cartao|card|\bcc\b).*(numero|number|num|nro?)\b|\b(numero|number|num|nro?) .*(cartao|card)|(cartao|card)( de)? (credito|debito)|(credit|debit) ?card|card ?number/],
    ];

    const OUTROS = [
        ['email', /e ?mail/],
        ['senha', /senha|password|passwd|\bpwd\b/],
        ['nomeMae', /\bmae\b|mother|filiacao|nome (do|da|dos|das) (pai|pais|responsaveis)\b/],
        ['cidade', /(cidade|municipio|local|city) .*nasc|naturalidade|\b(city|place) of birth/],
        ['uf', /(estado|uf) .*nasc/],
        ['nacionalidade', /nacionalidade|nationality/],
        ['pais', /(pais|country) .*(nasc|birth)/],
        ['nascimentoDia', /(nasc\w*|birth|\bdob|bday) .*(dia|day)\b|\b(dia|day) .*(nasc|birth)/],
        ['nascimentoMes', /(nasc\w*|birth|\bdob|bday) .*(mes|month)\b|\b(mes|month) .*(nasc|birth)/],
        ['nascimentoAno', /(nasc\w*|birth|\bdob|bday) .*(ano|year)\b|\b(ano|year) .*(nasc|birth)/],
        ['nascimento', /nasc|birth|\bdob\b|aniversario/],
        ['estadoCivil', /estado ?civil|marital/],
        ['genero', /\bsexo?\b|genero|gender/],
        ['idade', /\bidade\b|\bage\b/],

        ['celular', /celular|whats|\bmobile\b|\bcel\b|cell ?phone/],
        ['telefoneFixo', /(telefone|fone|tel|phone) .*(fixo|residencial|comercial)|(home|work) ?phone/],
        ['telefone', /telefone|\bfone\b|\btel\b|phone/],
        ['ddd', /\bddd\b|area code/],

        ['cep', /\bcep|cep\b|\bzip|postal/],
        ['enderecoCompleto', /endereco completo|full address|\brua\b.*\bnumero\b.*\b(bairro|complemento)/],
        ['complemento', /complemento|address ?(line ?)?2\b|\bapto\b|apartamento/],
        ['bairro', /bairro|neighbou?rhood/],
        ['uf', /\buf\b|\bestado\b|\bstate\b|province|(txt|sel|cbo?|ddl)uf\b/],
        ['cidade', /cidade|municipio|\bcity\b|localidade/],
        ['pais', /\bpais\b|country/],

        ['cargo', /profissao|\bcargo\b|ocupacao|occupation|job ?title/],
        ['fantasia', /fantasia/],
        ['empresa', /razao social|empresa|company|organi[sz]ation|empregador/],
        ['site', /\bsite\b|website|\burl\b|homepage/],

        ['valor', /\b(valor|preco|renda|salario|price|amount)\b/],
        ['quantidade', /quantidade|\bqtde?\b|\b(numero|num|n) d[eoa]s? (?!casa|residencia|endereco|imovel|rua)/],
        ['numero', /\b(numero|number|num|nro?|n)\b/],
        ['rua', /\brua\b|logradouro|endereco|address|street|avenida/],

        ['usuario', /usuario|user ?name|\buser\b|\blogin\b|apelido|nickname/],
        ['sobrenome', /sobrenome|last ?name|surname|family ?name|ultimo ?nome/],
        ['primeiroNome', /primeiro ?nome|first ?name|given ?name/],
        ['nome', /nome|\bname\b|titular|responsavel/],
        ['dataFutura', /\b(data|dt|date)\b.*(entrega|agendamento|vencimento|fim|termino|final|retorno|checkout)/],
        ['data', /\b(data|date)\b/],
    ];

    const AUTOCOMPLETE = {
        name: 'nome',
        'given-name': 'primeiroNome',
        'additional-name': 'sobrenome',
        'family-name': 'sobrenome',
        nickname: 'usuario',
        username: 'usuario',
        email: 'email',
        tel: 'telefone',
        'tel-national': 'telefone',
        'tel-area-code': 'ddd',
        'street-address': 'rua',
        'address-line1': 'rua',
        'address-line2': 'complemento',
        'address-level1': 'uf',
        'address-level2': 'cidade',
        'address-level3': 'bairro',
        'postal-code': 'cep',
        country: 'pais',
        'country-name': 'pais',
        bday: 'nascimento',
        'bday-day': 'nascimentoDia',
        'bday-month': 'nascimentoMes',
        'bday-year': 'nascimentoAno',
        sex: 'genero',
        organization: 'empresa',
        'organization-title': 'cargo',
        url: 'site',
        'cc-name': 'cartaoNome',
        'cc-number': 'cartaoNumero',
        'cc-exp': 'cartaoValidade',
        'cc-exp-month': 'cartaoMes',
        'cc-exp-year': 'cartaoAno',
        'cc-csc': 'cartaoCvv',
        'cc-type': 'bandeira',
        'one-time-code': 'ignorar',
    };

    const TIPOS = { email: 'email', password: 'senha', tel: 'telefone', url: 'site', search: 'ignorar' };

    const procurar = (regras, texto) => regras.find(([, regra]) => regra.test(texto))?.[0];

    // campo: { tipo, autocomplete, textos: [name, id, rótulo, placeholder...], maxLength }
    // Devolve o id do dado, 'ignorar' ou undefined quando não reconhece.
    function detectar({ tipo = 'text', autocomplete = '', textos = [], maxLength = -1 }) {
        const texto = normalizar(textos.filter(Boolean).join(' | '));
        if (tipo === 'search' || IGNORAR.test(texto)) return 'ignorar';
        if (tipo === 'email') return 'email';
        // "DDD" sozinho pede só o código; "Telefone com DDD" pede o número todo
        if (/\bddd\b/.test(texto) && maxLength > 0 && maxLength <= 3) return 'ddd';

        const documento = procurar(DOCUMENTOS, texto);
        const cartao = procurar(CARTAO, texto);
        // Sites usam autocomplete="username" em campos de CPF: o texto é mais confiável
        if (documento) return documento;

        const token = AUTOCOMPLETE[autocomplete.trim().toLowerCase().split(/\s+/).pop()];
        if (token && token !== 'usuario') return token;
        if (tipo === 'password') return cartao === 'cartaoCvv' ? cartao : 'senha';

        // "Validade" num campo de data não é a do cartão, que é mês/ano
        if (cartao === 'cartaoValidade' && tipo === 'date') return 'dataFutura';
        return cartao ?? procurar(OUTROS, texto) ?? token ?? TIPOS[tipo];
    }

    globalThis.formlab = { ...globalThis.formlab, detectar, normalizar };
})();
