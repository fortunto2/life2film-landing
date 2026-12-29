import type { ToolTranslations } from '../tools-i18n';

/** Speech, text, recording and sound tools (20 Nov 2026), apart so pt.ts stays under 1000 lines. */
export const ptText: ToolTranslations = {
  'auto-subtitles': {
    searchPhrase: 'Gerador de legendas automáticas online',
    title: 'Legendas automáticas online grátis — vídeo para SRT com Whisper',
    description:
      'Crie legendas de um vídeo automaticamente, online e grátis: o Whisper roda no navegador e escreve SRT ou VTT com tempos, em 99 idiomas. O vídeo não é enviado; o modelo é baixado uma vez.',
    heading: 'Legendas',
    accent: 'automáticas',
    lede: 'Transforme a fala em legendas com tempo sem enviar o vídeo a lugar nenhum.',
    blurb: 'Fala para SRT ou VTT no navegador com Whisper, e depois embutir com um clique.',
    featureList: [
      'Whisper base (rápido) ou small (mais preciso) na aba',
      'Fala em 15 idiomas, à escolha na lista',
      'SRT e WebVTT com tempos e linhas legíveis',
      'O vídeo não é enviado; o modelo baixa uma vez',
    ],
    faq: [
      {
        q: 'É preciso?',
        a: 'É o Whisper em tamanhos pequenos: fala clara sai quase limpa; ruído, vozes sobrepostas e nomes precisam de revisão.',
      },
      {
        q: 'Meu vídeo é enviado?',
        a: 'Não. Só os arquivos do modelo vêm da internet (Hugging Face); o som é transcrito no seu computador.',
      },
    ],
  },
  'add-text-to-video': {
    searchPhrase: 'Colocar texto em vídeo online',
    title: 'Colocar texto em vídeo online grátis — legenda fixa, sem upload',
    description:
      'Coloque texto num vídeo online e grátis: escreva a frase, escolha tamanho e em cima ou embaixo, e receba um MP4 com o texto na imagem, branco com contorno escuro. No navegador, sem upload.',
    heading: 'Colocar texto no',
    accent: 'vídeo',
    lede: 'Escreva uma frase e ela aparece na imagem. O vídeo fica no seu aparelho.',
    blurb: 'Uma frase no vídeo, em cima ou embaixo, legível em qualquer fundo.',
    featureList: [
      'Uma frase para o vídeo todo, até 200 caracteres',
      'Branco com contorno escuro, legível em qualquer fundo',
      'Três tamanhos, em cima ou embaixo',
      'Tudo no navegador: sem upload',
    ],
    faq: [
      {
        q: 'Meu vídeo é enviado?',
        a: 'Não. O navegador desenha cada quadro e codifica o resultado.',
      },
    ],
  },
  'voice-recorder': {
    searchPhrase: 'Gravador de voz online',
    title: 'Gravador de voz online grátis — grave áudio em MP3 sem cadastro',
    description:
      'Grave sua voz online e grátis: aperte gravar, fale, pare e o navegador salva um MP3 ou WAV. Sem cadastro nem limite de tempo; nada é enviado.',
    heading: 'Gravador de voz',
    accent: 'online',
    lede: 'Aperte gravar, fale e receba um MP3. O som não sai do seu computador.',
    blurb: 'Grave a voz do microfone e salve em MP3 ou WAV.',
    featureList: [
      'MP3 (192 kbps) ou WAV',
      'Medidor de nível, vermelho quando satura',
      'Som cru: sem supressão de ruído nem ganho automático',
      'Sem cadastro, sem limite, sem upload',
    ],
    faq: [
      {
        q: 'A gravação é enviada?',
        a: 'Não. O navegador grava o microfone e codifica o MP3; o arquivo vai direto para os downloads.',
      },
      {
        q: 'O navegador não consegue o microfone.',
        a: 'Clique no ícone de cadeado na barra de endereço e permita o microfone para este site.',
      },
    ],
  },
  'webcam-recorder': {
    searchPhrase: 'Gravar da webcam online',
    title: 'Gravar vídeo da webcam online grátis — sem upload nem marca d’água',
    description:
      'Grave vídeo da webcam online e grátis: ligue a câmera, aperte gravar, pare e o navegador salva o vídeo com som (MP4 ou WebM). Sem cadastro, marca d’água ou limite; nada é enviado.',
    heading: 'Gravar da',
    accent: 'webcam',
    lede: 'Você se vê, aperta gravar e fica com o arquivo. Nada sai do computador.',
    blurb: 'Grave-se pela webcam e salve o vídeo com som.',
    featureList: [
      'Câmera e microfone, 480p, 720p ou 1080p',
      'MP4 no Safari e Chrome recente, WebM nos outros',
      'Prévia espelhada; o arquivo é salvo sem espelho',
      'Sem cadastro, sem marca d’água, sem upload',
    ],
    faq: [
      {
        q: 'O vídeo é enviado?',
        a: 'Não. O navegador grava a câmera na memória e salva o arquivo nos downloads.',
      },
    ],
  },
  'change-key': {
    searchPhrase: 'Mudar o tom de uma música online',
    title: 'Mudar o tom de uma música online grátis — sem mudar o andamento',
    description:
      'Mude o tom de uma música online e grátis: suba ou desça até 12 semitons mantendo o andamento e salve MP3 ou WAV. Para cantar na sua extensão ou tocar junto. No navegador, sem upload.',
    heading: 'Mudar o tom de',
    accent: 'uma música',
    lede: 'Para cima ou para baixo em semitons, mesmo andamento. A música fica no seu aparelho.',
    blurb: 'Suba ou desça uma música em semitons sem mudar o andamento.',
    featureList: [
      'De −12 a +12 semitons',
      'Andamento e duração iguais',
      'MP3 ou WAV, ouça na página',
      'Nada é enviado',
    ],
    faq: [
      {
        q: 'Quantos semitons eu preciso?',
        a: 'Um semitom por passo: de Dó para Ré é +2. Descubra o tom atual com o Detector de tom (/pt/tools/key-finder/).',
      },
      {
        q: 'O arquivo é enviado?',
        a: 'Não. O navegador decodifica, muda e codifica a música.',
      },
    ],
  },
  'add-logo-to-video': {
    searchPhrase: 'Colocar logo em vídeo online',
    title: 'Colocar logo ou marca d’água em vídeo online grátis — sem upload',
    description:
      'Coloque seu logo ou marca d’água num vídeo online e grátis: escolha PNG (com transparência), JPG ou SVG, um canto, tamanho e opacidade, e receba um MP4. No navegador, sem upload.',
    heading: 'Colocar logo no',
    accent: 'vídeo',
    lede: 'Seu logo no canto de cada quadro. O vídeo fica no seu aparelho.',
    blurb: 'Seu logo ou marca d’água num canto do vídeo.',
    featureList: [
      'PNG com transparência, JPG, WebP ou SVG',
      'Quatro cantos ou o centro',
      'Tamanho e opacidade ajustáveis',
      'Sem upload nem marca d’água nossa',
    ],
    faq: [
      {
        q: 'O fundo do logo aparece?',
        a: 'Não se for PNG ou SVG com transparência. JPG não tem transparência.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não. O navegador desenha o logo em cada quadro.',
      },
    ],
  },
  'sped-up-slowed-reverb': {
    searchPhrase: 'Música sped up e slowed + reverb online',
    title: 'Sped up e slowed + reverb online grátis — acelerar ou desacelerar músicas sem upload',
    description:
      'Crie a versão sped up ou slowed + reverb de uma música online e grátis: presets de um clique, velocidade de 0,5× a 2×, reverb e opção de manter o tom. MP3 ou WAV. No navegador, sem upload.',
    heading: 'Sped up e',
    accent: 'slowed + reverb',
    lede: 'As versões de TikTok de uma música, feitas no seu aparelho.',
    blurb: 'Versão sped up ou slowed + reverb de uma música.',
    featureList: [
      'Presets: sped up 1,25×, slowed 0,8× com reverb',
      'Qualquer velocidade de 0,5× a 2×',
      'Como um toca-discos ou mantendo o tom',
      'MP3 ou WAV, sem upload',
    ],
    faq: [
      {
        q: 'Por que fica mais agudo?',
        a: 'É o som do sped up: o tom sobe com o andamento. Marque «Manter o tom» para mudar só o andamento.',
      },
      {
        q: 'A música é enviada?',
        a: 'Não. O navegador a processa.',
      },
    ],
  },
  'remove-background-noise': {
    searchPhrase: 'Remover ruído de fundo do áudio online',
    title: 'Remover ruído de fundo de áudio e vídeo online grátis — sem upload',
    description:
      'Remova o ruído de fundo de uma gravação de voz ou vídeo online e grátis: ventilador, zumbido, vento e trânsito saem da voz com o RNNoise, uma rede neural para voz que roda no navegador. O vídeo mantém a imagem; nada é enviado.',
    heading: 'Remover ruído',
    accent: 'de fundo',
    lede: 'Limpe o ruído da voz. O arquivo fica no seu aparelho.',
    blurb: 'Tire zumbido, vento e ruído de sala da voz.',
    featureList: [
      'RNNoise (Xiph), supressor de ruído neural para voz',
      'Funciona com vídeos e gravações',
      'Controle de intensidade',
      'Nada é enviado',
    ],
    faq: [
      {
        q: 'Que ruído ele remove?',
        a: 'Ruído constante em volta da voz: ventiladores, ar-condicionado, zumbido, vento, trânsito. Não é para música.',
      },
      {
        q: 'Meu arquivo é enviado?',
        a: 'Não. A rede roda no navegador via WebAssembly.',
      },
    ],
  },
  'audio-to-video': {
    searchPhrase: 'Converter áudio em vídeo online',
    title: 'Áudio para vídeo online grátis — MP3 para MP4 com imagem para o YouTube',
    description:
      'Converta áudio em vídeo online e grátis: um MP3, M4A ou WAV mais uma capa viram um MP4 para YouTube, Shorts ou Reels, com barras de nível opcionais. No navegador, sem upload.',
    heading: 'Áudio para',
    accent: 'vídeo',
    lede: 'Uma música, um podcast ou um áudio, prontos para o YouTube.',
    blurb: 'MP3 para MP4 para o YouTube: capa, seu som e barras que se movem com ele.',
    featureList: [
      'Capa sobre uma cópia desfocada, ou fundo escuro',
      'Barras de nível animadas (opcional)',
      '16:9, 1:1 ou 9:16',
      'Nada é enviado',
    ],
    faq: [
      {
        q: 'Por que não posso enviar MP3 ao YouTube?',
        a: 'O YouTube só aceita vídeo. Isto coloca o som num MP4 com imagem.',
      },
      {
        q: 'Meu arquivo é enviado?',
        a: 'Não. O navegador cria o vídeo.',
      },
    ],
  },
  'blur-background-video': {
    searchPhrase: 'Vídeo vertical com fundo desfocado',
    title: 'Deixar vídeo vertical com fundo desfocado online grátis — 9:16 sem cortar',
    description:
      'Transforme um vídeo horizontal em 9:16 para Reels, TikTok e Shorts (ou 4:5, 1:1) sem cortar: o quadro inteiro fica no centro e uma cópia desfocada preenche as faixas. Online, grátis, no navegador; sem upload.',
    heading: 'Vídeo vertical com',
    accent: 'fundo desfocado',
    lede: 'Nada cortado, sem barras pretas.',
    blurb: 'Vídeo horizontal em vertical sem cortar: um fundo desfocado preenche o resto.',
    featureList: [
      '9:16, 4:5, 1:1 ou 16:9',
      'O quadro inteiro, centralizado',
      'Faixas com cópia desfocada',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'Qual a diferença para cortar?',
        a: 'Cortar tira as laterais. Isto mantém tudo e preenche o espaço com desfoque.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não. O navegador processa.',
      },
    ],
  },
  'video-filters': {
    searchPhrase: 'Filtros de vídeo online',
    title: 'Filtros de vídeo online grátis — clarear vídeo escuro, preto e branco',
    description:
      'Aplique filtros num vídeo online e grátis: clareie um vídeo escuro, deixe preto e branco, vívido, quente, frio ou vintage, ou ajuste brilho, contraste, saturação e calor com prévia ao vivo. No navegador, sem upload.',
    heading: 'Filtros de',
    accent: 'vídeo',
    lede: 'Veja o resultado no seu clipe antes de salvar.',
    blurb: 'Clarear vídeo escuro, preto e branco, mais quente ou vívido, com prévia.',
    featureList: [
      'Presets: clarear, preto e branco, vívido, quente, frio, vintage',
      'Brilho, contraste, saturação e calor',
      'Prévia ao vivo',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'Como clareio um vídeo muito escuro?',
        a: 'Clique em «Clarear» e aumente o brilho até os rostos aparecerem.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não. O navegador aplica o filtro.',
      },
    ],
  },
  'split-screen-video': {
    searchPhrase: 'Dois vídeos na mesma tela online',
    title: 'Tela dividida online grátis — dois vídeos lado a lado, sem upload',
    description:
      'Coloque dois vídeos no mesmo quadro online e grátis: lado a lado (16:9) ou um sobre o outro (9:16 para Reels e TikTok), sincronizados, com o som de um ou dos dois. No navegador, sem upload.',
    heading: 'Tela',
    accent: 'dividida',
    lede: 'Dois clipes, um quadro, sincronizados.',
    blurb: 'Dois vídeos lado a lado ou um sobre o outro, ao mesmo tempo.',
    featureList: [
      'Lado a lado (1920x1080) ou empilhados (1080x1920)',
      'Cada clipe preenche sua metade sem distorcer',
      'Som do primeiro, do segundo ou dos dois',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'E se tiverem durações diferentes?',
        a: 'O resultado dura o mesmo que o mais curto.',
      },
      {
        q: 'Os vídeos são enviados?',
        a: 'Não. O navegador os processa.',
      },
    ],
  },
  'tiktok-captions': {
    searchPhrase: 'Legendas estilo TikTok',
    title: 'Legendas estilo TikTok online grátis — legendas grandes palavra por palavra',
    description:
      'Adicione legendas estilo TikTok e Reels a um vídeo automaticamente, online e grátis: o Whisper ouve a fala no navegador e grava legendas grandes em negrito, de 1 a 4 palavras, no centro. Sem upload, sem marca d’água.',
    heading: 'Legendas',
    accent: 'estilo TikTok',
    lede: 'Da fala a legendas grandes em um passo.',
    blurb: 'Legendas grandes de poucas palavras no centro, a partir da fala.',
    featureList: [
      'Tempo por palavra com Whisper, 1–4 palavras',
      'Branco em negrito com contorno, centralizado',
      'Fala em 15 idiomas, à escolha na lista',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'Posso corrigir uma palavra?',
        a: 'Aqui não. Para controlar, crie um SRT em Legendas automáticas, corrija e grave com Embutir legendas.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não. Tudo roda no navegador.',
      },
    ],
  },
  'fade-video': {
    searchPhrase: 'Fade in e fade out em vídeo online',
    title: 'Fade em vídeo online grátis — entrada e saída do preto, sem upload',
    description:
      'Adicione fade in do preto e fade out para o preto a um vídeo online e grátis, com o som acompanhando. De 0,5 a 3 s em cada ponta. No navegador, sem upload.',
    heading: 'Fade in e fade out',
    accent: 'em vídeo',
    lede: 'Um começo suave e um final limpo.',
    blurb: 'Fade do preto e para o preto, com o som.',
    featureList: [
      'Fade de 0,5 a 3 s em cada ponta',
      'O som acompanha a imagem',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'O som também?',
        a: 'Sim, nos mesmos segundos.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não. O navegador o processa.',
      },
    ],
  },
  'resize-video': {
    searchPhrase: 'Mudar a resolução de um vídeo online',
    title: 'Redimensionar vídeo online grátis — 4K para 1080p, 720p, sem upload',
    description:
      'Mude a resolução de um vídeo online e grátis: 4K para 1080p, 1080p para 720p, 480p ou 360p, ou um vídeo pequeno até 720p e 1080p, mantendo o formato. No navegador, sem upload.',
    heading: 'Redimensionar',
    accent: 'vídeo',
    lede: 'Resolução menor ou maior em um passo.',
    blurb: 'Mude a resolução: 4K para 1080p, 1080p para 720p…',
    featureList: [
      'De 2160p a 360p',
      'Vertical ou horizontal, formato mantido',
      'Amplia vídeos pequenos até 4 vezes: mais pixels, não mais detalhe',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'Posso aumentar a resolução de um vídeo pequeno?',
        a: 'Sim: de 360p ou 480p para 720p ou 1080p, até quatro vezes o lado maior. O vídeo cabe em um quadro maior ou atinge um mínimo de envio, mas não fica mais nítido: aumentam os pixels, não o detalhe.',
      },
      {
        q: 'O que é 720p na vertical?',
        a: '720x1280: escolhe-se o lado maior.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não. O navegador o processa.',
      },
    ],
  },
  'remove-silence-from-video': {
    searchPhrase: 'Remover silêncios de um vídeo online',
    title: 'Remover silêncio de vídeo online grátis — jump cuts automáticos',
    description:
      'Corte as pausas de um vídeo falado automaticamente, online e grátis: escolha o que é silêncio e que pausa cortar e receba um MP4 mais dinâmico. No navegador, sem upload.',
    heading: 'Remover silêncios',
    accent: 'do vídeo',
    lede: 'Jump cuts automáticos para vídeos falados.',
    blurb: 'Corte as pausas de um vídeo falado (jump cut).',
    featureList: [
      'Limite de -50 a -30 dB',
      'Corta pausas acima de 0,3–1,2 s',
      'Cortes sem cliques',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'Cortou minhas palavras.',
        a: 'Baixe o limite para -45 ou -50 dB.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não. Tudo roda no navegador.',
      },
    ],
  },
  'boomerang-video': {
    searchPhrase: 'Boomerang a partir de vídeo online',
    title: 'Criar boomerang online grátis — de qualquer vídeo, sem upload',
    description:
      'Crie um boomerang de qualquer vídeo online e grátis: 6 segundos a partir de onde você escolher, para frente e para trás, de 1 a 5 vezes, a 1x–2x. No navegador, sem upload.',
    heading: 'Criar',
    accent: 'boomerang',
    lede: 'Para frente, para trás, de novo.',
    blurb: 'Transforme um clipe curto em boomerang.',
    featureList: [
      'Para frente e para trás sem pausa',
      '1 a 5 repetições, 1x a 2x',
      'Quaisquer 6 segundos do vídeo',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'Por que sem som?',
        a: 'Som ao contrário é ruído; boomerangs são mudos.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não.',
      },
    ],
  },
  'video-progress-bar': {
    searchPhrase: 'Barra de progresso no vídeo online',
    title: 'Adicionar barra de progresso ao vídeo online grátis — para Shorts, Reels e TikTok',
    description:
      'Adicione uma barra de progresso a um vídeo online e grátis: uma barra fina em cima ou embaixo que enche enquanto toca, em cinco cores. No navegador, sem upload.',
    heading: 'Barra de progresso',
    accent: 'para vídeo',
    lede: 'Mostre quanto falta.',
    blurb: 'Uma barra fina na borda que enche com o vídeo.',
    featureList: [
      'Enche da esquerda para a direita',
      'Em cima ou embaixo, cinco cores',
      'Som e tamanho mantidos',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'O vídeo é enviado?',
        a: 'Não. O navegador o processa.',
      },
    ],
  },
  'cut-part-of-video': {
    searchPhrase: 'Remover parte de um vídeo online',
    title: 'Remover parte de um vídeo online grátis — cortar o meio, sem upload',
    description:
      'Corte um trecho do meio de um vídeo online e grátis: marque início e fim enquanto assiste, e o antes e o depois se juntam. No navegador, sem upload.',
    heading: 'Remover parte',
    accent: 'do vídeo',
    lede: 'Marque o que sobra; o resto se junta.',
    blurb: 'Tire um trecho do meio de um vídeo.',
    featureList: [
      'Marque início e fim assistindo',
      'Junção precisa ao quadro',
      'Som cortado com a imagem',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'Diferença de cortar?',
        a: 'Cortar mantém uma parte; isto remove uma parte e mantém as pontas.',
      },
      {
        q: 'O vídeo é enviado?',
        a: 'Não.',
      },
    ],
  },
  'video-collage': {
    searchPhrase: 'Colagem de vídeos online',
    title: 'Colagem de vídeos online grátis — 2 a 4 vídeos em um quadro',
    description:
      'Crie uma colagem de vídeos online e grátis: de dois a quatro clipes em um quadro 16:9, em grade, ao mesmo tempo, com o som do primeiro. No navegador, sem upload.',
    heading: 'Colagem',
    accent: 'de vídeos',
    lede: 'Vários momentos em um quadro.',
    blurb: 'De dois a quatro vídeos em grade, ao mesmo tempo.',
    featureList: [
      '2, 3 ou 4 clipes em 1920x1080',
      'Cada clipe preenche sua célula sem distorcer',
      'Som do primeiro',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'Os vídeos são enviados?',
        a: 'Não. O navegador os processa.',
      },
    ],
  },
  'normalize-audio': {
    searchPhrase: 'Normalizar áudio online',
    title: 'Normalizar áudio online grátis — mais alto sem distorcer, MP3 ou WAV',
    description:
      'Normalize um arquivo de áudio online e grátis: volume padrão (-16 dB) ou o mais alto possível sem distorcer, em MP3 ou WAV. No navegador, sem upload.',
    heading: 'Normalizar',
    accent: 'áudio',
    lede: 'Um nível para cada gravação.',
    blurb: 'Leve uma gravação ao volume padrão ou ao máximo sem distorcer.',
    featureList: [
      '-16 dB RMS ou pico a -1 dB',
      'Nunca distorce',
      'MP3 ou WAV',
      'Sem upload',
    ],
    faq: [
      {
        q: 'O arquivo é enviado?',
        a: 'Não.',
      },
    ],
  },
  'add-border-to-video': {
    searchPhrase: 'Borda para vídeo online',
    title: 'Adicionar borda ao vídeo online grátis — moldura branca ou colorida',
    description:
      'Adicione uma borda a um vídeo online e grátis: branca, preta ou colorida, fina, média ou grossa, igual nos quatro lados e sem deformar a imagem. No navegador, sem upload.',
    heading: 'Adicionar borda',
    accent: 'ao vídeo',
    lede: 'Uma moldura limpa ao redor da imagem.',
    blurb: 'Uma borda colorida uniforme ao redor do vídeo, sem deformar a imagem.',
    featureList: [
      'Seis cores, três espessuras',
      'Moldura uniforme, sem deformar a imagem',
      'Mesmo tamanho e som',
      'Sem upload nem marca d’água',
    ],
    faq: [
      {
        q: 'O vídeo é enviado?',
        a: 'Não.',
      },
    ],
  },
  'auto-montage': {
    searchPhrase: 'Editar vídeo no ritmo da música automaticamente online',
    title: 'Editar vídeo no ritmo da música online grátis: clipes + música, sem upload',
    description:
      'Editor de vídeo automático online e grátis: solte até 10 clipes e uma música, e os melhores momentos são cortados nas batidas. O mesmo motor do app Life2Film, no seu navegador; nada é enviado.',
    heading: 'Montagem automática',
    accent: 'no ritmo',
    lede: 'Seus clipes e uma música. O motor assiste a cada clipe, encontra as batidas e coloca os melhores momentos nelas.',
    blurb: 'Clipes e uma música na entrada, os melhores momentos no ritmo na saída. O motor do Life2Film no navegador.',
    featureList: [
      'Até 10 clipes e uma música, 15 s, 30 s ou 1 min',
      'Cada clipe avaliado quadro a quadro: nitidez, exposição, cor, composição',
      'Os cortes caem nas batidas que o motor encontra na música',
      '9:16 ou 16:9 conforme seus clipes; sem upload e sem marca d’água',
    ],
    faq: [
      { q: 'Como ele escolhe os momentos?', a: 'Avalia cada clipe (nitidez, exposição, cor, composição, ruído), fica com os melhores trechos e os coloca nas batidas da sua música, do mesmo jeito que o app Life2Film no iPhone.' },
      { q: 'Meu vídeo é enviado?', a: 'Não. O motor é WebAssembly e roda nesta aba; os clipes e a música não saem do seu dispositivo.' },
      { q: 'Qual a diferença para adicionar música a um vídeo?', a: 'Adicionar música coloca uma faixa sob um vídeo já editado. Aqui a edição é feita sozinha: o motor escolhe quais momentos ficam e onde cada um começa, para que os cortes sigam a música.' },
      { q: 'Dá para fazer mais longo ou em 4K?', a: 'No navegador, até um minuto em 720p. O app Life2Film para iPhone e Mac faz filmes completos em 4K, com títulos e fotos.' },
    ],
  },
  'holiday-video-maker': {
    searchPhrase: 'Fazer vídeo de Natal com fotos e música grátis online',
    title: 'Vídeo de Natal com fotos e música grátis online | sem enviar nada',
    description:
      'Faça um vídeo de Natal grátis e online: adicione fotos e clipes, escolha uma música natalina ou a sua, escreva sua mensagem e baixe um MP4 cortado no ritmo da música. Funciona no seu navegador; nada é enviado e não há marca d’água.',
    heading: 'Vídeo de Natal',
    accent: 'com fotos e música',
    lede: 'Fotos e clipes de entrada, uma mensagem de Natal no ritmo da música de saída. Seus arquivos ficam no seu aparelho.',
    blurb: 'Fotos e clipes num vídeo de mensagem cortado no ritmo de uma música de Natal, com seu título na primeira cena.',
    featureList: [
      'Fotos e clipes juntos, na ordem que você escolher',
      'Cada corte cai numa batida da música',
      'Quatro músicas de Natal gravadas por nós, livres para postar em qualquer lugar, ou a sua própria',
      'Seu título na primeira cena e uma frase na última, com prévia enquanto você digita',
      '9:16 para Stories e WhatsApp, 16:9 para a TV, ou 1:1',
      'Nada enviado, sem marca d’água, sem cadastro',
    ],
    faq: [
      { q: 'Posso postar o vídeo com a música de vocês no Instagram, TikTok ou YouTube?', a: 'Sim. Jingle Bells, We Wish You a Merry Christmas, Deck the Halls e Noite Feliz são melodias em domínio público; os arranjos e as gravações são nossos, feitos com nossos próprios sintetizadores, e os liberamos sob CC0. Não precisa dar crédito e nenhuma plataforma vai reivindicá-los. Uma música da sua biblioteca é diferente: uma rede social pode silenciá-la.' },
      { q: 'Qual a duração do vídeo?', a: 'Cerca de 2,2 segundos por foto ou clipe; a primeira cena dura o dobro sob o título e a última um pouco mais sob a frase final: 10 fotos dão um vídeo de uns 26 segundos. Até 30 cenas; a música define o limite, então numa música curta entram as primeiras que couberem.' },
      { q: 'Onde ficam os cortes?', a: 'Nas batidas. A página encontra as batidas da música com o mesmo motor do app Life2Film e leva cada corte para a batida mais próxima. A sua própria música começa no primeiro drop, para o vídeo não se gastar na introdução.' },
      { q: 'O que aparece escrito no vídeo?', a: 'Feliz Natal até 26 de dezembro e Feliz Ano Novo com o ano que chega depois disso. As duas frases podem ser reescritas, em qualquer idioma.' },
      { q: 'Que parte de um clipe é usada?', a: 'O meio, onde um vídeo de celular costuma estar estável. Um clipe mais curto que a sua cena se repete. Os clipes entram sem o próprio som, sob a música.' },
      { q: 'Alguma coisa é enviada?', a: 'Não. Seu navegador decodifica as fotos e os clipes, desenha cada quadro e codifica o MP4. Só o nosso arquivo de música é baixado, uma vez, quando você faz o vídeo com ele.' },
    ],
  },
  'one-second-a-day-video-maker': {
    searchPhrase: 'Vídeo 1 segundo por dia grátis',
    title: 'Vídeo 1 segundo por dia grátis online | sem app, sem enviar nada',
    description:
      'Faça o vídeo de 1 segundo por dia grátis e sem instalar app: solte seus clipes e fotos, cada dia dá um segundo, na ordem, com a data na tela e o próprio som. Um mês ou o ano inteiro. Salva um MP4 no seu navegador; nada é enviado e não há marca d’água.',
    heading: '1 segundo por dia',
    accent: 'em vídeo',
    lede: 'Solte os clipes. Cada dia dá um segundo, com a data. Seus arquivos ficam no seu aparelho.',
    blurb: 'Um segundo de cada dia, na ordem, com a data na tela: solte os clipes e salve o filme.',
    featureList: [
      'Uma cena de cada dia, pela data dentro do arquivo; desmarque para manter todas',
      'O segundo do meio de cada clipe, com o próprio som',
      'A data em cada dia, ou sem datas',
      'Até 366 dias num só filme',
      'Uma música nossa ou a sua no lugar do som dos clipes',
      '9:16 para Reels e Stories, 16:9 para a TV ou o YouTube, ou 1:1',
      'Nada enviado, sem marca d’água, sem cadastro',
    ],
    faq: [
      { q: 'Preciso de um app para filmar um segundo por dia?', a: 'Não. Filme com a câmera do próprio celular, com qualquer duração, e deixe os clipes na galeria. Uma vez por mês, ou em 31 de dezembro, solte todos aqui: a página lê a data de cada arquivo e pega um segundo de cada dia.' },
      { q: 'Qual segundo do clipe ela usa?', a: 'O do meio, onde um vídeo de celular costuma estar estável. Se o momento está em outro ponto, corte o clipe antes no celular. A primeira cena dura dois segundos, para dar tempo de ler o título.' },
      { q: 'Tenho vários clipes do mesmo dia. O que acontece?', a: 'Entra o primeiro clipe do dia, ou a primeira foto quando não há clipe. Tire com o × e adicione o que preferir, ou desmarque «Uma cena de cada dia» e todos entram.' },
      { q: 'Pulei alguns dias. Tem problema?', a: 'Não. O filme passa de um dia que você tem para o seguinte, e a data na tela diz qual é. Uma foto cobre um dia sem clipe: ela se move devagar e fica sem som.' },
      { q: 'Quanto o filme pode durar?', a: 'Até 366 cenas, então um ano dá uns seis minutos. Com música, o filme acaba junto com ela: nas nossas cabem uns 45 a 65 dias, e com o som dos próprios clipes não há esse limite. Um filme longo demora no celular; deixe a aba aberta.' },
      { q: 'Alguma coisa é enviada?', a: 'Não. Seu navegador lê as datas, decodifica os clipes e as fotos, desenha cada quadro e codifica o MP4. Só a nossa música é baixada, uma vez, se você a escolher.' },
    ],
  },
  'year-recap-video-maker': {
    searchPhrase: 'Fazer vídeo de retrospectiva do ano com fotos e música grátis',
    title: 'Fazer vídeo de retrospectiva do ano grátis online | mês a mês, com música',
    description:
      'Faça o vídeo de retrospectiva do ano grátis e online: adicione as fotos e os clipes do ano, eles entram mês a mês, cada mês com o nome na tela e a mesma parte do vídeo, e os cortes caem na música. Salva um MP4 no seu navegador; nada é enviado e não há marca d’água.',
    heading: 'Vídeo de retrospectiva',
    accent: 'do ano',
    lede: 'Escolha um estilo, solte o ano e sai um vídeo cortado no ritmo da música. Seus arquivos ficam no seu aparelho.',
    blurb: 'Um ano de fotos e clipes, mês a mês, com o nome de cada mês na tela e cortado no ritmo da música.',
    featureList: [
      'Quatro estilos que se movem com as suas fotos antes de salvar: um dia qualquer, o mural do ano, um voo de 2026 a 2027 ou mês a mês',
      'Fotos e clipes na ordem da data em que foram feitos',
      'O nome de cada mês na primeira cena dele, ou sem legendas',
      'A mesma parte para cada mês: uma viagem não toma o vídeo inteiro',
      'Cada corte numa batida da música',
      'Três músicas nossas, livres para postar em qualquer lugar, ou a sua',
      '9:16 para Reels e Stories, 16:9 para a TV ou o YouTube, ou 1:1',
      'Nada enviado, sem marca d’água, sem cadastro',
    ],
    faq: [
      { q: 'Como a página sabe de que mês é uma foto?', a: 'Pela data dentro do arquivo. O celular grava essa data em cada foto (EXIF) e no cabeçalho de cada vídeo, e a página lê no seu navegador. Capturas de tela e imagens salvas de conversas quase nunca têm data: vão para o fim, e as setas movem.' },
      { q: 'As fotos HEIC do iPhone funcionam?', a: 'Sim, em qualquer navegador. O Safari abre HEIC sozinho; no Chrome, Edge e Firefox a página antes transforma cada foto em JPG no seu aparelho, um ou dois segundos por foto. O decodificador é o libheif, software livre sob LGPL, e só é baixado se você adicionar um HEIC.' },
      { q: 'Tenho mil fotos. Quais entram?', a: 'Em «Um dia qualquer», uma de cada mês, doze no total, do meio do mês. Em «Mês a mês», até 30 cenas, cerca de um minuto, divididas por igual; um mês com poucas fotos passa a parte dele para os outros. A página não julga qual foto é melhor: traga as favoritas, não todas. «O mural do ano» leva até 36 fotos; «2026 → 2027» voa entre 30 no máximo, e a última da lista é o fundo.' },
      { q: 'Posso fazer a retrospectiva de um mês só, ou do ano passado?', a: 'Sim. O título traz o ano da maioria dos seus arquivos, e você pode mudar. Se todos forem do mesmo mês, «Um dia qualquer» escreve a data em cada cena e «Mês a mês» mostra só o seu título e a frase final.' },
      { q: 'Posso postar o vídeo no Instagram, TikTok ou YouTube?', a: 'Sim. Open Road, Coastline e Last Train Home foram compostas e gravadas por nós, com nossos próprios sintetizadores, e liberadas sob CC0: não precisa dar crédito. Uma música da sua biblioteca é diferente: uma rede social pode silenciá-la.' },
      { q: 'Alguma coisa é enviada?', a: 'Não. Seu navegador lê as datas, decodifica as fotos e os clipes, desenha cada quadro e codifica o MP4. Só o nosso arquivo de música é baixado, uma vez, quando você faz o vídeo com ele.' },
    ],
  },
  'travel-map-video': {
    searchPhrase: 'Criar mapa animado de viagem grátis',
    title: 'Criar mapa animado de viagem grátis | sua rota em vídeo, sem enviar nada',
    description: 'Crie um mapa animado da sua viagem grátis e online: digite as cidades ou solte as fotos, e a rota se desenha sozinha com avião, nomes e distância. Salve um MP4 para Reels ou YouTube, sem cadastro e sem marca d’água.',
    heading: 'Mapa animado',
    accent: 'de viagem em vídeo',
    lede: 'Digite as cidades ou solte as fotos da viagem. A rota se desenha sozinha e você salva o vídeo.',
    blurb: 'Sua rota se desenha num mapa, cidade a cidade, com avião, nomes e distância. Salva em MP4.',
    featureList: [
      'Digite uma cidade ou cole a lista inteira, até 15 lugares',
      'Ou solte as fotos: a rota sai dos lugares e das datas delas, com uma foto em cada parada',
      'Avião nos trechos longos, linha nos curtos, ou um só na viagem toda',
      'Mapa de noite, de dia ou de papel antigo',
      'A distância aparece na tela, em quilômetros ou milhas',
      '9:16 para Reels e Shorts, 16:9 para o YouTube, ou 1:1',
      'Três faixas nossas, livres para publicar, ou sem música',
      'Nada enviado, sem marca d’água, sem cadastro',
    ],
    faq: [
      { q: 'Como ele descobre a rota pelas fotos?', a: 'A foto de um celular costuma guardar o lugar e a hora em que foi tirada. A página lê os dois no seu navegador, põe as fotos em ordem e cria uma parada quando a próxima está a mais de 30 km. Uma foto de cada parada aparece sobre o ponto.' },
      { q: 'Ele diz que minhas fotos não têm lugar. Por quê?', a: 'WhatsApp, Instagram e a maioria dos mensageiros apagam essa informação; o seletor de fotos do Android também, e o do iPhone quando Localização está desligada em Opções. Os originais copiados para o computador a mantêm. Ou digite as cidades: leva segundos.' },
      { q: 'Minha cidade não está na lista. O que faço?', a: 'O mapa conhece 7342 cidades. Adicione a mais próxima e troque o nome na lista: o ponto fica ali, e a etiqueta mostra o que você escreveu.' },
      { q: 'A linha segue as estradas de verdade?', a: 'Não. Ela desenha uma curva de parada em parada, e a distância é a linha reta sobre o globo, então de carro se anda mais do que isso. Numa viagem de estrada, adicione as cidades por onde passou.' },
      { q: 'Tem marca d’água? Posso publicar?', a: 'Não tem, e você pode publicar onde quiser. Os dados do mapa são do Natural Earth, em domínio público, e a música é nossa e de uso livre.' },
      { q: 'Alguém fica sabendo por onde andei?', a: 'Não. O mapa e a lista de cidades são dois arquivos que o navegador baixa uma vez. As fotos, as cidades e o vídeo ficam no seu aparelho.' },
    ],
  },
};
