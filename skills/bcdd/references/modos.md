# Modos de BCDD

Leé solo la sección del modo que te toca.

## Fuentes (común a Iniciar, Adoptar y Actualizar)

1. **Descubrir.** Primero lo que el usuario pasó en el mensaje. Después buscá en el repo sin asumir
   estructura: `docs/`, `documentacion/`, `transcripciones/`, `reuniones/`, `meetings/`, `notas/`,
   archivos con fechas o con palabras como reunión, acta, minuta, transcript.
2. **Clasificar.** Separá material del cliente (reuniones, pedidos, documentos suyos) de
   documentación técnica. Solo lo primero es fuente del contrato.
3. **Confirmar una sola vez.** Mostrá la lista y preguntá: "¿Es todo, o hay material en otro lado
   (Drive, mails, chats, audios)?". Si no hay quien responda, seguí y declaralo.
4. **Declarar.** Sección 6: cada ruta usada y cada fuente externa que no pudiste leer.
5. **Material extenso.** Si no entra todo junto, procesá un archivo por vez: extraé de cada uno
   problema, reglas, pedidos, descartes y preguntas con su puntero, y redactá recién al final desde
   esas notas. No resumas de memoria lo que no leíste.
6. **Audio o video sin transcribir.** No lo podés leer: pedí la transcripción y anotalo como externo.
7. **Apuntes propios.** Si son notas del usuario y no palabras del cliente, separá lo que dijo el
   cliente (fuente: la nota) de lo que agrega el usuario (fuente `equipo`, "A confirmar"). Si no se
   distingue, preguntá una vez; sin respuesta, tratá lo dudoso como `equipo`. Si el usuario declara
   que algo ya funciona así y lo da por acordado aunque no haya registro, es "Vigente" (ver Adoptar).
8. **Lluvia de ideas con el cliente.** Lo que el cliente aceptó entra como regla o requisito; lo que
   solo se mencionó como posibilidad queda "A confirmar"; lo que se descartó va a Fuera de alcance.
   Idear sin el cliente cómo construir algo no es fuente del contrato.
9. **Datos sensibles.** Si las fuentes están en un repo versionado y traen precios, datos personales
   o información reservada, avisalo en una línea. No toques `.gitignore`.

Cuando dos fuentes se contradicen vale lo que dice quien decide del lado del cliente (`decide_cliente`
en el frontmatter), no la más reciente. Si no se sabe quién decide, no elijas: abrí una pregunta con
nombre y anotá la contradicción en Cambios ("Contradicción atajada"). Toda pregunta abierta nombra a
una persona.

## Iniciar

Proyecto sin contrato y sin código propio. Extraé: problema, resultados visibles, actores, flujo
principal, reglas de negocio y todo lo conversado que se descartó o postergó. Versión 1, `borrador`.
Lo que propone el equipo y el cliente todavía no validó entra con fuente `equipo` y estado
"A confirmar".

## Adoptar

Proyecto con código o historial y sin contrato. Además de las fuentes, leé el código (qué hace hoy,
visto por quien lo usa), `odd/tasks/*.md` si existen, el historial reciente de git, el README y la
memoria persistente si está disponible.

En un proyecto terminado o avanzado casi nada tiene registro: se resolvió antes de grabar, o es
criterio del equipo tras charlas con el cliente. No lo conviertas en dudas: armá una **línea base**.

1. **Proponer.** Con el código y las fuentes, listá en lenguaje llano las reglas que importan para
   cambios futuros (hasta unas 12) y las capacidades que ya funcionan, agrupadas (de 3 a 8, no una
   por pantalla). No es un inventario del sistema.
2. **Preguntar una sola vez**, con la lista completa: por cada punto, ¿ya funciona así y lo das
   por acordado, tenés dudas, o no es así? En la misma ronda, ¿qué se conversó y quedó afuera?
