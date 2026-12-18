// The app's own screens in Spanish, as a toggle (Settings › Language of the app). English is written in the
// code; this file holds the Spanish. Text that belongs to the language pack (scenes, situations, words) is
// never translated here: a pack writes its own text in its gloss language.
//
// It works on the page after each render, matching whole text pieces, so a string missing from the list
// simply stays in English. Open the app with ?i18n=missing to log untranslated strings in the console.

const ES = {
  // navigation and common
  "Scene": "Escena", "Atlas": "Atlas", "Past": "Pasadas", "Ask": "Preguntar", "Teach": "Enseñar", "Settings": "Ajustes",
  "Cancel": "Cancelar", "Close": "Cerrar", "Save": "Guardar", "Delete": "Borrar", "Remove": "Quitar", "Change": "Cambiar", "Open": "Abrir",
  "Export": "Exportar", "Import": "Importar", "Back": "Volver", "Done": "Listo", "Next": "Siguiente", "Start": "Empezar", "Send": "Enviar",
  "Again": "Otra vez", "Discard": "Descartar", "Leave": "Salir", "Join": "Unirse", "Try again": "Intentar de nuevo", "Saved.": "Guardado.",
  "Play": "Escuchar", "none": "ninguno", "(none)": "(ninguna)", "draft": "borrador", "to": "a",
  // scene
  "Grammar": "Gramática", "How it's built": "Cómo se forma", "Show all text": "Mostrar todo el texto", "Listen first": "Primero escuchar",
  "Show text": "Mostrar texto", "Compare": "Comparar", "▶︎ You": "▶︎ Tú", "● Say it": "● Dilo", "■ Stop": "■ Parar",
  "Easier": "Más fácil", "Harder": "Más difícil", "New scene": "Nueva escena", "Next scene (ready)": "Siguiente escena (lista)",
  "▶︎ Play scene": "▶︎ Escuchar la escena", "Join the scene": "Entrar en la escena", "Write today's scene": "Escribir la escena de hoy",
  "No scene yet today.": "Todavía no hay escena hoy.", "Heard:": "Se oyó:",
  "Tap a word to take it apart. Tap a line's empty space for its translation.": "Toca una palabra para desarmarla. Toca el espacio vacío de una línea para ver su traducción.",
  "Play one of the parts in a new version of this situation.": "Haz uno de los papeles en una nueva versión de esta situación.",
  "This is a built-in sample. Set up a model in": "Esta es una muestra incluida. Configura un modelo en",
  "and the app will write a new scene each day.": "y la aplicación escribirá una escena nueva cada día.",
  "This needs a model. Set one up in": "Esto necesita un modelo. Configúralo en",
  "Written by a model. Check it with a speaker.": "Escrito por un modelo. Revísalo con un hablante.",
  "Draft pack. Speakers have not reviewed this language yet.": "Paquete en borrador. Los hablantes aún no han revisado esta lengua.",
  "First words": "Primeras palabras", "Everyday errands": "Mandados de todos los días", "Small talk": "Conversación ligera",
  "Family and occasions": "Familia y ocasiones", "Longer talk": "Conversaciones largas",
  // word sheet
  "Origin": "Origen", "What it signals": "Lo que comunica", "Forms you've met": "Formas que ya viste", "Where you met it": "Dónde la viste",
  "In your Root Atlas under": "En tu Atlas de raíces, bajo", "There is no analysis for this word yet.": "Todavía no hay análisis para esta palabra.",
  "Ask about this word": "Preguntar por esta palabra", "Ask about this": "Preguntar sobre esto", "bare root": "raíz sola",
  "high confidence": "confianza alta", "medium confidence": "confianza media", "low confidence": "confianza baja",
  "▶︎ Hear the speaker explain it": "▶︎ Escuchar la explicación del hablante",
  // atlas, past, ask
  "Root Atlas": "Atlas de raíces", "Past scenes": "Escenas pasadas",
  "Empty so far. Every word you tap goes in here under its root, with the sentence you met it in.": "Vacío por ahora. Cada palabra que tocas se guarda aquí bajo su raíz, con la oración donde la encontraste.",
  "Ask anything…": "Pregunta lo que quieras…", "New chat": "Nueva conversación", "Attach the scene you're on": "Adjuntar la escena actual",
  "Thinking…": "Pensando…", "Ideas": "Ideas", "Clear this conversation?": "¿Borrar esta conversación?", "Cleared.": "Borrado.",
  "Questions about words, grammar, history or usage. Answers come from the model, so check etymology against a dictionary before you rely on it.": "Preguntas sobre palabras, gramática, historia o uso. Las respuestas vienen del modelo; revisa la etimología en un diccionario antes de fiarte de ella.",
  "Back to scene": "Volver a la escena",
  // settings
  "Form": "Forma", "Narrator": "Narrador", "Unknown": "Desconocido", "sample": "muestra", "first words": "primeras palabras", "Serambi v2.0": "Serambi v2.0",
  "This browser has no WebGPU. Try Chrome or Edge, or use a community server below.": "Este navegador no tiene WebGPU. Prueba Chrome o Edge, o usa un servidor comunitario.",
  "WebGPU is present but found no usable graphics adapter. Choose \"Community or local server\" above instead.": "Hay WebGPU, pero no encontró una tarjeta gráfica utilizable. Elige \"Servidor comunitario o local\" arriba.",
  "Add a transcription server URL in Settings.": "Agrega en Ajustes la URL de un servidor de transcripción.", "Download the speech model in Settings.": "Descarga el modelo de voz en Ajustes.",
  "That is a different language's voice, the closest your device offers.": "Es la voz de otra lengua, la más cercana que ofrece tu dispositivo.",
  "Used when the browser lists no Malay voice. The phone's own text-to-speech then picks a voice for this code. Try the language's usual code, then a close relative's.": "Se usa cuando el navegador no ofrece una voz en malayo. Entonces la voz del teléfono elige una para este código. Prueba el código habitual de la lengua y luego el de una lengua cercana.",
  "\"Export everything\" includes audio and is what remote participants send back. The JSONL file is text only. To train on the recordings, Aprende reads \"Export everything\" files (scripts/serambi_drive.py).": "\"Exportar todo\" incluye el audio y es lo que devuelven los participantes a distancia. El archivo JSONL es solo texto. Para entrenar con las grabaciones, Aprende lee los archivos de \"Exportar todo\" (scripts/serambi_drive.py).",

  // tips and audio-first recording
  "What is this?": "¿Qué es esto?",
  "A computer your community runs that holds shared scenes. The steward, the person your community chose to look after it, decides who can hear what and gives each person a code. Without a server, everything stays on this phone.": "Una computadora que maneja tu comunidad y guarda las escenas compartidas. El custodio, la persona que tu comunidad eligió para cuidarla, decide quién puede escuchar qué y da un código a cada persona. Sin servidor, todo se queda en este teléfono.",
  "A language pack holds what the app knows about one language and one community's way of speaking it, and the community's rules for what the model may do with it.": "Un paquete de lengua contiene lo que la aplicación sabe de una lengua y de la manera en que una comunidad la habla, junto con las reglas de la comunidad sobre lo que el modelo puede hacer con ella.",
  "A made-up name like SG-01, so recordings and files don't carry the speaker's real name. Keep the list of who is who on paper or another device, not on this phone.": "Un nombre inventado como SG-01, para que las grabaciones y los archivos no lleven el nombre real del hablante. Guarda la lista de quién es quién en papel o en otro dispositivo, no en este teléfono.",
  "A private password that lets this app use the service. It stays on this device. Community servers usually don't need one.": "Una contraseña privada que permite a esta aplicación usar el servicio. Se queda en este dispositivo. Los servidores comunitarios normalmente no la necesitan.",
  "A word note is what the speaker says about a word: what it means, how it is built, where it comes from. You can record them explaining it instead of typing.": "Una nota de palabra es lo que el hablante dice sobre una palabra: qué significa, cómo se forma, de dónde viene. Puedes grabarlo explicándola en vez de escribir.",
  "Ask: the model only asks how things are said, and the speaker answers. Attempt with gloss: the model tries to say it and shows what it means. Attempt: the model tries, and its translation is hidden unless you tap.": "Preguntar: el modelo solo pregunta cómo se dicen las cosas, y el hablante responde. Intento con traducción: el modelo intenta decirlo y muestra qué significa. Intento: el modelo lo intenta, y su traducción queda oculta hasta que la tocas.",
  "Changes the app's buttons and instructions. Scenes and word notes stay in the language they were written in.": "Cambia los botones e instrucciones de la aplicación. Las escenas y las notas de palabras se quedan en la lengua en que se escribieron.",
  "Choose who is speaking in the conversation. After each line it switches to the other person, so you usually don't need to touch it.": "Elige quién habla en la conversación. Después de cada línea cambia a la otra persona, así que normalmente no hace falta tocarlo.",
  "Confirming tells learners that the speaker heard the whole scene and agrees it is right. If anything changes later, it needs confirming again.": "Confirmar les dice a los aprendices que el hablante escuchó toda la escena y está de acuerdo en que está bien. Si algo cambia después, hay que confirmarla otra vez.",
  "Each box asks which column of your spreadsheet holds that information. Choose (none) if the spreadsheet doesn't have it. Rows need either the line written down or a recording.": "Cada casilla pregunta qué columna de tu hoja de cálculo tiene ese dato. Elige (ninguna) si la hoja no lo tiene. Cada fila necesita la línea escrita o una grabación.",
  "Every word you tap is saved here under its root, the part of the word that carries the main meaning. Words that share a root are related. The buttons filter by where words come from.": "Cada palabra que tocas se guarda aquí bajo su raíz, la parte de la palabra que lleva el significado principal. Las palabras que comparten raíz están relacionadas. Los botones filtran según de dónde vienen las palabras.",
  "Everything stays on this device unless you export it or share it through a community server. Export makes a file you can keep or move to another device. Clear all can't be undone.": "Todo se queda en este dispositivo a menos que lo exportes o lo compartas por un servidor comunitario. Exportar crea un archivo que puedes guardar o pasar a otro dispositivo. Borrar todo no se puede deshacer.",
  "Export everything makes one file with all sessions and their recordings. Remote participants send this file back. Export text only leaves out the audio. Aprende, the tool that trains a community's speech model, reads Export everything files.": "Exportar todo crea un archivo con todas las sesiones y sus grabaciones. Los participantes a distancia devuelven este archivo. Exportar solo texto deja fuera el audio. Aprende, la herramienta que entrena el modelo de voz de una comunidad, lee los archivos de Exportar todo.",
  "Files with their recordings can leave this project, for example to an archive or another community.": "Los archivos con sus grabaciones pueden salir de este proyecto, por ejemplo hacia un archivo u otra comunidad.",
  "How this person speaks the language: their town, region or family way of speaking.": "Cómo habla la lengua esta persona: la manera de hablar de su pueblo, región o familia.",
  "Import a scene: open a scene file someone exported from another phone. Import recordings from a spreadsheet: bring in an archive's catalogue with its recordings. Export for Mukurtu: Mukurtu is a free platform many tribes and archives use to keep their own collections under their own rules. This makes a file of confirmed scenes that its importer accepts.": "Importar una escena: abre un archivo de escena que alguien exportó desde otro teléfono. Importar grabaciones de una hoja de cálculo: trae el catálogo de un archivo con sus grabaciones. Exportar para Mukurtu: Mukurtu es una plataforma gratuita que muchos pueblos y archivos usan para guardar sus propias colecciones con sus propias reglas. Esto crea un archivo de escenas confirmadas que su importador acepta.",
  "In Listen first, you can say a line and the app writes down what it heard, then shows which words matched. On this device keeps your voice private. A server can use a community's own speech model for languages the on-device model doesn't know.": "En Primero escuchar, puedes decir una línea y la aplicación escribe lo que oyó y muestra qué palabras coincidieron. En este dispositivo mantiene tu voz privada. Un servidor puede usar el modelo de voz propio de una comunidad para lenguas que el modelo del dispositivo no conoce.",
  "Levels go from first words to longer conversations. Easier and Harder change the level of the next scene the app writes. After 5 scenes at one level, it offers the next one.": "Los niveles van de las primeras palabras a conversaciones más largas. Más fácil y Más difícil cambian el nivel de la siguiente escena que escribe la aplicación. Después de 5 escenas en un nivel, te ofrece el siguiente.",
  "Only for languages the model already writes. It tries to say something, and the speaker says whether it sounds natural. Their corrections help the team see what the model gets wrong.": "Solo para lenguas que el modelo ya escribe. El modelo intenta decir algo y el hablante dice si suena natural. Sus correcciones ayudan al equipo a ver en qué se equivoca el modelo.",
  "Only speakers who agreed to recordings being kept are listed. Add speakers on the Teach page.": "Solo aparecen los hablantes que aceptaron que se guarden las grabaciones. Agrega hablantes en la página Enseñar.",
  "Pick an everyday situation, or choose Something else and describe it in a few words. This becomes the scene's title.": "Elige una situación de todos los días, o elige Otra cosa y descríbela en pocas palabras. Esto será el título de la escena.",
  "Play scene reads the whole conversation aloud.": "Escuchar la escena lee en voz alta toda la conversación.",
  "Play scene reads the whole conversation aloud. Listen first hides the writing so you hear each line, say it yourself, and compare your voice with the speaker's. Nothing you record is kept.": "Escuchar la escena lee en voz alta toda la conversación. Primero escuchar oculta lo escrito para que oigas cada línea, la digas tú y compares tu voz con la del hablante. No se guarda nada de lo que grabes.",
  "Read each one to the speaker in the language they prefer, and tick only what they agree to. They can change their mind at any time.": "Lee cada punto al hablante en la lengua que prefiera y marca solo lo que acepte. Puede cambiar de opinión en cualquier momento.",
  "Record them first. Writing it down is optional when there is a recording; someone can write it down later by listening to it.": "Grábalo primero. Escribirlo es opcional cuando hay grabación; alguien puede escribirlo después escuchándola.",
  "Recordings are saved on this phone as soon as you stop. Writing each line down can wait until later, and someone else can do it. Tap Write it down under a line when you're ready.": "Las grabaciones se guardan en este teléfono en cuanto paras. Escribir cada línea puede esperar, y otra persona puede hacerlo. Toca Escribirla debajo de una línea cuando estés listo.",
  "Scenes recorded on this phone, and scenes received from your community's server. Open one to keep recording, write lines down, or have the speaker confirm it.": "Escenas grabadas en este teléfono y escenas recibidas del servidor de tu comunidad. Abre una para seguir grabando, escribir líneas o pedir que el hablante la confirme.",
  "Scenes you have read before, and scenes recorded with speakers. Tap one to open it again.": "Escenas que ya leíste y escenas grabadas con hablantes. Toca una para abrirla otra vez.",
  "Some stories are only told at certain times of year. Outside these months, learners don't see the scene.": "Algunas historias solo se cuentan en ciertas épocas del año. Fuera de estos meses, los aprendices no ven la escena.",
  "Sync sends confirmed scenes from this phone and brings back the ones you may hear. Withdraw removes a scene from the server and from everyone's phone at their next sync.": "Sincronizar envía las escenas confirmadas de este teléfono y trae las que puedes escuchar. Retirar quita una escena del servidor y de los teléfonos de todos en su siguiente sincronización.",
  "The address of the computer running the model. For a model on this same computer, the address already filled in usually works.": "La dirección de la computadora donde corre el modelo. Para un modelo en esta misma computadora, la dirección que ya aparece suele funcionar.",
  "The bigger model writes better but needs more memory and a longer download. Try the smaller one on phones.": "El modelo más grande escribe mejor, pero necesita más memoria y una descarga más larga. En teléfonos, prueba el más pequeño.",
  "The computer voice that reads lines aloud when there is no recording of a speaker. It comes from your phone or computer, so it may not sound local.": "La voz de computadora que lee las líneas cuando no hay grabación de un hablante. Viene de tu teléfono o computadora, así que quizá no suene local.",
  "The model is the program that writes new scenes and explains words. On this device: free and private, but needs a recent laptop or phone and a one-time download. Community or local server: a computer your community or you run. Claude: a paid service from Anthropic; what you type is sent to it.": "El modelo es el programa que escribe escenas nuevas y explica palabras. En este dispositivo: gratis y privado, pero necesita una laptop o teléfono reciente y una descarga única. Servidor comunitario o local: una computadora que maneja tu comunidad o tú. Claude: un servicio de pago de Anthropic; lo que escribes se le envía.",
  "The name of the model on that server. List models on this server shows the ones it has.": "El nombre del modelo en ese servidor. Ver los modelos de este servidor muestra los que tiene.",
  "The people who teach. Each one needs their agreement recorded before anything they say is kept.": "Las personas que enseñan. Hay que registrar el consentimiento de cada una antes de guardar algo de lo que diga.",
  "The person running the phone, if it isn't the speaker.": "La persona que maneja el teléfono, si no es el hablante.",
  "The team looks at their recordings and corrections to find and fix problems in this app. Needed for sessions where the speaker corrects the model.": "El equipo revisa sus grabaciones y correcciones para encontrar y arreglar problemas de esta aplicación. Se necesita para las sesiones en que el hablante corrige al modelo.",
  "Their recordings and corrections can be used to teach a computer model the language, on the community's own computer and under the community's terms.": "Sus grabaciones y correcciones se pueden usar para enseñarle la lengua a un modelo de computadora, en la computadora de la comunidad y con las condiciones de la comunidad.",
  "Their recordings are kept so learners and the community can hear them later. Needed for recording scenes.": "Sus grabaciones se guardan para que los aprendices y la comunidad las escuchen después. Se necesita para grabar escenas.",
  "This only matters if the scene is shared through your community's server. The community decides who belongs to each group. On this phone, anyone using it can hear it.": "Esto solo importa si la escena se comparte por el servidor de tu comunidad. La comunidad decide quién pertenece a cada grupo. En este teléfono, cualquiera que lo use puede escucharla.",
  "Used when the browser lists no voice for this language. The phone's own text-to-speech then picks a voice for this code. Try the language's usual code, then a close relative's.": "Se usa cuando el navegador no ofrece una voz para esta lengua. Entonces la voz del teléfono elige una para este código. Prueba el código habitual de la lengua y luego el de una lengua cercana.",
  "Which way of speaking the language this is, such as a town's or a family's.": "Qué manera de hablar la lengua es esta, como la de un pueblo o una familia.",
  "Which way of writing the language is used. The letter buttons above the writing boxes change to match.": "Qué manera de escribir la lengua se usa. Los botones de letras sobre las casillas de escritura cambian según esto.",
  "Who the words come from: a speaker, a learner, or an archive. This decides how the scene is credited and who confirms it.": "De quién vienen las palabras: un hablante, un aprendiz o un archivo. Esto decide cómo se da el crédito de la escena y quién la confirma.",
  "Write it the way the speaker says it, not how a textbook would. If you're not sure how to spell something, write your best guess. It can be fixed later.": "Escríbela como la dice el hablante, no como lo haría un libro de texto. Si no sabes cómo se escribe algo, pon lo que te parezca mejor. Se puede corregir después.",
  "You can record them explaining a word instead of typing. Learners hear their explanation when they tap the word.": "Puedes grabarlo explicando una palabra en vez de escribir. Los aprendices oyen su explicación al tocar la palabra.",
  "You play one person and the model plays the other, in a new version of the same situation. Type your lines; the model answers and gives feedback.": "Tú haces de una persona y el modelo de la otra, en una nueva versión de la misma situación. Escribe tus líneas; el modelo responde y te da comentarios.",
  "Your name, if you want to be credited for recording and writing it down.": "Tu nombre, si quieres aparecer en el crédito por grabarla y escribirla.",
  "A speaker tells a short conversation from everyday life, and you record it one line at a time. Writing it down can come later. At the end, they listen to it all and confirm it.": "Un hablante cuenta una conversación corta de la vida diaria y tú la grabas línea por línea. Escribirla puede esperar. Al final, la escucha completa y la confirma.",
  "A speaker tells a short everyday conversation and you record it, one line at a time. Writing it down can come later. At the end they listen to it all and confirm it. No model is involved.": "Un hablante cuenta una conversación corta de todos los días y tú la grabas, línea por línea. Escribirla puede esperar. Al final la escucha completa y la confirma. No interviene ningún modelo.",
  "● Record a scene": "● Grabar una escena", "More details (optional)": "Más detalles (opcional)", "Who is recording it (optional)": "Quién la graba (opcional)",
  "Who says the next line?": "¿Quién dice la siguiente línea?", "Stop and keep it": "Parar y guardar", "Write a line without recording it": "Escribir una línea sin grabarla",
  "Not written down yet": "Todavía no está escrita", "Write it down": "Escribirla", "Not written down yet. Press ▶︎ to hear it.": "Todavía no está escrita. Toca ▶︎ para escucharla.",
  "Skip to listening back": "Pasar a escuchar todo", "Listen back": "Escuchar todo", "Next: listen back": "Siguiente: escuchar todo", "Back to lines": "Volver a las líneas",
  "recording a scene · listen back": "grabando una escena · escuchar todo", "Write the line, or record it.": "Escribe la línea o grábala.",
  "Word notes need lines that are written down. Write some lines down first, or skip this step.": "Las notas de palabras necesitan líneas escritas. Escribe primero algunas líneas, o salta este paso.",
  "The app guessed from the column names. Check each one.": "La aplicación adivinó por los nombres de las columnas. Revisa cada una.",
  "Say which column holds the line or its recording.": "Indica qué columna tiene la línea o su grabación.", "Export text only (JSONL)": "Exportar solo texto (JSONL)",
  "Record or write what the speaker said.": "Graba o escribe lo que dijo el hablante.", "Record or write the speaker's version.": "Graba o escribe la versión del hablante.",
  "● Record their version": "● Grabar su versión", "How would they say it?": "¿Cómo lo diría?",
  "What should it have been? (optional)": "¿Cómo debió ser? (opcional)", "What did they say?": "¿Qué dijo?", "Person 1": "Persona 1", "Person 2": "Persona 2",
  "Hear it": "Escuchar", "Finishing the next scene…": "Terminando la siguiente escena…", "Looking at the grammar…": "Revisando la gramática…", "Looking it up…": "Buscando…",
  "Working…": "Trabajando…", "Writing…": "Escribiendo…", "The new scene is ready under Scene.": "La nueva escena está lista en Escena.",
  "Grammar notes are ready. Tap Grammar again to see them.": "Las notas de gramática están listas. Toca Gramática otra vez para verlas.", "recorded with a speaker": "grabada con un hablante", "imported": "importada", "accepted": "aceptada", "corrected": "corregida", "rejected": "rechazada", "elicited": "preguntada", "Reply:": "Respuesta:", "▶︎ Hear it": "▶︎ Escuchar", "Save": "Guardar", "Line": "Línea",
  "Export language pack": "Exportar paquete de lengua", "Import a language pack": "Importar un paquete de lengua",
  "Export language pack: one zip with this language's rules and every scene recorded here, with each speaker's consent attached to their scenes. Other tools read it, and so can another phone. Import a language pack: add the scenes from such a zip. Import a scene: open a scene file someone exported from another phone. Import recordings from a spreadsheet: bring in an archive's catalogue with its recordings. Export for Mukurtu: Mukurtu is a free platform many tribes and archives use to keep their own collections under their own rules. This makes a file of confirmed scenes that its importer accepts.": "Exportar paquete de lengua: un zip con las reglas de esta lengua y todas las escenas grabadas aquí, con el consentimiento de cada hablante junto a sus escenas. Otras herramientas lo leen, y otro teléfono también. Importar un paquete de lengua: agrega las escenas de un zip así. Importar una escena: abre un archivo de escena que alguien exportó desde otro teléfono. Importar grabaciones de una hoja de cálculo: trae el catálogo de un archivo con sus grabaciones. Exportar para Mukurtu: Mukurtu es una plataforma gratuita que muchos pueblos y archivos usan para guardar sus propias colecciones con sus propias reglas. Esto crea un archivo de escenas confirmadas que su importador acepta.",
  "No scenes to put in a pack yet. Scenes need a speaker who agreed to documentation.": "Todavía no hay escenas para el paquete. Las escenas necesitan un hablante que haya aceptado la documentación.",
  "That zip has no pack.json. It is not a language pack.": "Ese zip no tiene pack.json. No es un paquete de lengua.", "That zip is not a language pack.": "Ese zip no es un paquete de lengua.",
  "from a language pack": "de un paquete de lengua", "Open this pack": "Abrir este paquete", "Back to the built-in packs": "Volver a los paquetes incluidos",
  "Open a language pack from a folder": "Abrir un paquete de lengua desde una carpeta",
  "A language pack is one community's language material and its rules. Built-in packs are listed here. A pack from a folder is shown as the current one.": "Un paquete de lengua es el material de la lengua de una comunidad y sus reglas. Aquí aparecen los paquetes incluidos. Un paquete de una carpeta aparece como el actual.",
  "A pack can be a folder of files on your community's server or drive. Type its address, such as packs/ms-sg/ or https://example.org/packs/wsh/. The app reads it and nothing else changes on this device.": "Un paquete puede ser una carpeta de archivos en el servidor o la unidad de tu comunidad. Escribe su dirección, como packs/ms-sg/ o https://example.org/packs/wsh/. La aplicación la lee y nada más cambia en este dispositivo.",
  "Type the address of the pack's folder, ending in a slash.": "Escribe la dirección de la carpeta del paquete, terminando en una barra.",
  "Language of the app": "Idioma de la aplicación", "this device": "este dispositivo", "the server": "el servidor", "Model provider": "Proveedor del modelo", "Model": "Modelo", "Server URL": "URL del servidor",
  "API key": "Clave de API", "API key (optional)": "Clave de API (opcional)", "On this device": "En este dispositivo",
  "Community or local server": "Servidor comunitario o local", "Anthropic (Claude API)": "Anthropic (API de Claude)",
  "Download and start": "Descargar y empezar", "Ready on this device.": "Listo en este dispositivo.", "Remove from this device": "Quitar de este dispositivo",
  "Checking whether this browser can run a model…": "Revisando si este navegador puede usar un modelo…",
  "This browser can run a model on this device.": "Este navegador puede usar un modelo en este dispositivo.",
  "After that it works with no connection, and nothing you type or record leaves this device.": "Después funciona sin conexión, y nada de lo que escribes o grabas sale de este dispositivo.",
  "It downloads once, from Hugging Face (the model) and GitHub (its runtime).": "Se descarga una vez, de Hugging Face (el modelo) y GitHub (lo que lo ejecuta).",
  "It downloads once, from the community server this page comes from.": "Se descarga una vez, del servidor comunitario de donde viene esta página.",
  "Better Malay and better structured answers. For laptops and recent phones.": "Mejor malayo y respuestas mejor estructuradas. Para laptops y teléfonos recientes.",
  "Faster and smaller. Expect more mistakes.": "Más rápido y más pequeño. Espera más errores.",
  "Qwen3 4B, about 2.5 GB": "Qwen3 4B, unos 2.5 GB", "Qwen3 1.7B, about 1 GB": "Qwen3 1.7B, aproximadamente 1 GB",
  "List models on this server": "Ver los modelos de este servidor", "Models on this server": "Modelos en este servidor",
  "Use the local model behind this page": "Usar el modelo local detrás de esta página",
  "Choosing one fills the Model box above. Then Save.": "Al elegir uno se llena el campo Modelo. Luego Guardar.",
  "leave blank for a local server": "déjalo vacío para un servidor local",
  "Any OpenAI-compatible server: llama.cpp, Ollama, LM Studio. The server must allow requests from this page (CORS).": "Cualquier servidor compatible con OpenAI: llama.cpp, Ollama, LM Studio. El servidor debe permitir solicitudes de esta página (CORS).",
  "Stored only on this device and sent only to the server above. A scene costs a few cents.": "Se guarda solo en este dispositivo y se envía solo al servidor de arriba. Una escena cuesta unos centavos.",
  "Voice": "Voz", "Test voice": "Probar la voz", "Speech rate": "Velocidad del habla", "Speak replies aloud when joining a scene": "Leer en voz alta las respuestas al entrar en una escena",
  "Language code if no voice is listed": "Código de idioma si no aparece ninguna voz",
  "Checking your speech": "Revisar tu pronunciación", "Speech recognition": "Reconocimiento de voz", "Automatic": "Automático", "Server": "Servidor", "Off": "Apagado",
  "On-device model": "Modelo en el dispositivo", "Download speech model": "Descargar el modelo de voz", "Save speech settings": "Guardar ajustes de voz",
  "Transcription server URL": "URL del servidor de transcripción", "Whisper base, about 150 MB": "Whisper base, unos 150 MB", "Whisper small, about 500 MB": "Whisper small, unos 500 MB",
  "Slower and more accurate. Better for Malay.": "Más lento y más preciso. Mejor para malayo.", "Quick. Fine for short lines in common languages.": "Rápido. Sirve para líneas cortas en lenguas comunes.",
  "It downloads once, from Hugging Face and jsDelivr.": "Se descarga una vez, de Hugging Face y jsDelivr.",
  "After that it works offline, and your voice never leaves this device. Automatic uses it whenever it is downloaded, including with Claude, which cannot hear.": "Después funciona sin conexión, y tu voz nunca sale de este dispositivo. Automático lo usa siempre que esté descargado, también con Claude, que no puede oír.",
  "Any OpenAI-shaped transcription endpoint. On a community server, local/serve.py --whisper forwards /stt/ to whisper.cpp.": "Cualquier servicio de transcripción con formato OpenAI. En un servidor comunitario, local/serve.py --whisper envía /stt/ a whisper.cpp.",
  "To check your speech, download a speech model in Settings.": "Para revisar tu pronunciación, descarga un modelo de voz en Ajustes.",
  "Speech checking needs a community server for this language.": "Para esta lengua, revisar la pronunciación necesita un servidor comunitario.",
  "Speech checking is off.": "La revisión de pronunciación está apagada.",
  "In Listen first, the app can write down what you said and compare it with the line.": "En Primero escuchar, la aplicación puede escribir lo que dijiste y compararlo con la línea.",
  "Listen, then say each line before you read it.": "Escucha y luego di cada línea antes de leerla.",
  "Your recordings stay on this device and are gone when you leave the page.": "Tus grabaciones se quedan en este dispositivo y se borran al salir de la página.",
  "The app writes down what it heard and compares it with the line.": "La aplicación escribe lo que oyó y lo compara con la línea.",
  "About this language pack": "Sobre este paquete de lengua", "Language pack": "Paquete de lengua", "Your data": "Tus datos", "Clear all": "Borrar todo",
  "Delete all scenes and your Root Atlas from this device? Export first if you want a copy.": "¿Borrar todas las escenas y tu Atlas de raíces de este dispositivo? Exporta antes si quieres una copia.",
  "model-generated": "generado por modelo", "Automatic (best match for Malay)": "Automático (la mejor voz para malayo)",
  "The model does not write or speak this language; it does not analyse words; the Ask chat is off.": "El modelo no escribe ni habla esta lengua; no analiza palabras; el chat Preguntar está apagado.",
  "The model writes scenes and plays the other parts; it analyses words nobody has analysed; the Ask chat is on.": "El modelo escribe escenas y hace los otros papeles; analiza las palabras que nadie ha analizado; el chat Preguntar está activo.",
  "The model is ready on this device.": "El modelo está listo en este dispositivo.", "The speech model is ready on this device.": "El modelo de voz está listo en este dispositivo.",
  "Removed from this device.": "Quitado de este dispositivo.", "Set up a model in Settings first.": "Primero configura un modelo en Ajustes.",
  "Joining needs a model. Set one up in Settings.": "Para entrar en una escena se necesita un modelo. Configúralo en Ajustes.",
  "Grammar notes for this line need a model. Set one up in Settings.": "Las notas de gramática de esta línea necesitan un modelo. Configúralo en Ajustes.",
  "This pack's scenes are written by speakers, not by a model.": "Las escenas de este paquete las escriben hablantes, no un modelo.",
  "This pack has no scenes yet. See docs/PACKS.md for how speakers add them.": "Este paquete todavía no tiene escenas. Ver docs/PACKS.md para saber cómo las agregan los hablantes.",
  "Storage is full. Export and clear old scenes.": "El almacenamiento está lleno. Exporta y borra escenas viejas.",
  "That recording could not be played.": "No se pudo reproducir esa grabación.", "Recording isn't supported in this browser.": "Este navegador no permite grabar.",
  "Stop the other recording first.": "Primero detén la otra grabación.", "Recording…": "Grabando…",
  // teach
  "Speakers": "Hablantes", "Sessions": "Sesiones", "Add a speaker": "Agregar un hablante", "Add speaker": "Agregar hablante", "Save speaker": "Guardar hablante",
  "Add a speaker first.": "Primero agrega un hablante.", "Pseudonym": "Seudónimo", "e.g. SG-01": "p. ej. SG-01",
  "Don't use real names. Keep the key to who is who off this phone.": "No uses nombres reales. Guarda fuera de este teléfono la lista de quién es quién.",
  "Name to credit them by (optional)": "Nombre con el que quieren aparecer (opcional)",
  "Only if they want to be named on scenes they tell. Otherwise the pseudonym is shown.": "Solo si quieren que su nombre aparezca en las escenas que cuentan. Si no, se muestra el seudónimo.",
  "Variety": "Variante", "What they agree to": "A qué dan su consentimiento",
  "Recordings and corrections are used to test and improve this tool": "Las grabaciones y correcciones se usan para probar y mejorar esta herramienta",
  "Recordings can be kept as language documentation": "Las grabaciones se pueden guardar como documentación de la lengua",
  "Corrections can be used to train a language model": "Las correcciones se pueden usar para entrenar un modelo de lengua",
  "Material can be shared outside this project": "El material se puede compartir fuera de este proyecto",
  "They can withdraw at any time. Deleting a speaker removes everything recorded from them on this device.": "Pueden retirarse en cualquier momento. Borrar a un hablante quita de este dispositivo todo lo grabado con esa persona.",
  "They need to agree to at least testing or documentation for anything to be kept.": "Tienen que aceptar al menos las pruebas o la documentación para que se guarde algo.",
  "That pseudonym is taken.": "Ese seudónimo ya está en uso.", "Delete speaker and their data": "Borrar al hablante y sus datos",
  "Speakers teach here, usually with a younger person running the phone. They tell scenes for learners to hear, or they correct the model.": "Aquí enseñan los hablantes, por lo general con una persona más joven manejando el teléfono. Cuentan escenas para que las escuchen los aprendices, o corrigen al modelo.",
  "New session": "Nueva sesión", "Speaker": "Hablante", "Situation": "Situación", "Mode": "Modo", "Facilitator (optional)": "Facilitador (opcional)",
  "Describe the situation": "Describe la situación", "Describe the situation.": "Describe la situación.",
  "Sessions are used to test and improve the tool. No speaker has agreed to that yet; they can still record scenes as documentation.": "Las sesiones sirven para probar y mejorar la herramienta. Ningún hablante lo ha aceptado todavía; aún pueden grabar escenas como documentación.",
  "Correct the model": "Corregir al modelo", "Correct it": "Corregirlo", "Natural": "Natural", "Natural:": "Natural:", "Wrong": "Incorrecto",
  "Record their answer": "Grabar su respuesta", "Their reply in character (optional)": "Su respuesta en el papel (opcional)", "Why, if they said (optional)": "Por qué, si lo dijeron (opcional)",
  "Save and continue": "Guardar y seguir", "End session": "Terminar la sesión", "Session summary": "Resumen de la sesión", "How it went": "Cómo fue",
  "Export this session": "Exportar esta sesión", "Export everything": "Exportar todo", "Export records (JSONL)": "Exportar registros (JSONL)", "Review": "Revisar",
  "The model is the learner. The speaker accepts or corrects each line, and the model uses the corrections for the rest of the session.": "El modelo es el aprendiz. El hablante acepta o corrige cada línea, y el modelo usa las correcciones durante el resto de la sesión.",
  "Too few turns to judge whether the model improved within the session (needs at least 6 scored turns).": "Hay muy pocos turnos para saber si el modelo mejoró durante la sesión (se necesitan al menos 6 turnos evaluados).",
  // recording a scene
  "Record a scene": "Grabar una escena", "Scenes recorded with speakers": "Escenas grabadas con hablantes", "None yet.": "Ninguna todavía.",
  "Import a scene": "Importar una escena", "Import recordings from a spreadsheet": "Importar grabaciones de una hoja de cálculo", "Export for Mukurtu": "Exportar para Mukurtu",
  "A speaker tells a short conversation from everyday life. You write it down and record them saying it, a line at a time. When it's done, you read it back to them and they confirm it.": "Un hablante cuenta una conversación corta de la vida diaria. Tú la escribes y lo grabas diciéndola, línea por línea. Al terminar, se la lees y la confirma.",
  "A speaker tells a short everyday conversation. You write it down, record them, add what they say about words, and read it back for them to confirm. No model is involved.": "Un hablante cuenta una conversación corta de todos los días. La escribes, lo grabas, agregas lo que dice sobre las palabras y se la lees para que la confirme. No interviene ningún modelo.",
  "Add the speaker first, and check that they agree to recordings being kept as language documentation. Scenes are kept so learners can hear them.": "Primero agrega al hablante y confirma que acepta que las grabaciones se guarden como documentación de la lengua. Las escenas se guardan para que los aprendices las escuchen.",
  "Where it comes from": "De dónde viene", "A speaker tells it": "La cuenta un hablante", "A learner says it, from what they have learned": "La dice un aprendiz, a partir de lo que ha aprendido",
  "It comes from an archive recording or document": "Viene de una grabación o documento de archivo", "Archive source": "Fuente de archivo",
  "collection, item, who recorded it, year": "colección, pieza, quién grabó, año", "Who gave permission to use it": "Quién dio permiso para usarla",
  "Spelling system": "Sistema de escritura", "Who may hear it, if it is shared": "Quién puede escucharla, si se comparte", "Only shown from": "Solo se muestra de",
  "Who is telling it": "Quién la cuenta", "Who is saying it": "Quién la dice", "Who is writing it down (optional)": "Quién la escribe (opcional)",
  "your name, as you want it shown": "tu nombre, como quieres que aparezca", "What happens": "Qué pasa", "Something else…": "Otra cosa…", "Describe it": "Descríbela",
  "Where, and who is there (optional)": "Dónde, y quién está (opcional)", "First person": "Primera persona", "Second person": "Segunda persona",
  "e.g. Grandmother": "p. ej. Abuela", "e.g. Grandson": "p. ej. Nieto", "Only speakers who agreed to recordings being kept are listed.": "Solo aparecen los hablantes que aceptaron que se guarden las grabaciones.",
  "Say what happens in the scene.": "Di qué pasa en la escena.", "Say which archive item this comes from.": "Di de qué pieza de archivo viene.",
  "Lines": "Líneas", "Words": "Palabras", "Read back": "Leer de vuelta", "As it is said": "Como se dice", "Add line": "Agregar línea", "Save change": "Guardar el cambio",
  "● Record them saying it": "● Grabarlo diciéndola", "● Record them explaining it": "● Grabarlo explicándola", "Record it again": "Grabarla otra vez",
  "Record the explanation again": "Grabar otra vez la explicación", "no recording": "sin grabación", "▶︎ hear": "▶︎ escuchar", "▶︎ recording": "▶︎ grabación",
  "▶︎ their explanation": "▶︎ su explicación", "Finish later": "Terminar después", "Next: words": "Siguiente: palabras", "Next: read back": "Siguiente: leer de vuelta",
  "What it means here": "Qué significa aquí", "How it is built, if they say (optional)": "Cómo se forma, si lo dicen (opcional)", "Root, if there is one (optional)": "Raíz, si la hay (opcional)",
  "Details (optional)": "Detalles (opcional)", "What saying it tells people (optional)": "Qué comunica decirla (opcional)", "Remove note": "Quitar la nota",
  "Anything they want learners to notice (optional)": "Algo que quieran que los aprendices noten (opcional)", "▶︎ Play it all": "▶︎ Escuchar todo",
  "Needs changes": "Necesita cambios", "Checked against the source": "Revisada con la fuente", "Checked with the language program": "Revisada con el programa de lengua",
  "Confirmed. Learners see it under Past scenes.": "Confirmada. Los aprendices la ven en Escenas pasadas.", "Write the line as it is said.": "Escribe la línea como se dice.",
  "Write what the word means here.": "Escribe qué significa la palabra aquí.", "Remove this line and its recording?": "¿Quitar esta línea y su grabación?",
  "recording a scene · lines": "grabando una escena · líneas", "recording a scene · words": "grabando una escena · palabras", "recording a scene · read back": "grabando una escena · leer de vuelta",
  "From an archive": "De un archivo", "not yet confirmed": "sin confirmar", "confirmed": "confirmada", "shared": "compartida", "from the community server": "del servidor comunitario",
  "Withdraw from server": "Retirar del servidor", "Withdrawn.": "Retirada.", "Anyone": "Cualquiera", "Community members": "Miembros de la comunidad", "Stewards only": "Solo los custodios",
  // community server
  "Community server": "Servidor comunitario", "Your code": "Tu código", "Sync now": "Sincronizar ahora", "Leave this server": "Salir de este servidor", "Syncing…": "Sincronizando…",
  "If your community runs its own server, join it to share confirmed scenes with others, under your community's rules for who may hear what. The steward gives each person a code.": "Si tu comunidad tiene su propio servidor, únete para compartir escenas confirmadas, con las reglas de tu comunidad sobre quién puede escuchar qué. El custodio da un código a cada persona.",
  "Leave this server? Scenes you received stay on this phone until you delete them.": "¿Salir de este servidor? Las escenas que recibiste se quedan en este teléfono hasta que las borres.",
  // bulk import
  "Import recordings": "Importar grabaciones", "Spreadsheet (CSV)": "Hoja de cálculo (CSV)", "Recordings it names (optional, choose several)": "Grabaciones que nombra (opcional, elige varias)",
  "Bring in recordings described in a spreadsheet: an archive's catalogue, a linguist's notes, or a Mukurtu export. One row per line; rows that share a scene or item become one scene. Nothing is shared by importing, and each scene still has to be checked.": "Trae grabaciones descritas en una hoja de cálculo: el catálogo de un archivo, las notas de un lingüista o una exportación de Mukurtu. Una fila por línea; las filas que comparten escena o pieza forman una escena. Importar no comparte nada, y cada escena todavía tiene que revisarse.",
  "Scene or item (rows with the same value become one scene)": "Escena o pieza (las filas con el mismo valor forman una escena)", "The line, as said": "La línea, como se dice",
  "Recording file name": "Nombre del archivo de la grabación", "Who says the line": "Quién dice la línea", "Archive citation": "Cita de archivo", "Line order": "Orden de las líneas",
  "Where these come from": "De dónde vienen", "An archive": "Un archivo", "Speakers, recorded by us": "Hablantes, grabados por nosotros", "Learners": "Aprendices",
  "Citation for all rows, if there is no column": "Cita para todas las filas, si no hay columna", "collection, who recorded it, year": "colección, quién grabó, año",
  "Who gave permission to use them": "Quién dio permiso para usarlas", "Who may hear them, if shared": "Quién puede escucharlas, si se comparten",
  "No confirmed scenes to export yet.": "Todavía no hay escenas confirmadas para exportar.",
};

