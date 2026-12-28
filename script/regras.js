// Neonfall: renderiza rpg/regras.md diretamente, sem duplicar regras neste arquivo.

const CAMINHO_REGRAS = 'rpg/regras.md';

const conteudoRegras = document.querySelector('#conteudoRegras');
const indice = document.querySelector('#indice');
const indicePainel = document.querySelector('#indicePainel');
const avisoCarregamento = document.querySelector('#avisoCarregamento');
const textoErroCarregamento = document.querySelector('#textoErroCarregamento');

function escaparHtml(texto) {
    return texto.replace(/[&<>"']/g, (caractere) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[caractere]);
}

function slugificar(texto) {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'secao';
}

function textoPuro(markdown) {
    return markdown
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}

function formatarInline(texto) {
    const padrao = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
    let html = '';
    let ultimo = 0;
    let correspondencia;

    while ((correspondencia = padrao.exec(texto)) !== null) {
        html += escaparHtml(texto.slice(ultimo, correspondencia.index));
        const trecho = correspondencia[0];

        if (trecho.startsWith('`')) {
            html += `<code>${escaparHtml(trecho.slice(1, -1))}</code>`;
        } else if (trecho.startsWith('**')) {
            html += `<strong>${formatarInline(trecho.slice(2, -2))}</strong>`;
        } else if (trecho.startsWith('*')) {
            html += `<em>${formatarInline(trecho.slice(1, -1))}</em>`;
        } else {
            const parte = trecho.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
            const href = parte[2].trim();
            const seguro = /^(https?:\/\/|#|\/|\.\/|\.\.\/)/i.test(href);
            html += seguro
                ? `<a href="${escaparHtml(href)}">${formatarInline(parte[1])}</a>`
                : formatarInline(parte[1]);
        }

        ultimo = padrao.lastIndex;
    }

    return html + escaparHtml(texto.slice(ultimo));
}

function ehSeparadorTabela(linha) {
    return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(linha);
}

function dividirCelulas(linha) {
    return linha.trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((celula) => celula.trim());
}

function ehInicioBloco(linha, linhas, indiceLinha) {
    return /^(#{1,6})\s+/.test(linha)
        || /^\s*([-*+]|\d+\.)\s+/.test(linha)
        || /^\s*>/.test(linha)
        || /^\s*(?:[-*_]\s*){3,}$/.test(linha)
        || (/^\s*\|/.test(linha)
            && indiceLinha + 1 < linhas.length
            && ehSeparadorTabela(linhas[indiceLinha + 1]));
}

function renderizarMarkdown(markdown) {
    const linhas = markdown.replace(/\r\n?/g, '\n').split('\n');
    const secoes = [];
    const idsUsados = new Set();
    const html = [];
    let i = 0;

    while (i < linhas.length) {
        const linha = linhas[i];

        if (/^\s*$/.test(linha)) {
            i++;
            continue;
        }

        const titulo = linha.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
        if (titulo) {
            const nivel = titulo[1].length;
            const rotulo = textoPuro(titulo[2].trim());
            const base = slugificar(rotulo);
            let id = base;
            let sufixo = 2;

            while (idsUsados.has(id)) {
                id = `${base}-${sufixo++}`;
            }
            idsUsados.add(id);
            secoes.push({ nivel, rotulo, id });
            html.push(`<h${nivel} id="${id}">${formatarInline(titulo[2].trim())}</h${nivel}>`);
            i++;
            continue;
        }

        if (/^\s*\|/.test(linha) && i + 1 < linhas.length && ehSeparadorTabela(linhas[i + 1])) {
            const cabecalho = dividirCelulas(linha);
            i += 2;
            const linhasCorpo = [];

            while (i < linhas.length && /^\s*\|/.test(linhas[i]) && !/^\s*$/.test(linhas[i])) {
                linhasCorpo.push(dividirCelulas(linhas[i]));
                i++;
            }

            const th = cabecalho.map((celula) => `<th>${formatarInline(celula)}</th>`).join('');
            const trs = linhasCorpo.map((celulas) =>
                `<tr>${celulas.map((celula) => `<td>${formatarInline(celula)}</td>`).join('')}</tr>`
            ).join('');

            html.push(
                `<div class="tabelaRegras"><table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></div>`
            );
            continue;
        }

        const itemLista = linha.match(/^\s*([-*+]|\d+\.)\s+(.+)$/);
        if (itemLista) {
            const ordenada = /\d/.test(itemLista[1]);
            const tag = ordenada ? 'ol' : 'ul';
            const itens = [];

            while (i < linhas.length) {
                const item = linhas[i].match(/^\s*([-*+]|\d+\.)\s+(.+)$/);
                if (!item || (/\d/.test(item[1]) !== ordenada)) {
                    break;
                }
                itens.push(`<li>${formatarInline(item[2].trim())}</li>`);
                i++;
            }

            html.push(`<${tag}>${itens.join('')}</${tag}>`);
            continue;
        }

        if (/^\s*(?:[-*_]\s*){3,}$/.test(linha)) {
            html.push('<hr>');
            i++;
            continue;
        }

        if (/^\s*>/.test(linha)) {
            const citacao = [];
            while (i < linhas.length && /^\s*>/.test(linhas[i])) {
                citacao.push(linhas[i].replace(/^\s*>\s?/, ''));
                i++;
            }
            html.push(`<blockquote><p>${formatarInline(citacao.join(' '))}</p></blockquote>`);
            continue;
        }

        const paragrafo = [];
        while (i < linhas.length && !/^\s*$/.test(linhas[i]) && !ehInicioBloco(linhas[i], linhas, i)) {
            paragrafo.push(linhas[i].trim());
            i++;
        }
        if (paragrafo.length) {
            html.push(`<p>${formatarInline(paragrafo.join(' '))}</p>`);
        }
    }

    return { html: html.join('\n'), secoes };
}

function renderizarIndice(secoes) {
    if (!secoes.length) {
        indicePainel.hidden = true;
        indice.innerHTML = '';
        return;
    }

    const raiz = { nivel: 0, filhos: [] };
    const pilha = [raiz];

    secoes.forEach(({ nivel, rotulo, id }) => {
        const item = { nivel, rotulo, id, filhos: [] };

        while (pilha.length > 1 && pilha[pilha.length - 1].nivel >= nivel) {
            pilha.pop();
        }

        pilha[pilha.length - 1].filhos.push(item);
        pilha.push(item);
    });

    function montarLista(filhos) {
        return `<ul>${filhos.map(({ nivel, rotulo, id, filhos: sub }) =>
            `<li><a class="indiceNivel${nivel}" href="#${id}">${escaparHtml(rotulo)}</a>` +
            (sub.length ? montarLista(sub) : '') +
            '</li>'
        ).join('')}</ul>`;
    }

    indice.innerHTML = montarLista(raiz.filhos);
    indicePainel.hidden = false;
}

function renderizarRegras(markdown) {
    const { html, secoes } = renderizarMarkdown(markdown);
    conteudoRegras.innerHTML = html;
    renderizarIndice(secoes);
    avisoCarregamento.hidden = true;
}

function mostrarErroCarregamento(mensagem) {
    conteudoRegras.innerHTML = '<p class="carregando">Não foi possível exibir as regras.</p>';
    textoErroCarregamento.textContent = mensagem;
    avisoCarregamento.hidden = false;
}

async function carregarLivro() {
    try {
        const resposta = await fetch(CAMINHO_REGRAS);
        if (!resposta.ok) {
            throw new Error(`HTTP ${resposta.status}`);
        }
        renderizarRegras(await resposta.text());
    } catch (erro) {
        console.error(erro);
        mostrarErroCarregamento(
            `Não foi possível carregar ${CAMINHO_REGRAS} automaticamente. ` +
            'Se você abriu a página diretamente do computador, use um servidor local ou selecione o arquivo regras.md abaixo.'
        );
    }
}

document.querySelector('#arquivoRegras').addEventListener('change', async (evento) => {
    const arquivo = evento.target.files[0];

    if (!arquivo) {
        return;
    }

    try {
        renderizarRegras(await arquivo.text());
    } catch (erro) {
        console.error(erro);
        mostrarErroCarregamento('Não foi possível ler o arquivo selecionado.');
    }

    evento.target.value = '';
});

carregarLivro();