3. **Clasificar con la respuesta:**
   - Tiene respaldo en material del cliente: "Acordada/Acordado", con su puntero.
   - El usuario declara que ya funciona así, o que ya se estaba construyendo, y lo da por acordado:
     **"Vigente"**, con fuente `equipo · [nombre] · [fecha]` (podés sumar `código · ruta`). Sin
     pregunta abierta. Cada punto puede tener su propio declarante.
   - El usuario duda, o el código contradice lo que dice: "A confirmar", con pregunta abierta.
   - Nadie responde: fuente `código` y "A confirmar". Nunca marques "Vigente" por tu cuenta.
4. **Registrar** en Cambios v1: "Línea base: N reglas y M requisitos vigentes, declarados por
   [nombre]". Completá el aviso de línea base de la plantilla.

Reglas de la línea base:

- "Vigente" no frena nada ni se reconstruye; cambiarlo es un cambio de alcance y entra por
  Actualizar. Un requisito "Vigente" que ya funciona no necesita "Listo cuando"; si estaba en curso,
  lo lleva y se termina, no se rehace.
- Al cliente no se le pregunta punto por punto: Compartir lleva lo vigente en un solo bloque para
  que avise si algo no es así. Lo que confirme pasa a "Acordada/Acordado" (ver Aprobar). El silencio
  nunca cuenta como aprobación: a los 30 días sin confirmación el lint avisa.
- Quien dirige el proyecto puede aprobar la línea base apenas la revisa; no hace falta esperar al
  cliente para salir de `borrador`.
- El código dice qué hace el sistema, no qué se acordó: lo que solo sale del código y nadie
  declaró lleva fuente `código` y queda "A confirmar".
