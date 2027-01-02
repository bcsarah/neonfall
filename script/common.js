// Neonfall: constantes e utilitários compartilhados entre as páginas.

const LIMITE_PONTOS = 9;

const NOMES_ATRIBUTOS = {
    FIS: 'Físico',
    AGI: 'Agilidade',
    INT: 'Intelecto',
    PRE: 'Presença'
};

const PERICIAS_COMBATE = [
    ['Luta', 'FIS/AGI'],
    ['Pontaria', 'AGI'],
    ['Tecnologia', 'INT/PRE']
];

const SALVAGUARDAS = [
    ['Física', 'FIS'],
    ['Reflexos', 'AGI'],
    ['Tecnológica', 'INT'],
    ['Social', 'PRE']
];

const DADOS = [
    'd4',
    'd6',
    'd8',
    'd10',
    'd12',
    'd12+d4',
    'd12+d6',
    'd12+d8',
    'd12+d10',
    'd12+d12'
];

const OPCOES_SALVAGUARDA = [
    ...SALVAGUARDAS.map(([nome]) => nome),
    'Nenhuma'
];

const TIPOS_HABILIDADE = [
    'Ofensiva',
    'Defensiva',
    'Controle',
    'Suporte',
    'Passiva'
];

const ACES_HABILIDADE = [
    'Padrão',
    'Bônus',
    'Reação',
    'Livre'
];

function escaparHtml(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (caractere) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[caractere]));
}

const objeto = (valor) => (
    valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : {}
);
const texto = (valor, padrao = '') => (
    typeof valor === 'string' ? valor : (valor == null ? padrao : String(valor))
);

function novoId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function opcoesSelect(opcoes, selecionada) {
    return opcoes.map((opcao) =>
        `<option value="${escaparHtml(opcao)}"${opcao === selecionada ? ' selected' : ''}>${escaparHtml(opcao)}</option>`
    ).join('');
}

function opcoesAtributo(selecionada) {
    return Object.entries(NOMES_ATRIBUTOS).map(([chave, nome]) =>
        `<option value="${escaparHtml(chave)}"${chave === selecionada ? ' selected' : ''}>${escaparHtml(nome)}</option>`
    ).join('');
}

function ataquePadrao() {
    return {
        id: novoId(),
        nome: '',
        pericia: 'Luta',
        atributo: 'FIS',
        bonus: 0,
        dano: '',
        alcance: ''
    };
}

function normalizarAtaque(dados) {
    const fonte = objeto(dados);
    const pericia = PERICIAS_COMBATE.some(([nome]) => nome === fonte.pericia)
        ? fonte.pericia
        : 'Luta';
    const atributo = Object.prototype.hasOwnProperty.call(NOMES_ATRIBUTOS, fonte.atributo)
        ? fonte.atributo
        : 'FIS';

    return {
        id: novoId(),
        nome: texto(fonte.nome),
        pericia,
        atributo,
        bonus: Number.isFinite(Number(fonte.bonus)) ? Math.round(Number(fonte.bonus)) : 0,
        dano: texto(fonte.dano),
        alcance: texto(fonte.alcance)
    };
}

function normalizarCamposHabilidade(dados) {
    const fonte = objeto(dados);

    return {
        id: novoId(),
        nome: texto(fonte.nome),
        tipo: TIPOS_HABILIDADE.includes(fonte.tipo) ? fonte.tipo : 'Ofensiva',
        acao: ACES_HABILIDADE.includes(fonte.acao) ? fonte.acao : 'Padrão',
        alcance: texto(fonte.alcance),
        duracao: texto(fonte.duracao),
        efeito: texto(fonte.efeito),
        salvaguarda: OPCOES_SALVAGUARDA.includes(fonte.salvaguarda)
            ? fonte.salvaguarda
            : 'Nenhuma'
    };
}

