// Valores que costumam revelar falhas de validação. Ficam no menu de contexto.

const repetir = (texto, tamanho) => texto.repeat(Math.ceil(tamanho / texto.length)).slice(0, tamanho);

export const CASOS = [
    { id: 'espacos', rotulo: 'Só espaços', valor: '     ' },
    { id: 'bordas', rotulo: 'Espaços nas pontas', valor: '  Maria Silva  ' },
    { id: 'acentos', rotulo: 'Acentos', valor: 'Ação, Conceição, Müller, Núñez, Ângela' },
    { id: 'apostrofo', rotulo: 'Apóstrofo e hífen', valor: "Ana-Clara D'Ávila" },
    { id: 'emoji', rotulo: 'Emoji', valor: 'Teste 😀👩‍👩‍👧🇧🇷' },
    { id: 'html', rotulo: 'HTML', valor: '<b>teste</b> & "aspas"' },
    { id: 'longo255', rotulo: '255 caracteres', valor: repetir('Lorem ipsum ', 255) },
    { id: 'longo256', rotulo: '256 caracteres', valor: repetir('Lorem ipsum ', 256) },
    { id: 'longo5000', rotulo: '5.000 caracteres', valor: repetir('Lorem ipsum ', 5000) },
    { id: 'cpfInvalido', rotulo: 'CPF com dígito errado', valor: '529.982.247-26' },
    { id: 'cpfRepetido', rotulo: 'CPF repetido', valor: '111.111.111-11' },
    { id: 'cnpjInvalido', rotulo: 'CNPJ com dígito errado', valor: '11.222.333/0001-82' },
    { id: 'emailInvalido', rotulo: 'E-mail sem domínio', valor: 'maria.silva@' },
    { id: 'dataInvalida', rotulo: 'Data que não existe', valor: '31/02/2000' },
    { id: 'negativo', rotulo: 'Número negativo', valor: '-1' },
];
