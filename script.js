// ==========================================
// 1. LÓGICA DO JOGO (Pura e Testável)
// ==========================================
class JogoLogica {
    constructor(linhas, colunas, bombas) {
        this.linhas = linhas;
        this.colunas = colunas;
        this.totalBombas = bombas;
        this.bandeiras = 0;
        this.celulasReveladas = 0;
        this.gameOver = false;
        this.venceu = false;
        this.matriz = [];
        this.primeiroClique = true;
    }

    iniciarMatrizVazia() {
        this.matriz = Array(this.linhas).fill().map(() => 
            Array(this.colunas).fill().map(() => ({
                bomba: false, revelada: false, bandeira: false, vizinhos: 0
            }))
        );
    }

    plantarBombas(linhaExcluida, colunaExcluida) {
        let bombasPlantadas = 0;
        while (bombasPlantadas < this.totalBombas) {
            let l = Math.floor(Math.random() * this.linhas);
            let c = Math.floor(Math.random() * this.colunas);
            // Garante que o primeiro clique nunca é bomba
            if (!this.matriz[l][c].bomba && (l !== linhaExcluida || c !== colunaExcluida)) {
                this.matriz[l][c].bomba = true;
                bombasPlantadas++;
            }
        }
        this.calcularVizinhos();
    }

    calcularVizinhos() {
        for (let l = 0; l < this.linhas; l++) {
            for (let c = 0; c < this.colunas; c++) {
                if (this.matriz[l][c].bomba) continue;
                let minas = 0;
                // Checa os 8 vizinhos (vertical, horizontal, diagonal)
                for (let i = -1; i <= 1; i++) {
                    for (let j = -1; j <= 1; j++) {
                        if (l + i >= 0 && l + i < this.linhas && c + j >= 0 && c + j < this.colunas) {
                            if (this.matriz[l + i][c + j].bomba) minas++;
                        }
                    }
                }
                this.matriz[l][c].vizinhos = minas;
            }
        }
    }

    abrirCelula(l, c) {
        if (this.gameOver || this.matriz[l][c].revelada || this.matriz[l][c].bandeira) return [];
        
        if (this.primeiroClique) {
            this.plantarBombas(l, c);
            this.primeiroClique = false;
        }

        let celula = this.matriz[l][c];
        celula.revelada = true;
        this.celulasReveladas++;
        
        let alteradas = [{l, c, val: celula}];

        if (celula.bomba) {
            this.gameOver = true;
            return alteradas; // Morreu
        }

        // Recursividade (Se for 0, abre os vizinhos automaticamente)
        if (celula.vizinhos === 0) {
            for (let i = -1; i <= 1; i++) {
                for (let j = -1; j <= 1; j++) {
                    if (l + i >= 0 && l + i < this.linhas && c + j >= 0 && c + j < this.colunas) {
                        if (!this.matriz[l + i][c + j].revelada) {
                            // Junta as chamadas recursivas no array de alteradas
                            alteradas = alteradas.concat(this.abrirCelula(l + i, c + j));
                        }
                    }
                }
            }
        }

        // Condição de vitória
        if (this.celulasReveladas === (this.linhas * this.colunas) - this.totalBombas) {
            this.gameOver = true;
            this.venceu = true;
        }

        return alteradas;
    }

    alternarBandeira(l, c) {
        if (this.gameOver || this.matriz[l][c].revelada) return null;
        let celula = this.matriz[l][c];
        
        if (!celula.bandeira && this.bandeiras < this.totalBombas) {
            celula.bandeira = true;
            this.bandeiras++;
        } else if (celula.bandeira) {
            celula.bandeira = false;
            this.bandeiras--;
        }
        return this.totalBombas - this.bandeiras; // Retorna bandeiras restantes
    }
}

// ==========================================
// 2. INTERFACE E CONTROLE COM JQUERY
// ==========================================
const niveis = {
    facil: { linhas: 9, colunas: 9, bombas: 10 },
    moderado: { linhas: 16, colunas: 16, bombas: 40 },
    dificil: { linhas: 16, colunas: 30, bombas: 99 } // Conforme PDF: 16x30
};

