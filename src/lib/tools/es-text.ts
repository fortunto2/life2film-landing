import type { ToolTranslations } from '../tools-i18n';

/** Speech, text, recording and sound tools (20 Nov 2026), apart so es.ts stays under 1000 lines. */
export const esText: ToolTranslations = {
  'auto-subtitles': {
    searchPhrase: 'Generador de subtítulos automáticos online',
    title: 'Subtítulos automáticos online gratis — video a SRT con Whisper',
    description:
      'Crea subtítulos de un video automáticamente, online y gratis: Whisper funciona en tu navegador y escribe SRT o VTT con tiempos, en 99 idiomas. El video no se sube; el modelo se descarga una vez.',
    heading: 'Subtítulos',
    accent: 'automáticos',
    lede: 'Convierte la voz en subtítulos con tiempos sin enviar el video a ninguna parte.',
    blurb: 'Voz a SRT o VTT en el navegador con Whisper, y luego incrustarlos con un clic.',
    featureList: [
      'Whisper base (rápido) o small (más preciso) en la pestaña',
      'Voz en 15 idiomas, a elegir en la lista',
      'SRT y WebVTT con tiempos y líneas legibles',
      'El video no se sube; el modelo se descarga una vez',
    ],
    faq: [
      {
        q: '¿Qué tan preciso es?',
        a: 'Es Whisper en tamaños pequeños: la voz clara sale casi limpia; ruido, voces superpuestas y nombres necesitan revisión.',
      },
      {
        q: '¿Se sube mi video?',
        a: 'No. Solo los archivos del modelo vienen de internet (Hugging Face); el sonido se transcribe en tu equipo.',
      },
    ],
  },
  'add-text-to-video': {
    searchPhrase: 'Añadir texto a un video online',
    title: 'Añadir texto a un video online gratis — rótulo, sin subir',
    description:
      'Añade texto a un video online gratis: escribe el rótulo, elige tamaño y arriba o abajo, y obtén un MP4 con el texto en la imagen, blanco con borde oscuro. En tu navegador, sin subir nada.',
    heading: 'Añadir texto al',
    accent: 'video',
    lede: 'Escribe un rótulo y aparecerá en la imagen. El video se queda en tu dispositivo.',
    blurb: 'Un rótulo en el video, arriba o abajo, legible sobre cualquier fondo.',
    featureList: [
      'Un rótulo para todo el video, hasta 200 caracteres',
      'Blanco con borde oscuro, legible en cualquier fondo',
      'Tres tamaños, arriba o abajo',
      'Todo en el navegador: sin subidas',
    ],
    faq: [
      {
        q: '¿Se sube mi video?',
        a: 'No. Tu navegador dibuja cada fotograma y codifica el resultado.',
      },
    ],
  },
  'voice-recorder': {
    searchPhrase: 'Grabadora de voz online',
    title: 'Grabadora de voz online gratis — graba audio en MP3 sin registro',
    description:
      'Graba tu voz online gratis: pulsa grabar, habla, detén y el navegador guarda un MP3 o WAV. Sin registro ni límite de tiempo; nada se sube.',
    heading: 'Grabadora de voz',
    accent: 'online',
    lede: 'Pulsa grabar, habla y obtén un MP3. El sonido no sale de tu equipo.',
    blurb: 'Graba tu voz del micrófono y guárdala en MP3 o WAV.',
    featureList: [
      'MP3 (192 kbps) o WAV',
      'Medidor de nivel, rojo si satura',
      'Sonido sin supresión de ruido ni ganancia automática',
      'Sin registro, sin límite, sin subidas',
    ],
    faq: [
      {
        q: '¿Se sube la grabación?',
        a: 'No. El navegador graba el micrófono y codifica el MP3; el archivo va directo a tus descargas.',
      },
      {
        q: 'El navegador no obtiene el micrófono.',
        a: 'Haz clic en el icono del candado en la barra de direcciones y permite el micrófono para este sitio.',
      },
    ],
  },
  'webcam-recorder': {
    searchPhrase: 'Grabar con la webcam online',
    title: 'Grabar video con la webcam online gratis — sin subir ni marca de agua',
    description:
      'Graba video con tu webcam online gratis: enciende la cámara, pulsa grabar, detén y el navegador guarda el video con sonido (MP4 o WebM). Sin registro, marca de agua ni límite; nada se sube.',
    heading: 'Grabar con la',
    accent: 'webcam',
    lede: 'Te ves, pulsas grabar y guardas el archivo. Nada sale de tu equipo.',
    blurb: 'Grábate con la webcam y guarda el video con sonido.',
    featureList: [
      'Cámara y micrófono, 480p, 720p o 1080p',
      'MP4 en Safari y Chrome reciente, WebM en otros',
      'Vista previa en espejo; el archivo se guarda sin espejo',
      'Sin registro, sin marca de agua, sin subidas',
    ],
    faq: [
      {
        q: '¿Se sube el video?',
        a: 'No. El navegador graba la cámara en memoria y guarda el archivo en tus descargas.',
      },
    ],
  },
  'change-key': {
    searchPhrase: 'Cambiar el tono de una canción online',
    title: 'Cambiar el tono de una canción online gratis — sin cambiar el tempo',
    description:
      'Cambia el tono de una canción online y gratis: súbelo o bájalo hasta 12 semitonos sin cambiar el tempo y guarda MP3 o WAV. Para cantar en tu registro o tocar encima. En tu navegador, sin subir el archivo.',
    heading: 'Cambiar el tono de',
    accent: 'una canción',
    lede: 'Arriba o abajo por semitonos, mismo tempo. La canción se queda en tu dispositivo.',
    blurb: 'Sube o baja una canción por semitonos sin cambiar el tempo.',
    featureList: [
      'De −12 a +12 semitonos',
      'Tempo y duración sin cambios',
      'MP3 o WAV, escucha en la página',
      'Nada se sube',
    ],
    faq: [
      {
        q: '¿Cuántos semitonos necesito?',
        a: 'Un semitono por paso: de Do a Re es +2. Encuentra el tono actual con el Detector de tonalidad (/es/tools/key-finder/).',
      },
      {
        q: '¿Se sube el archivo?',
        a: 'No. Tu navegador decodifica, cambia y codifica la canción.',
      },
    ],
  },
  'add-logo-to-video': {
    searchPhrase: 'Añadir logo a un video online',
    title: 'Añadir logo o marca de agua a un video online gratis — sin subir',
    description:
      'Añade tu logo o una marca de agua a un video online y gratis: elige un PNG (con transparencia), JPG o SVG, una esquina, tamaño y opacidad, y obtén un MP4. En tu navegador, sin subir nada.',
    heading: 'Añadir logo al',
    accent: 'video',
    lede: 'Tu logo en la esquina de cada fotograma. El video se queda en tu dispositivo.',
    blurb: 'Tu logo o marca de agua en una esquina del video.',
    featureList: [
      'PNG con transparencia, JPG, WebP o SVG',
      'Cuatro esquinas o el centro',
      'Tamaño y opacidad ajustables',
      'Sin subidas ni marca de agua nuestra',
    ],
    faq: [
      {
        q: '¿Se verá el fondo de mi logo?',
        a: 'No si es PNG o SVG con transparencia. Un JPG no tiene transparencia.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No. El navegador dibuja el logo en cada fotograma.',
      },
    ],
  },
  'sped-up-slowed-reverb': {
    searchPhrase: 'Canción sped up y slowed + reverb online',
    title: 'Sped up y slowed + reverb online gratis — acelerar o ralentizar canciones sin subir',
    description:
      'Crea la versión sped up o slowed + reverb de una canción online y gratis: presets de un clic, velocidad de 0,5× a 2×, reverb y opción de mantener el tono. MP3 o WAV. En tu navegador, sin subir la canción.',
    heading: 'Sped up y',
    accent: 'slowed + reverb',
    lede: 'Las versiones de TikTok de una canción, hechas en tu dispositivo.',
    blurb: 'Versión sped up o slowed + reverb de una canción.',
    featureList: [
      'Presets: sped up 1,25×, slowed 0,8× con reverb',
      'Cualquier velocidad de 0,5× a 2×',
      'Como un tocadiscos o manteniendo el tono',
      'MP3 o WAV, sin subidas',
    ],
    faq: [
      {
        q: '¿Por qué suena más agudo?',
        a: 'Así suena el sped up: el tono sube con el tempo. Marca «Mantener el tono» para cambiar solo el tempo.',
      },
      {
        q: '¿Se sube la canción?',
        a: 'No. Tu navegador la procesa.',
      },
    ],
  },
  'remove-background-noise': {
    searchPhrase: 'Quitar ruido de fondo del audio online',
    title: 'Quitar ruido de fondo de audio y video online gratis — sin subir',
    description:
      'Quita el ruido de fondo de una grabación de voz o un video online y gratis: ventilador, zumbido, viento y tráfico se limpian de la voz con RNNoise, una red neuronal para voz que funciona en tu navegador. El video conserva la imagen; nada se sube.',
    heading: 'Quitar el ruido',
    accent: 'de fondo',
    lede: 'Limpia el ruido de la voz. El archivo se queda en tu dispositivo.',
    blurb: 'Quita zumbidos, viento y ruido de sala de la voz.',
    featureList: [
      'RNNoise (Xiph), supresor de ruido neuronal para voz',
      'Funciona con videos y grabaciones',
      'Control de intensidad',
      'Nada se sube',
    ],
    faq: [
      {
        q: '¿Qué ruido quita?',
        a: 'Ruido constante alrededor de la voz: ventiladores, aire acondicionado, zumbido, viento, tráfico. No es para música.',
      },
      {
        q: '¿Se sube mi archivo?',
        a: 'No. La red funciona en tu navegador con WebAssembly.',
      },
    ],
  },
  'audio-to-video': {
    searchPhrase: 'Convertir audio a video online',
    title: 'Audio a video online gratis — MP3 a MP4 con imagen para YouTube',
    description:
      'Convierte audio en video online y gratis: un MP3, M4A o WAV más una portada se convierten en un MP4 para YouTube, Shorts o Reels, con barras de nivel opcionales. En tu navegador, sin subir nada.',
    heading: 'Audio a',
    accent: 'video',
    lede: 'Una canción, un podcast o una nota de voz, listos para YouTube.',
    blurb: 'MP3 a MP4 para YouTube: portada, tu sonido y barras que se mueven con él.',
    featureList: [
      'Portada sobre una copia desenfocada, o fondo oscuro',
      'Barras de nivel animadas (opcional)',
      '16:9, 1:1 o 9:16',
      'Nada se sube',
    ],
    faq: [
      {
        q: '¿Por qué no puedo subir un MP3 a YouTube?',
        a: 'YouTube solo acepta video. Esto envuelve el sonido en un MP4 con imagen.',
      },
      {
        q: '¿Se sube mi archivo?',
        a: 'No. Tu navegador crea el video.',
      },
    ],
  },
  'blur-background-video': {
    searchPhrase: 'Video vertical con fondo desenfocado',
    title: 'Hacer un video vertical con fondo desenfocado online gratis — 9:16 sin recortar',
    description:
      'Convierte un video horizontal en 9:16 para Reels, TikTok y Shorts (o 4:5, 1:1) sin recortar: todo el encuadre queda en el centro y una copia desenfocada llena las bandas. Online, gratis, en tu navegador; sin subir nada.',
    heading: 'Video vertical con',
    accent: 'fondo desenfocado',
    lede: 'Nada recortado, sin barras negras.',
    blurb: 'Pasa un video horizontal a vertical sin recortar: un fondo desenfocado llena el resto.',
    featureList: [
      '9:16, 4:5, 1:1 o 16:9',
      'Todo el encuadre, centrado',
      'Bandas con una copia desenfocada',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿En qué se diferencia de recortar?',
        a: 'Recortar corta los lados. Esto conserva todo y llena el espacio con desenfoque.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No. Tu navegador lo procesa.',
      },
    ],
  },
  'video-filters': {
    searchPhrase: 'Filtros de video online',
    title: 'Filtros de video online gratis — aclarar un video oscuro, blanco y negro',
    description:
      'Aplica filtros a un video online y gratis: aclara un video oscuro, pásalo a blanco y negro, vivo, cálido, frío o vintage, o ajusta brillo, contraste, saturación y calidez con vista previa en vivo. En tu navegador, sin subir nada.',
    heading: 'Filtros de',
    accent: 'video',
    lede: 'Mira el resultado en tu clip antes de guardar.',
    blurb: 'Aclarar un video oscuro, blanco y negro, más cálido o vivo, con vista previa.',
    featureList: [
      'Presets: aclarar, blanco y negro, vivo, cálido, frío, vintage',
      'Brillo, contraste, saturación y calidez',
      'Vista previa en vivo',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Cómo aclaro un video muy oscuro?',
        a: 'Pulsa «Aclarar» y sube el brillo hasta que se vean las caras.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No. Tu navegador aplica el filtro.',
      },
    ],
  },
  'split-screen-video': {
    searchPhrase: 'Dos videos en una pantalla online',
    title: 'Pantalla dividida online gratis — dos videos lado a lado, sin subir',
    description:
      'Pon dos videos en un mismo cuadro online y gratis: lado a lado (16:9) o uno sobre otro (9:16 para Reels y TikTok), sincronizados, con el sonido de uno o ambos. En tu navegador, sin subir nada.',
    heading: 'Pantalla',
    accent: 'dividida',
    lede: 'Dos clips, un cuadro, sincronizados.',
    blurb: 'Dos videos lado a lado o uno sobre otro, a la vez.',
    featureList: [
      'Lado a lado (1920x1080) o apilados (1080x1920)',
      'Cada clip llena su mitad sin deformarse',
      'Sonido del primero, el segundo o ambos',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Y si tienen distinta duración?',
        a: 'El resultado dura lo que el más corto.',
      },
      {
        q: '¿Se suben los videos?',
        a: 'No. Tu navegador los procesa.',
      },
    ],
  },
  'tiktok-captions': {
    searchPhrase: 'Subtítulos estilo TikTok',
    title: 'Subtítulos estilo TikTok online gratis — subtítulos grandes palabra a palabra',
    description:
      'Añade subtítulos estilo TikTok y Reels a un video automáticamente, online y gratis: Whisper escucha la voz en tu navegador e incrusta subtítulos grandes en negrita, de 1 a 4 palabras, en el centro. Sin subir, sin marca de agua.',
    heading: 'Subtítulos',
    accent: 'estilo TikTok',
    lede: 'De la voz a subtítulos grandes en un paso.',
    blurb: 'Subtítulos grandes de pocas palabras en el centro, desde la voz.',
    featureList: [
      'Tiempos por palabra con Whisper, 1–4 palabras',
      'Blanco en negrita con contorno, centrado',
      'Voz en 15 idiomas, a elegir en la lista',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Puedo corregir una palabra?',
        a: 'Aquí no. Para controlar, crea un SRT con Subtítulos automáticos, corrígelo y grábalo con Añadir subtítulos al video.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No. Todo funciona en tu navegador.',
      },
    ],
  },
  'fade-video': {
    searchPhrase: 'Fundido de entrada y salida online',
    title: 'Fundido de video online gratis — aparecer y desvanecer a negro',
    description:
      'Añade un fundido desde negro y a negro a un video online y gratis, con el sonido. De 0,5 a 3 s en cada extremo. En tu navegador, sin subir.',
    heading: 'Fundido de entrada y salida',
    accent: 'de video',
    lede: 'Un inicio suave y un final limpio.',
    blurb: 'Fundido desde negro y a negro, con el sonido.',
    featureList: [
      'Fundido de 0,5 a 3 s en cada extremo',
      'El sonido se desvanece con la imagen',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿El sonido también?',
        a: 'Sí, en los mismos segundos.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No. Tu navegador lo procesa.',
      },
    ],
  },
  'resize-video': {
    searchPhrase: 'Cambiar la resolución de un video online',
    title: 'Cambiar tamaño de video online gratis — 4K a 1080p, 720p, sin subir',
    description:
      'Cambia la resolución de un video online y gratis: 4K a 1080p, 1080p a 720p, 480p o 360p, o un clip pequeño hasta 720p y 1080p, con su forma. En tu navegador, sin subir.',
    heading: 'Cambiar tamaño',
    accent: 'de video',
    lede: 'Menor o mayor resolución en un paso.',
    blurb: 'Cambia la resolución: 4K a 1080p, 1080p a 720p…',
    featureList: [
      'De 2160p a 360p',
      'Vertical u horizontal, forma conservada',
      'Amplía videos pequeños hasta 4 veces: más píxeles, no más detalle',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Puedo aumentar la resolución de un video pequeño?',
        a: 'Sí: de 360p o 480p a 720p o 1080p, hasta cuatro veces el lado largo. Cabe en un cuadro mayor o cumple un mínimo de subida, pero no se ve más nítido: se añaden píxeles, no detalle.',
      },
      {
        q: '¿Qué es 720p en vertical?',
        a: '720x1280: se elige el lado largo.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No. Tu navegador lo procesa.',
      },
    ],
  },
  'remove-silence-from-video': {
    searchPhrase: 'Quitar silencios de un video online',
    title: 'Quitar silencios de video online gratis — jump cuts automáticos',
    description:
      'Corta las pausas de un video hablado automáticamente, online y gratis: elige qué es silencio y qué pausa cortar, y obtén un MP4 más ágil. En tu navegador, sin subir.',
    heading: 'Quitar silencios',
    accent: 'del video',
    lede: 'Jump cuts automáticos para videos hablados.',
    blurb: 'Corta las pausas de un video hablado (jump cut).',
    featureList: [
      'Umbral de -50 a -30 dB',
      'Corta pausas de más de 0,3–1,2 s',
      'Uniones sin clics',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: 'Corta mis palabras.',
        a: 'Baja el umbral a -45 o -50 dB.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No. Todo ocurre en tu navegador.',
      },
    ],
  },
  'boomerang-video': {
    searchPhrase: 'Boomerang con un video online',
    title: 'Crear boomerang online gratis — de cualquier video, sin subir',
    description:
      'Crea un boomerang de cualquier video online y gratis: 6 segundos desde donde elijas, hacia adelante y atrás, de 1 a 5 veces, a 1x–2x. En tu navegador, sin subir.',
    heading: 'Crear',
    accent: 'boomerang',
    lede: 'Adelante, atrás, otra vez.',
    blurb: 'Convierte un clip corto en boomerang.',
    featureList: [
      'Adelante y atrás sin pausa',
      '1 a 5 repeticiones, 1x a 2x',
      'Cualquier tramo de 6 segundos',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Por qué sin sonido?',
        a: 'El sonido al revés es ruido; los boomerangs son mudos.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No.',
      },
    ],
  },
  'video-progress-bar': {
    searchPhrase: 'Barra de progreso en un video online',
    title: 'Añadir barra de progreso a un video online gratis — para Shorts, Reels y TikTok',
    description:
      'Añade una barra de progreso a un video online y gratis: una barra fina arriba o abajo que se llena mientras se reproduce, en cinco colores. En tu navegador, sin subir.',
    heading: 'Barra de progreso',
    accent: 'para video',
    lede: 'Muestra cuánto falta.',
    blurb: 'Una barra fina en el borde que se llena con el video.',
    featureList: [
      'Se llena de izquierda a derecha',
      'Arriba o abajo, cinco colores',
      'Sonido y tamaño conservados',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Se sube el video?',
        a: 'No. Tu navegador lo procesa.',
      },
    ],
  },
  'cut-part-of-video': {
    searchPhrase: 'Quitar una parte de un video online',
    title: 'Quitar una parte de un video online gratis — cortar el medio',
    description:
      'Corta una sección del medio de un video online y gratis: marca inicio y fin mientras lo ves, y lo de antes y después se une. En tu navegador, sin subir.',
    heading: 'Quitar una parte',
    accent: 'del video',
    lede: 'Marca lo que sobra; el resto se une.',
    blurb: 'Quita una sección del medio de un video.',
    featureList: [
      'Marca inicio y fin mientras miras',
      'Unión precisa al fotograma',
      'Sonido cortado con la imagen',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Diferencia con recortar?',
        a: 'Recortar conserva una parte; esto quita una parte y conserva los extremos.',
      },
      {
        q: '¿Se sube el video?',
        a: 'No.',
      },
    ],
  },
  'video-collage': {
    searchPhrase: 'Collage de videos online',
    title: 'Collage de videos online gratis — 2 a 4 videos en un cuadro, sin subir',
    description:
      'Crea un collage de videos online y gratis: de dos a cuatro clips en un cuadro 16:9, en cuadrícula, a la vez, con el sonido del primero. En tu navegador, sin subir.',
    heading: 'Collage',
    accent: 'de videos',
    lede: 'Varios momentos en un cuadro.',
    blurb: 'De dos a cuatro videos en cuadrícula, a la vez.',
    featureList: [
      '2, 3 o 4 clips en 1920x1080',
      'Cada clip llena su celda sin deformarse',
      'Sonido del primero',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Se suben los videos?',
        a: 'No. Tu navegador los procesa.',
      },
    ],
  },
  'normalize-audio': {
    searchPhrase: 'Normalizar audio online',
    title: 'Normalizar audio online gratis — más alto sin saturar, MP3 o WAV',
    description:
      'Normaliza un archivo de audio online y gratis: a volumen estándar (-16 dB) o lo más alto posible sin saturar, en MP3 o WAV. En tu navegador, sin subir.',
    heading: 'Normalizar',
    accent: 'audio',
    lede: 'Un nivel para cada grabación.',
    blurb: 'Lleva una grabación a volumen estándar o al máximo sin saturar.',
    featureList: [
      '-16 dB RMS o pico a -1 dB',
      'Nunca satura',
      'MP3 o WAV',
      'Sin subidas',
    ],
    faq: [
      {
        q: '¿Se sube el archivo?',
        a: 'No.',
      },
    ],
  },
  'add-border-to-video': {
    searchPhrase: 'Borde para video online',
    title: 'Añadir borde a un video online gratis — marco blanco o de color',
    description:
      'Añade un borde a un video online y gratis: blanco, negro o de color, fino, medio o grueso, igual por los cuatro lados y sin deformar la imagen. En tu navegador, sin subir.',
    heading: 'Añadir borde',
    accent: 'al video',
    lede: 'Un marco limpio alrededor de la imagen.',
    blurb: 'Un borde de color uniforme alrededor del video, sin deformar la imagen.',
    featureList: [
      'Seis colores, tres grosores',
      'Marco uniforme, sin deformar la imagen',
      'Mismo tamaño y sonido',
      'Sin subidas ni marca de agua',
    ],
    faq: [
      {
        q: '¿Se sube el video?',
        a: 'No.',
      },
    ],
  },
  'auto-montage': {
    searchPhrase: 'Editar video al ritmo de la música automáticamente online',
    title: 'Editar video al ritmo de la música online gratis: clips + canción, sin subir nada',
    description:
      'Editor de video automático online y gratis: suelta hasta 10 clips y una canción, y los mejores momentos quedan cortados sobre los beats de la música. El mismo motor que la app Life2Film, en tu navegador; no se sube nada.',
    heading: 'Montaje automático',
    accent: 'al ritmo',
    lede: 'Tus clips y una canción. El motor mira cada clip, encuentra los beats y pone los mejores momentos sobre ellos.',
    blurb: 'Clips y una canción de entrada, los mejores momentos al ritmo de salida. El motor de Life2Film en tu navegador.',
    featureList: [
      'Hasta 10 clips y una canción, 15 s, 30 s o 1 min',
      'Cada clip se puntúa fotograma a fotograma: nitidez, exposición, color, composición',
      'Los cortes caen en los beats que el motor encuentra en la canción',
      '9:16 o 16:9 según tus clips; sin subir nada y sin marca de agua',
    ],
    faq: [
      { q: '¿Cómo elige los momentos?', a: 'Puntúa cada clip (nitidez, exposición, color, composición, ruido), se queda con los mejores tramos y los coloca sobre los beats de tu canción, igual que la app Life2Film en el iPhone.' },
      { q: '¿Se sube mi video?', a: 'No. El motor es WebAssembly y funciona en esta pestaña; los clips y la canción no salen de tu dispositivo.' },
      { q: '¿En qué se diferencia de añadir música a un video?', a: 'Añadir música pone una pista bajo un video ya montado. Aquí el montaje se hace solo: el motor elige qué momentos quedan y dónde empieza cada uno, para que los cortes sigan la música.' },
      { q: '¿Puedo hacerlo más largo o en 4K?', a: 'En el navegador, hasta un minuto en 720p. La app Life2Film para iPhone y Mac hace películas completas en 4K, con títulos y fotos.' },
    ],
  },
  'holiday-video-maker': {
    searchPhrase: 'Hacer un video de Navidad con fotos y música gratis online',
    title: 'Video de Navidad con fotos y música gratis online | sin subir nada',
    description:
      'Crea un video de Navidad gratis y online: añade fotos y clips, elige un villancico o tu propia canción, escribe tu felicitación y descarga un MP4 cortado al ritmo de la música. Funciona en tu navegador; no se sube nada y no hay marca de agua.',
    heading: 'Video de Navidad',
    accent: 'con fotos y música',
    lede: 'Fotos y clips de entrada, una felicitación al ritmo de la música de salida. Tus archivos no salen de tu dispositivo.',
    blurb: 'Fotos y clips en un video de felicitación cortado al ritmo de un villancico, con tu título en la primera toma.',
    featureList: [
      'Fotos y clips juntos, en el orden que elijas',
      'Cada corte cae en un beat de la canción',
      'Cuatro villancicos grabados por nosotros, libres para publicar en cualquier sitio, o tu propia canción',
      'Tu título en la primera toma y una línea en la última, con vista previa mientras escribes',
      '9:16 para Stories y WhatsApp, 16:9 para la tele, o 1:1',
      'Sin subir nada, sin marca de agua, sin registro',
    ],
    faq: [
      { q: '¿Puedo publicar el video con vuestra música en Instagram, TikTok o YouTube?', a: 'Sí. Jingle Bells, We Wish You a Merry Christmas, Deck the Halls y Noche de paz son melodías de dominio público; los arreglos y las grabaciones son nuestros, hechos con nuestros propios sintetizadores, y los publicamos bajo CC0. No hace falta citar a nadie y ninguna plataforma los reclamará. Una canción de tu biblioteca es otra cosa: una red social puede silenciarla.' },
      { q: '¿Cuánto dura el video?', a: 'Unos 2,2 segundos por foto o clip; la primera toma dura el doble bajo el título y la última un poco más bajo la línea final: 10 fotos dan un video de unos 26 segundos. Hasta 30 tomas; la canción marca el límite, así que en una canción corta entran las primeras que caben.' },
      { q: '¿Dónde van los cortes?', a: 'En los beats. La página encuentra los beats de la canción con el mismo motor que la app Life2Film y lleva cada corte al beat más cercano. Tu propia canción empieza en su primer drop, para que el video no se gaste en la intro.' },
      { q: '¿Qué dice el video?', a: 'Feliz Navidad hasta el 26 de diciembre y Feliz Año Nuevo con el año que llega después. Las dos líneas se pueden reescribir, en cualquier idioma.' },
      { q: '¿Qué parte de un clip se usa?', a: 'La del medio, donde un video del móvil suele estar estable. Un clip más corto que su toma se repite. Los clips suenan sin su audio, bajo la canción.' },
      { q: '¿Se sube algo?', a: 'No. Tu navegador decodifica las fotos y los clips, dibuja cada fotograma y codifica el MP4. Solo se descarga nuestro archivo de música, una vez, cuando haces el video con él.' },
    ],
  },
  'year-recap-video-maker': {
    searchPhrase: 'Hacer un video resumen del año con fotos y música gratis',
    title: 'Hacer un video resumen del año gratis online | mes a mes, con música',
    description:
      'Haz el video resumen del año gratis y online: añade las fotos y los clips del año, se ordenan mes a mes, cada mes lleva su nombre y la misma parte del video, y los cortes caen en la música. Guarda un MP4 en tu navegador; no se sube nada y no hay marca de agua.',
    heading: 'Video resumen',
    accent: 'del año',
    lede: 'Elige un estilo, suelta el año y sale un video cortado con la música. Tus archivos no salen de tu dispositivo.',
    blurb: 'Un año de fotos y clips, mes a mes, con el nombre de cada mes en pantalla y cortado con la música.',
    featureList: [
      'Cuatro estilos que se mueven con tus fotos antes de guardar: un día cualquiera, el muro del año, un vuelo de 2026 a 2027 o mes a mes',
      'Fotos y clips ordenados por la fecha en que se tomaron',
      'El nombre de cada mes en su primera toma, o sin rótulos',
      'La misma parte para cada mes: unas vacaciones no se quedan con todo el video',
      'Cada corte en un beat de la canción',
      'Tres canciones nuestras, libres para publicar en cualquier sitio, o la tuya',
      '9:16 para Reels e historias, 16:9 para la tele o YouTube, o 1:1',
      'Sin subir nada, sin marca de agua, sin registro',
    ],
    faq: [
      { q: '¿Cómo sabe de qué mes es una foto?', a: 'Por la fecha que hay dentro del archivo. El teléfono la escribe en cada foto (EXIF) y en la cabecera de cada video, y la página la lee en tu navegador. Las capturas de pantalla y las imágenes guardadas de un chat no suelen tenerla: van al final y las flechas las mueven.' },
      { q: '¿Funcionan las fotos HEIC del iPhone?', a: 'Sí, en cualquier navegador. Safari abre HEIC por sí mismo; en Chrome, Edge y Firefox la página convierte antes cada foto en JPG en tu dispositivo, uno o dos segundos por foto. El decodificador es libheif, software libre bajo LGPL, y solo se descarga si añades un HEIC.' },
      { q: 'Tengo mil fotos. ¿Cuáles entran?', a: 'En «Un día cualquiera», una de cada mes, doce en total, de la mitad del mes. En «Mes a mes», hasta 30 tomas, cerca de un minuto, repartidas por igual; un mes con pocas fotos cede su parte a los demás. La página no juzga qué foto es mejor: trae tus favoritas, no todas. «El muro del año» cuelga hasta 36 fotos; «2026 → 2027» vuela entre 30 como máximo, y la última de la lista es el fondo.' },
      { q: '¿Puedo hacer el resumen de un solo mes o del año pasado?', a: 'Sí. El título lleva el año del que vienen la mayoría de tus archivos, y puedes cambiarlo. Si todos son del mismo mes, «Un día cualquiera» escribe la fecha en cada toma y «Mes a mes» muestra solo tu título y la línea final.' },
      { q: '¿Puedo publicar el video en Instagram, TikTok o YouTube?', a: 'Sí. Open Road, Coastline y Last Train Home las compusimos y grabamos nosotros con nuestros propios sintetizadores y las publicamos bajo CC0: no hace falta citar a nadie. Una canción de tu biblioteca es otra cosa: una red social puede silenciarla.' },
      { q: '¿Se sube algo?', a: 'No. Tu navegador lee las fechas, decodifica las fotos y los clips, dibuja cada fotograma y codifica el MP4. Solo se descarga nuestro archivo de música, una vez, cuando haces el video con él.' },
    ],
  },
  'travel-map-video': {
    searchPhrase: 'Mapa animado de viaje en video gratis',
    title: 'Mapa animado de viaje en video gratis | tu ruta, sin subir nada',
    description: 'Crea un mapa animado de tu viaje gratis y online: escribe las ciudades o suelta las fotos, y la ruta se dibuja sola con un avión, los nombres y la distancia. Guarda un MP4 para Reels o YouTube, sin registro ni marca de agua.',
    heading: 'Mapa animado',
    accent: 'de viaje en video',
    lede: 'Escribe las ciudades o suelta las fotos del viaje. La ruta se dibuja sola y guardas el video.',
    blurb: 'Tu ruta se dibuja sola en un mapa, ciudad a ciudad, con avión, nombres y distancia. Se guarda en MP4.',
    featureList: [
      'Escribe una ciudad o pega la lista entera, hasta 15 lugares',
      'O suelta las fotos: la ruta sale de sus lugares y fechas, con una foto en cada parada',
      'Avión en los tramos largos, línea en los cortos, o uno solo en todo el viaje',
      'Mapa de noche, de día o de papel antiguo',
      'La distancia se cuenta en pantalla, en kilómetros o millas',
      '9:16 para Reels y Shorts, 16:9 para YouTube, o 1:1',
      'Tres pistas nuestras, libres para publicar, o sin música',
      'Nada se sube, sin marca de agua ni registro',
    ],
    faq: [
      { q: '¿Cómo saca la ruta de mis fotos?', a: 'La foto de un teléfono suele llevar dentro el lugar y la hora. La página lee ambos en tu navegador, ordena las fotos y crea una parada cuando la siguiente está a más de 30 km. Una foto de cada parada aparece sobre su punto.' },
      { q: 'Dice que mis fotos no tienen lugar. ¿Por qué?', a: 'WhatsApp, Instagram y casi todas las apps de mensajería lo borran; también el selector de fotos de Android, y el del iPhone si Ubicación está desactivada en Opciones. Los originales copiados al ordenador lo conservan. O escribe las ciudades: son unos segundos.' },
      { q: 'Mi pueblo no está en la lista. ¿Qué hago?', a: 'El mapa conoce 7342 ciudades y pueblos. Añade el más cercano y cámbiale el nombre en la lista: el punto queda ahí y la etiqueta dice lo que escribiste.' },
      { q: '¿La línea sigue las carreteras reales?', a: 'No. Dibuja una curva de parada a parada, y la distancia es la recta sobre el globo, así que en coche se recorre más. Para un viaje por carretera, añade los pueblos por los que pasaste.' },
      { q: '¿Tiene marca de agua? ¿Puedo publicarlo?', a: 'No tiene, y puedes publicarlo donde quieras. Los datos del mapa son de Natural Earth, de dominio público, y la música es nuestra y de uso libre.' },
      { q: '¿Alguien sabrá dónde he estado?', a: 'No. El mapa y la lista de ciudades son dos archivos que tu navegador descarga una vez. Las fotos, las ciudades y el video se quedan en tu dispositivo.' },
    ],
  },
};