function htmlCartaoHabilidade(habilidade, camposCabecalho) {
    return `
        <article class="cartaoHabilidade" data-habilidade-id="${escaparHtml(habilidade.id)}">
            <div class="cartaoCabecalho">
                <label class="campoNomeHabilidade">
                    Habilidade
                    <input data-habilidade-campo="nome" value="${escaparHtml(habilidade.nome)}" autocomplete="off">
                </label>

                ${camposCabecalho}

                <button type="button" class="botaoRemover" data-remover-habilidade="${escaparHtml(habilidade.id)}" aria-label="Remover habilidade">&times;</button>
            </div>

            <div class="gradeCamposHabilidade">
                <label>
                    Tipo
                    <select data-habilidade-campo="tipo">
                        ${opcoesSelect(TIPOS_HABILIDADE, habilidade.tipo)}
                    </select>
                </label>

                <label>
                    Ação
                    <select data-habilidade-campo="acao">
                        ${opcoesSelect(ACES_HABILIDADE, habilidade.acao)}
                    </select>
                </label>

                <label>
                    Salvaguarda
                    <select data-habilidade-campo="salvaguarda">
                        ${opcoesSelect(OPCOES_SALVAGUARDA, habilidade.salvaguarda)}
                    </select>
                </label>

                <label>
                    Duração
                    <input data-habilidade-campo="duracao" value="${escaparHtml(habilidade.duracao)}">
                </label>

                <label class="campoAlcance">
                    Alcance
                    <input data-habilidade-campo="alcance" value="${escaparHtml(habilidade.alcance)}">
                </label>

                <label class="campoEfeito">
                    Efeito
                    <textarea data-habilidade-campo="efeito" rows="3">${escaparHtml(habilidade.efeito)}</textarea>
                </label>
            </div>
        </article>`;
}

function ponto(valor) {
    return Math.max(0, Math.min(LIMITE_PONTOS, Math.round(Number(valor) || 0)));
}

function dadoPorPontos(pontos) {
    const indice = Math.max(
        0,
        Math.min(DADOS.length - 1, Math.round(Number(pontos) || 0))
    );

    return DADOS[indice];
}

function normalizarNomeArquivo(nome, padrao) {
    return String(nome || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '') || padrao;
}

function primeiroNome(nome, padrao) {
    const primeiro = String(nome || '').trim().split(/\s+/)[0] || '';
    return normalizarNomeArquivo(primeiro, padrao);
}

function baixarJSON(texto, nomeArquivo) {
    const endereco = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    const link = document.createElement('a');

    link.href = endereco;
    link.download = nomeArquivo;
    document.body.append(link);
    link.click();
    link.remove();

    // Alguns navegadores cancelam o download se a URL for revogada de imediato.
    setTimeout(() => URL.revokeObjectURL(endereco), 1000);
}

async function copiarTexto(texto) {
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(texto);
            return;
        } catch (erro) {
            console.error(erro);
        }
    }

    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.append(area);
    area.select();
    area.setSelectionRange(0, texto.length);
    const copiou = document.execCommand('copy');
    area.remove();

    if (!copiou) {
        throw new Error('Não foi possível copiar o texto.');
    }
}

// Avisos na página, no lugar de diálogos nativos.
let temporizadorAviso = null;

function ocultarAviso() {
    const aviso = document.querySelector('#aviso');
    if (aviso) {
        aviso.hidden = true;
    }
    clearTimeout(temporizadorAviso);
}

function mostrarAviso(mensagem, erro = false) {
    const aviso = document.querySelector('#aviso');
    const avisoTexto = document.querySelector('#avisoTexto');

    if (!aviso || !avisoTexto) {
        return;
    }

    avisoTexto.textContent = mensagem;
    aviso.classList.toggle('erro', erro);
    aviso.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(ocultarAviso, 4500);
}

document.querySelector('#botaoFecharAviso')
    ?.addEventListener('click', ocultarAviso);