const LANG_NAMES = { English: "inglés", Spanish: "español", Malay: "malayo" };
const months = { January: "enero", February: "febrero", March: "marzo", April: "abril", May: "mayo", June: "junio", July: "julio", August: "agosto", September: "septiembre", October: "octubre", November: "noviembre", December: "diciembre", "any month": "cualquier mes" };
Object.assign(ES, Object.fromEntries(Object.entries(months)));

// Text with names or numbers in it.
const PATTERNS = [
  [/^Level (\d+)$/, "Nivel $1"], [/^of (\d+)$/, "de $1"], [/^Line (\d+)$/, "Línea $1"], [/^Added (\d+) scenes? \((\d+) lines\) from the pack\.$/, "Se agregaron $1 escenas ($2 líneas) del paquete."], [/^Exported (\d+) scenes?\.(.*)$/, (m, n, rest) => `Se exportaron ${n} escenas.${rest ? " " + rest.trim().replace(/^(.+?) (has|have) not agreed to sharing outside the project\. Keep this file within it\.$/, "$1 no ha aceptado compartir fuera del proyecto. Mantén este archivo dentro de él.") : ""}`], [/^That pack is for another language \((.+)\)\. Open that pack first\.$/, "Ese paquete es de otra lengua ($1). Abre primero ese paquete."], [/^(.+) \(from a folder\)$/, "$1 (de una carpeta)"], [/^Couldn't open the language pack at (.+)\. (.+)$/, "No se pudo abrir el paquete de lengua en $1. $2"], [/^Looking up (.+)…$/, "Buscando $1…"], [/^Record line (\d+)$/, "Grabar la línea $1"], [/^Recording (.+)…$/, "Grabando a $1…"],
  [/^Ask (.+) how the conversation starts\. Press the red button, let them say the first line, then press it again\.$/, "Pregunta a $1 cómo empieza la conversación. Toca el botón rojo, deja que diga la primera línea y tócalo otra vez."],
  [/^Change line (\d+)$/, "Cambiar la línea $1"],
  [/^(\d+) lines?$/, (m, n) => `${n} ${n === "1" ? "línea" : "líneas"}`],
  [/^(\d+) lines? ha(?:s|ve) no recording\.$/, (m, n) => `${n} ${n === "1" ? "línea no tiene" : "líneas no tienen"} grabación.`],
  [/^(\d+) scenes?, (\d+) roots?, all on this device\.$/, "$1 escenas, $2 raíces, todo en este dispositivo."],
  [/^(\d+) rows, (\d+) recordings chosen\. Say which column holds what\.$/, "$1 filas, $2 grabaciones elegidas. Indica qué columna contiene qué."],
  [/^(\d+) of (\d+) words matched$/, "coinciden $1 de $2 palabras"], [/^· (\d+) of (\d+) words matched$/, "· coinciden $1 de $2 palabras"],
  [/^Told by ([^·]+)$/, "Contada por $1"], [/^Said by ([^·]+)$/, "Dicha por $1"], [/^([^·]+) confirms it$/, "$1 la confirma"], [/^as ([^·\s][^·]{0,40})$/, "como $1"],
  [/^Show (\w+)$/, (m, l) => `Mostrar ${LANG_NAMES[l] || l}`], [/^Hide (\w+)$/, (m, l) => `Ocultar ${LANG_NAMES[l] || l}`],
  [/^What it means, in (\w+)$/, (m, l) => `Qué significa, en ${LANG_NAMES[l] || l}`], [/^Translation into (\w+)$/, (m, l) => `Traducción al ${LANG_NAMES[l] || l}`],
  [/^Level (\d+): (.+)$/, (m, n, name) => `Nivel ${n}: ${ES[name] || name}`],
  [/^Try level (\d+): (.+)$/, (m, n, name) => `Probar el nivel ${n}: ${ES[name] || name}`],
  [/^You've done (\d+) scenes at this level\.$/, "Ya hiciste $1 escenas en este nivel."],
  [/^Writing a level (\d+) scene…$/, "Escribiendo una escena de nivel $1…"],
  [/^Starting the model on this device… (\d+)%$/, "Iniciando el modelo en este dispositivo… $1%"],
  [/^Ask how the conversation starts\. Write each line as it is said, then what it means, then record (.+) saying it\.$/, "Pregunta cómo empieza la conversación. Escribe cada línea como se dice, luego qué significa, y graba a $1 diciéndola."],
  [/^Tap a word to add what (.+) says about it\. Only note what they want to say\. "Unknown" is a fine answer for where a word comes from\. Words without a note still show in the scene\.$/, "Toca una palabra para agregar lo que $1 dice de ella. Anota solo lo que quieran decir. \"Unknown\" (desconocido) es una buena respuesta para el origen de una palabra. Las palabras sin nota igual aparecen en la escena."],
  [/^Play the whole scene to (.+)\. If it is how they would say it, they confirm it\. If not, go back and change it\.$/, "Ponle la escena completa a $1. Si es como lo diría, la confirma. Si no, vuelve y cámbiala."],
  [/^Joined (.+) as (.+) \((.*)\)\. Sync shares confirmed scenes from this phone and brings back the ones you may hear\. Anything withdrawn on the server is removed here too\.$/, "Te uniste a $1 como $2 ($3). Sincronizar comparte las escenas confirmadas de este teléfono y trae las que puedes escuchar. Lo que se retire del servidor también se quita aquí."],
  [/^Shared (\d+), received (\d+)(?:, removed (\d+) withdrawn)?\.$/, (m, a, b, c) => `Compartidas ${a}, recibidas ${b}${c ? `, quitadas ${c} retiradas` : ""}.`],
  [/^Joined as (.+)\.$/, "Te uniste como $1."], [/^Couldn't (?:make a scene|reach the model|explain it|get an answer|look that up)\. (.+)$/, "No se pudo. $1"],
  [/^Imported (\d+) scenes?, (\d+) lines, (\d+) recordings\.(.*)$/, (m, a, b, c, rest) => `Se importaron ${a} escenas, ${b} líneas y ${c} grabaciones.${rest.replace(/ (\d+) named recordings were not among the files chosen\./, " $1 grabaciones nombradas no estaban entre los archivos elegidos.").replace(" Each scene needs checking before learners see it.", " Cada escena debe revisarse antes de que la vean los aprendices.")}`],
  [/^Exported (\d+) scenes? for Mukurtu\.$/, "Se exportaron $1 escenas para Mukurtu."],
  [/^Withdraw "(.+)" from the community server\? It is deleted there, and from other phones when they next sync\.$/, "¿Retirar \"$1\" del servidor comunitario? Se borra allí, y de los demás teléfonos cuando vuelvan a sincronizar."],
  [/^Whisper does not know (.+), so there is no on-device model\. A community's own model, trained with Aprende, can be reached through a server\.$/, "Whisper no conoce $1, así que no hay modelo en el dispositivo. Se puede usar el modelo propio de una comunidad, entrenado con Aprende, a través de un servidor."],
  [/^There is no on-device speech model for (.+)\.$/, "No hay modelo de voz en el dispositivo para $1."],
  [/^Consent: (.+)$/, (m, l) => "Consentimiento: " + l.split(", ").map((x) => ({ "tool testing": "pruebas de la herramienta", documentation: "documentación", training: "entrenamiento", sharing: "compartir", none: "ninguno", "no consent recorded": "sin consentimiento registrado" }[x] || x)).join(", ")],
  [/^Using: ([^.]*\([^)]*\))\.$/, "Se usa: $1."], [/^WebGPU failed: (.+)$/, "WebGPU falló: $1"], [/^Imported "(.+)"\.$/, "Se importó \"$1\"."],
  [/^Language: (.+) \((.+) base with a (.+) layer\)$/, "Lengua: $1 (base $2 con una capa $3)"],
  [/^(.+)\. Status:$/, "$1. Estado:"], [/^Sharing: (.+)$/, "Compartir: $1"], [/^Now using:$/, "Ahora se usa:"],
  [/^\. Written by (.+?)\.(.*)$/, (m, a, rest) => `. Escrito por ${a}.${rest.replace(" Reviewed by:", " Revisado por:").replace(" Orthography:", " Ortografía:")}`],
  [/^Delete "(.+)" and all its recordings from this device\?$/, "¿Borrar \"$1\" y todas sus grabaciones de este dispositivo?"],
  [/^Delete (.+) and every recording, correction and scene from them on this device\? This can't be undone\.$/, "¿Borrar a $1 y todas sus grabaciones, correcciones y escenas de este dispositivo? No se puede deshacer."],
  [/^Deleted (\d+) scenes and (\d+) turns from (\d+) sessions\.$/, "Se borraron $1 escenas y $2 turnos de $3 sesiones."],
  [/^Exported (\d+) turns, (\d+) recordings\.$/, "Se exportaron $1 turnos y $2 grabaciones."],
  [/^Exported (\d+) scenes?\.$/, "Se exportaron $1 escenas."],
  [/^Microphone blocked\. (.+)$/, "El micrófono está bloqueado. $1"], [/^Import failed\. (.+)$/, "No se pudo importar. $1"],
  [/^(.+) has not agreed to sharing outside the project\. Keep this file within it\.$/, "$1 no ha aceptado compartir fuera del proyecto. Mantén este archivo dentro de él."],
];
// Pieces of the credit line under a recorded scene.
const CREDIT = [
  [/From an archive: /g, "De un archivo: "], [/, used with permission of /g, ", con permiso de "], [/Told by /g, "Contada por "], [/Said by /g, "Dicha por "],
  [/, a learner/g, ", aprendiz"], [/, written down by /g, ", escrita por "], [/Confirmed by /g, "Confirmada por "], [/Checked against the source\./g, "Revisada con la fuente."],
  [/Checked with the language program\./g, "Revisada con el programa de lengua."], [/Not yet confirmed by the speaker\./g, "Sin confirmar por el hablante."],
  [/Not yet checked\./g, "Sin revisar."], [/Shared by /g, "Compartida por "], [/source not given/g, "fuente no indicada"],
];

let lang = "en";
const SPANISH = new Set(Object.values(ES));
const missing = new Set(), debug = typeof location !== "undefined" && new URLSearchParams(location.search).get("i18n") === "missing";

export function t(s) {
  if (lang !== "es" || !s) return s;
  const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.trim();
  if (!core) return s;
  if (ES[core]) return lead + ES[core] + trail;
  for (const [re, rep] of PATTERNS) if (re.test(core)) return lead + core.replace(re, rep) + trail;
  const sentences = core.match(/[^.!?]+[.!?]+["')]*(\s+|$)/g);
  if (sentences && sentences.length > 1 && sentences.join("") === core) {
    const out = sentences.map((x) => t(x)); if (out.some((x, i) => x !== sentences[i])) return lead + out.join("") + trail;
  }
  if (core.includes(" · ")) { const parts = core.split(" · "), out = parts.map((p) => t(p)); if (out.some((x, i) => x !== parts[i])) return lead + out.join(" · ") + trail; }
  if (debug && /[a-z]{3}/.test(core) && !SPANISH.has(core)) missing.add(core);
  return s;
}

const SKIP = ".line, .w, .en, .palette, textarea, script, style, [data-lang-text], .gloss, .sheet-body h2, .chips, .said, .heard, .attempt .big, .corr";
function translateNode(root) {
  if (lang !== "es") return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  if (root.nodeType === 3) nodes.push(root);
  for (const n of nodes) {
    const el = n.parentElement; if (!el || el.closest(SKIP)) continue;
    if (el.tagName === "OPTION" && (!el.hasAttribute("value") || el.getAttribute("value") === el.textContent)) continue; // its text is its value, or it names a column
    let v = n.nodeValue;
    if (el.closest(".credit")) { let w = v; for (const [re, rep] of CREDIT) w = w.replace(re, rep); if (w !== v) { n.nodeValue = w; continue; } }
    const tv = t(v); if (tv !== v) n.nodeValue = tv;
  }
  if (root.querySelectorAll) for (const e of [root, ...root.querySelectorAll("[placeholder],[aria-label],[title]")]) {
    for (const a of ["placeholder", "aria-label", "title"]) { const v = e.getAttribute?.(a); if (v) { const tv = t(v); if (tv !== v) e.setAttribute(a, tv); } }
  }
}

let observer = null, nativeConfirm = null;
export function setLang(l) {
  lang = l === "es" ? "es" : "en";
  document.documentElement.lang = lang;
  if (!nativeConfirm && typeof window !== "undefined") { nativeConfirm = window.confirm.bind(window); window.confirm = (m) => nativeConfirm(t(m)); }
  if (lang === "es" && !observer) {
    observer = new MutationObserver((muts) => { for (const m of muts) for (const n of m.addedNodes) translateNode(n); });
    observer.observe(document.body, { childList: true, subtree: true });
    translateNode(document.body);
  }
  if (lang === "en" && observer) { observer.disconnect(); observer = null; }
}
export const getLang = () => lang;
export const missingStrings = () => [...missing].sort();
if (debug && typeof window !== "undefined") window.missingStrings = missingStrings;