let jogoAtual;
let tempo = 0;
let timerInterval;
let nivelAtualStr = 'facil';

$(document).ready(function() {




    // Variável para saber se o usuário está segurando o clique esquerdo
    let mouseEsquerdoPressionado = false;

    // Quando aperta o botão esquerdo do mouse para baixo
    $('#board').on('mousedown', '.cell', function(e) {
        if (e.which === 1 && !jogoAtual.gameOver) { // 1 = botão esquerdo
            mouseEsquerdoPressionado = true;
            if (!$(this).hasClass('revealed')) {
                $(this).addClass('pressed-visual');
            }
        }
    });

    // Quando o mouse entra em uma nova célula enquanto está sendo arrastado
    $('#board').on('mouseenter', '.cell', function() {
        if (mouseEsquerdoPressionado && !jogoAtual.gameOver) {
            if (!$(this).hasClass('revealed')) {
                $(this).addClass('pressed-visual');
            }
        }
    });

    // Quando o mouse sai de uma célula
    $('#board').on('mouseleave', '.cell', function() {
        $(this).removeClass('pressed-visual');
    });

    // Garantia de segurança: se o usuário soltar o mouse em qualquer lugar da tela, cancela o arrasto
    $(window).on('mouseup', function(e) {
        if (e.which === 1) {
            mouseEsquerdoPressionado = false;
            $('.pressed-visual').removeClass('pressed-visual'); // Limpa tudo que estiver afundado
        }
    });
       



    function formatarTempo(segundos) {
        let m = Math.floor(segundos / 60).toString().padStart(2, '0');
        let s = (segundos % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    }

    function iniciarTimer() {
        clearInterval(timerInterval);
        tempo = 0;
        $('#timer').text("00:00");
        timerInterval = setInterval(() => {
            tempo++;
            $('#timer').text(formatarTempo(tempo));
        }, 1000);
    }

    function renderizarTabuleiro(linhas, colunas) {
        let $board = $('#board');
        $board.empty();
        // Define as colunas do CSS Grid dinamicamente
        $board.css('grid-template-columns', `repeat(${colunas}, 30px)`);

        for (let l = 0; l < linhas; l++) {
            for (let c = 0; c < colunas; c++) {
                let $cell = $('<div></div>')
                    .addClass('cell')
                    .attr('data-l', l)
                    .attr('data-c', c);
                $board.append($cell);
            }
        }
    }

    function atualizarCelulasVisuais(alteradas) {
        alteradas.forEach(item => {
            let $celulaUI = $(`.cell[data-l="${item.l}"][data-c="${item.c}"]`);
            $celulaUI.addClass('revealed');
            
            if (item.val.bomba) {
                $celulaUI.addClass('bomba').text('💣');
                $celulaUI.css('background-color', 'red');
            } else if (item.val.vizinhos > 0) {
                $celulaUI.attr('data-num', item.val.vizinhos).text(item.val.vizinhos);
            }
            $celulaUI.removeClass('bandeira');
        });
    }

    function finalizarJogo(venceu) {
        clearInterval(timerInterval);
        $('#modal-overlay').removeClass('hidden');
        $('#player-name').val(''); // Limpa o input
        
        if (venceu) {
            $('#modal-icon').text('🏆');
            $('#modal-title').text('PARABÉNS!');
            $('#modal-message').text('Você venceu!');
            $('#btn-salvar-ranking').removeClass('perdeu').text('SALVAR');
        } else {
            $('#modal-icon').text('💣');
            $('#modal-title').text('VOCÊ PERDEU!');
            $('#modal-message').text('Uma bomba foi acionada.');
            $('#btn-salvar-ranking').addClass('perdeu').text('SALVAR');
            
            // Opcional: Revelar todas as bombas ao perder
            for(let l=0; l<jogoAtual.linhas; l++) {
                for(let c=0; c<jogoAtual.colunas; c++) {
                    if(jogoAtual.matriz[l][c].bomba) {
                        $(`.cell[data-l="${l}"][data-c="${c}"]`).text('💣').addClass('revealed');
                    }
                }
            }
        }
    }

    function novoJogo() {
        nivelAtualStr = $('#level-select').val();
        let config = niveis[nivelAtualStr];
        
        jogoAtual = new JogoLogica(config.linhas, config.colunas, config.bombas);
        jogoAtual.iniciarMatrizVazia();
        
        renderizarTabuleiro(config.linhas, config.colunas);
        $('#flags-left').text(config.bombas);
        clearInterval(timerInterval);
        $('#timer').text("00:00");
    }

    // ==========================================
    // EVENTOS DE CLIQUE (JQUERY)
    // ==========================================




    // Ação principal (Abrir célula no momento que SOLTA o clique esquerdo)
    $('#board').on('mouseup', '.cell', function(e) {
        // Só executa se for o botão esquerdo e o jogo não tiver acabado
        if (e.which !== 1 || jogoAtual.gameOver) return; 
        
        let l = parseInt($(this).attr('data-l'));
        let c = parseInt($(this).attr('data-c'));

        // Se a célula não foi revelada nem tem bandeira, faz a jogada
        if (!jogoAtual.matriz[l][c].revelada && !jogoAtual.matriz[l][c].bandeira) {
            if (jogoAtual.primeiroClique) iniciarTimer();

            let alteradas = jogoAtual.abrirCelula(l, c);
            atualizarCelulasVisuais(alteradas);

            if (jogoAtual.gameOver) {
                finalizarJogo(jogoAtual.venceu);
            }
        }
    });

    



    // Clique direito (Bandeira)
    $('#board').on('contextmenu', '.cell', function(e) {
        e.preventDefault(); // Impede o menu do navegador
        if (jogoAtual.gameOver) return;

        let l = parseInt($(this).attr('data-l'));
        let c = parseInt($(this).attr('data-c'));
        
        let restantes = jogoAtual.alternarBandeira(l, c);
        
        if (restantes !== null) {
            $('#flags-left').text(restantes);
            if (jogoAtual.matriz[l][c].bandeira) {
                $(this).text('🚩');
            } else {
                $(this).text('');
            }
        }
    });

    // Trocar de nível
    $('#level-select').change(novoJogo);

    // Colapsar Menu Lateral
    $('#toggle-sidebar').click(function() {
        $('#sidebar').toggleClass('collapsed');
    });

    // Fechar Modal
    $('#close-modal').click(function() {
        $('#modal-overlay').addClass('hidden');
        novoJogo();
    });

    // ==========================================
    // SISTEMA DE RANKING (LocalStorage)
    // ==========================================
    function carregarRanking() {
        let ranking = JSON.parse(localStorage.getItem('campoMinadoRanking')) || [];
        // Ordena do menor tempo para o maior
        ranking.sort((a, b) => a.tempoSegundos - b.tempoSegundos);
        
        let $tbody = $('#ranking-body');
        $tbody.empty();
        
        ranking.forEach((reg, index) => {
            $tbody.append(`
                <tr>
                    <td>${index + 1}</td>
                    <td>${reg.nome}</td>
                    <td>${formatarTempo(reg.tempoSegundos)}</td>
                    <td>${reg.nivel}</td>
                </tr>
            `);
        });
    }

    $('#btn-salvar-ranking').click(function() {
        let nome = $('#player-name').val().trim();
        if (!nome) {
            alert('Por favor, informe seu nome!');
            return;
        }

        let ranking = JSON.parse(localStorage.getItem('campoMinadoRanking')) || [];
        ranking.push({
            nome: nome,
            tempoSegundos: tempo,
            nivel: $('#level-select option:selected').text()
        });

        localStorage.setItem('campoMinadoRanking', JSON.stringify(ranking));
        $('#modal-overlay').addClass('hidden');
        carregarRanking();
        novoJogo();
    });

    // Iniciar o jogo pela primeira vez
    carregarRanking();
    novoJogo();
});