- **Si el sistema hace algo distinto de lo acordado** (por ejemplo, otro plazo u otro límite), la
  regla se escribe como se acordó, y la diferencia va como pregunta abierta ("se acordó X, el
  sistema hoy hace Y: ¿se corrige?") y como "Diferencia detectada" en Cambios. No elijas vos cuál vale.
- Escribí en lenguaje llano las reglas que el código ya aplica. Es lo más valioso de adoptar.
- "Entregado" lo confirma una persona, con su evidencia (ver Aprobar). Una tarea cerrada en
  `odd/tasks/` puede citarse como medio, pero no reemplaza esa confirmación: nunca lo infieras.
- "Fuera de alcance" no se deduce del código. Sale de las fuentes o de lo que el usuario responda
  en la ronda única; si no hay nada, escribí "Sin exclusiones registradas", sin abrir una pregunta.
- En repos grandes, trabajá por módulo (ver `redaccion.md`, Proyectos grandes).
- **Si el proyecto ya usa CVDD sola** (`cvdd/cvdd.yaml` con `fuente: { tipo: propia }` y
  `cvdd/reglas.md`, con la tabla bajo "## Reglas del negocio"): esas reglas son la base de la sección
  3. Conservá sus ID, su texto y su ejemplo, para no vencer misiones. Sus estados se pasan así:
  "Acordada" con misión aprobada por el cliente en `cvdd/aceptaciones/` queda "Acordada", citando esa
  evidencia; "Acordada" sin esa misión la declaró el equipo, así que entra como "Vigente" o "A
  confirmar" según declare una persona; "A confirmar" queda igual; "Descartada" queda "Descartada" y
  va a Fuera de alcance. Al terminar, recordale al usuario que cambie la fuente de CVDD a
  `fuente: { tipo: bcdd, contrato: <ruta del contrato> }`. No edites `cvdd/`.

## Actualizar

1. Leé el contrato vigente completo; después, el material nuevo completo. El feedback del cliente que
   deja CVDD (`cvdd/feedback/<fecha>-J-NN.md`) es una fuente nueva más y entra por acá.
2. Clasificá cada hallazgo: Nuevo, Modificado, Eliminado, o pasa a Fuera de alcance. Aplica igual a
   las reglas: una regla que cambia se reescribe en su fila y el antes/ahora va a Cambios.
3. **Antes de escribir**, mostrá el impacto en una lista corta y marcá lo que contradice algo ya
   aprobado o ya entregado. Si el usuario está presente, esperá su visto bueno.
4. Escribí: `version` +1, `actualizado`, `ultima_fuente`, `estado: borrador`, y agregá la entrada en
   Cambios (la más nueva arriba). Las aprobaciones anteriores quedan con su versión (`· vN`); no las
   renueves. Un cambio solo de forma lleva "(redacción)" en su entrada; en una regla o un ejemplo, solo si cambian espacios, mayúsculas o tildes (no altera el sello de CVDD).
5. Derivá la columna Cambio de todas las filas de la entrada de Cambios de esta versión.
6. Un requisito o regla eliminado queda como Descartado/Descartada durante esa versión; en la
   siguiente sale de la tabla y solo queda en Cambios.
7. Cerrá las preguntas abiertas que el material nuevo responde y anotá la respuesta en Cambios.
8. **Ramas en paralelo.** Si dos ramas crearon la misma versión, no elijas una: unilas en la versión
   siguiente, con las dos entradas de Cambios, y dejá el contrato en `borrador`.
9. **Construido a riesgo.** Si una persona decide construir algo "A confirmar", anotalo en Cambios
   ("construido a riesgo: [ID] · decide [nombre] · [fecha]"). El estado sigue "A confirmar".

## Consultar

Respondé desde el contrato citando ID. No modifiques nada. Si preguntan por el avance de
construcción, el contrato no lo sabe: miralo en `odd/tasks/` o en el seguimiento del proyecto y
decí de dónde lo sacaste.

## Recorrido

Para cuando se construyó más rápido de lo que se conversó y hay que probar la aplicación o
mostrársela al cliente. Compara lo acordado con lo construido. No modifica el contrato ni el código.

1. Leé el contrato completo. Si no hay contrato, pasá primero por Adoptar.
2. Leé el código visto por quien lo usa (qué puede hacer cada rol y qué reglas aplica),
   `odd/tasks/*.md` si existen y el historial de git posterior a `actualizado`. En repos grandes,
   trabajá por módulo y decí cuáles quedaron sin revisar.
3. Redactá el recorrido con `assets/recorrido.md` y mostralo en la respuesta. No lo guardes como
   archivo salvo que lo pidan; si lo piden, va como `recorrido-[AAAA-MM-DD].md` junto al contrato.
   Es una foto de ese día, no un documento que se mantiene. Para los datos de prueba usá el ejemplo
   aprobado de la regla; si no tiene, marcá el tuyo "propuesto por el agente".
4. No ejecutes la aplicación salvo que te lo pidan. Describí lo que el código hace y aclará que no
   lo verificaste en uso.
5. Cerrá ofreciendo el paso siguiente: lo que el usuario declare sobre lo construido fuera del
   contrato entra por Actualizar, como "Vigente" si lo da por acordado o "A confirmar" si hay que
   consultarlo. No lo decidas vos, y no lo pegues en el contrato dentro de este modo.

Lo construido fuera del contrato no es un error: es lo que el equipo resolvió sobre la marcha y
todavía nadie anotó. Nombralo sin juzgarlo.

## Cobertura

`node <carpeta de la skill>/scripts/cobertura.mjs <contrato>`. Solo lectura: no modifica nada. Si el
proyecto tiene `cvdd/`, informa qué reglas Acordadas o Vigentes tienen una misión que las cubre, cuáles
no y cuáles quedaron vencidas porque la regla cambió. Sin `cvdd/` no hace nada ni sugiere nada. Si CVDD declara su propia fuente de reglas
(`tipo: propia`), avisa que este contrato no rige esos journeys y no informa nada más. Si `fuente.contrato` nombra
otro contrato, sale con un error y no informa: corré la cobertura sobre ese contrato o corregí `cvdd/cvdd.yaml`.

**Contratos divididos.** Pasale el índice: recorre los módulos que enlaza (`](ruta.md)`, relativos a su
carpeta, sin `..` ni rutas absolutas ni URL) y lee las reglas de los que tienen `bcdd: 1`; un `.md`
enlazado sin `bcdd: 1` (por ejemplo `historial.md`) se ignora y uno que no se puede leer figura entre los
archivos que no se pudieron leer. El informe dice qué módulos leyó (`módulos:`; en JSON, `modulos`). Si un
journey todavía cita un ID anterior que la tabla `## Equivalencias de ID` del índice lleva a un ID nuevo,
la cobertura lo cuenta para la regla nueva (con el sello viejo) y lo lista en «Citan un ID anterior»: el
journey se actualiza al ID nuevo cuando CVDD lo revise.

## Compartir

Genera la versión para el cliente. No cambia el contrato.

1. **Mensaje:** redactá el texto con `assets/mensaje-cliente.md` y mostralo en la respuesta.
2. **Documento (si lo piden o el mensaje no alcanza):**
   `node <carpeta de la skill>/scripts/exportar.mjs <contrato>` genera `contrato-cliente.html` junto
   al contrato: una página lista para enviar o imprimir a PDF, sin rutas internas.
3. Fuera del mensaje, decile al usuario qué ID llevó (REQ, RN y P): el cliente aprueba lo que vio y
   Aprobar lo necesita.
4. Recordale al usuario que la respuesta del cliente vuelve a entrar por Actualizar o Aprobar.

## Aprobar

Solo cuando una persona lo dice de forma explícita.

- Aprobación de quien dirige el proyecto: `estado: aprobado` y
  `aprobado_equipo: [nombre] · [fecha] · v[N]`.
- Aprobación del cliente: `aprobado_cliente: [nombre] · [fecha] · [medio: mail, WhatsApp, reunión] · v[N]`.
  Siempre con la versión aprobada.
- El cliente aprueba lo que vio: pasan a "Acordado/Acordada" solo los ID que llevó el mensaje de
  Compartir (incluido lo "Vigente" que confirmó). Registralo en Cambios con el medio y la versión.
- **Entregado:** una persona lo confirma. Pasá el requisito a "Entregado" y sumá a su Fuente
  `entregado: [nombre] · [fecha] · [medio]`. El medio puede ser un mail, una tarea cerrada o
  `misión CVDD J-NN · cvdd/aceptaciones/<fecha>-J-NN.json`.
- Una misión CVDD aprobada por el cliente sobre una regla "Vigente" es la vía para pasarla a
  "Acordada", con confirmación de una persona.
- Cualquier cambio posterior vuelve todo a `borrador`.

## Construir

BCDD no implementa. Cuando piden construir algo del contrato:

- **Frontera por requisito.** Se construye un requisito "Acordado" si el contrato está `aprobado` o si
  su Cambio es "Sin cambios". Lo Nuevo o Modificado en `borrador` espera la aprobación: avisalo y
  pedí confirmación.
- **Dependencias.** Si el requisito aplica una regla "A confirmar", o una pregunta abierta lo frena,
  construilo sin esa parte (el lint lo avisa). Construir lo "A confirmar" es una decisión explícita
  de una persona, y entra por Actualizar como "construido a riesgo".
- Un "Vigente" en curso se termina según su "Listo cuando"; no se reconstruye.
- Pasá referencias, no resúmenes: ruta del contrato, ID a construir y rutas de sus fuentes.
- Rigen las reglas de la sección 7 del contrato. Seguí después el flujo de desarrollo del proyecto
  (ODD u otro); tareas, pruebas y evidencia viven ahí, no en el contrato.
- Cuando el usuario confirme la entrega de un requisito, pasalo a "Entregado" con su evidencia (ver
  Aprobar). Nada más.
