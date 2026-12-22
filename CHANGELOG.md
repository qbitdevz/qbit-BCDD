# Cambios

## 0.6.0 — 2026-12-22

Los contratos divididos tienen un formato fijo para las equivalencias de ID y la cobertura los lee.

- **Tabla de equivalencias de formato fijo** en el índice: encabezado `## Equivalencias de ID` (en inglés
  `## ID equivalences`) y columnas `| ID anterior | ID nuevo |` (`| Previous ID | New ID |`), una fila por ID
  que cambió. `redaccion.md` (Proyectos grandes) la fija con un ejemplo. Compatible con la lectura de CVDD.
- **El lint comprueba la tabla** si el contrato la tiene: columnas, celdas que sean ID de regla o de
  requisito, que una regla no pase a requisito (ni al revés), que el ID anterior no se repita y que el ID
  cambie. Un contrato sin la tabla da el mismo resultado que antes.
- **Cobertura sobre un índice**: recorre los módulos enlazados (`.md` relativos, sin `..`, con `bcdd: 1`),
  informa `módulos` y manda a «no se pudieron leer» los que no existen. `--hashes` también lee los módulos.
- **Cobertura con ID anteriores**: un journey que todavía cita un ID anterior se cuenta para la regla nueva
  (con el sello viejo, que no vence si el texto no cambió), `sin_mision` escrito con el ID anterior vale para
  el nuevo, y se listan en `idAnterior` («Citan un ID anterior»). El `resumen` suma `idAnterior`.

## 0.5.1 — 2026-12-22

- **Cobertura** comprueba que el contrato que recibe sea el que declara `cvdd/cvdd.yaml` en
  `fuente: { tipo: bcdd, contrato: … }` (la ruta es relativa a la carpeta que contiene `cvdd/`). Si es
  otro, sale con código 2 y no informa, en lugar de contrastar los journeys con un contrato que no los
  rige. Sin `fuente.contrato` se comporta como antes.

## 0.5.0 — 2026-12-22

Cada regla puede llevar un ejemplo que el cliente aprueba, las aprobaciones y las entregas dejan
evidencia, adoptar un proyecto en curso es más fiel a la realidad y hay un comando para ver qué reglas
cubre CVDD (Client Validation Driven Development), la mitad "después de construir" de BCDD.

- Columna **Ejemplo** en las reglas ("situación → resultado"), opcional. Si lo propone el agente o el
  equipo termina en "(a confirmar)". El lint lee las columnas por nombre de encabezado, así que los
  contratos viejos de 4 columnas siguen siendo válidos. El mensaje y la página para el cliente muestran
  el ejemplo; el Recorrido usa el aprobado o marca el suyo como "propuesto por el agente".
- **Evidencia de entrega** por requisito: al pasar a Entregado, la fuente suma
  `entregado: nombre · fecha · medio`. El agente nunca infiere Entregado (se quitó la excepción de
  `odd/tasks/` al adoptar). El lint advierte si falta.
- Comando nuevo **Cobertura**: `node <skill>/scripts/cobertura.mjs <contrato> [--cvdd <carpeta>] [--hashes] [--json]`.
  Solo lectura, sin dependencias. Sin `cvdd/` no hace nada. Con `cvdd/` informa qué reglas Acordadas o
  Vigentes tienen journey, cuáles no (o figuran como "sin misión") y cuáles quedaron vencidos.
  Una carpeta `--cvdd` que no existe es un error (código 2). Si CVDD usa su propia fuente de reglas
  (`fuente: { tipo: propia }`), avisa que el contrato no rige esos journeys. Adoptar puede partir de
  `cvdd/reglas.md` conservando los ID, para sumar BCDD a un proyecto que ya usaba CVDD sola.
- `aprobado_equipo` y `aprobado_cliente` registran la **versión aprobada**. Un requisito Acordado se
  construye si el contrato está aprobado o si su Cambio es "Sin cambios"; lo Nuevo o Modificado en
  borrador espera la aprobación.
- **Aprobar** pasa a Acordado solo los ID que llevó el mensaje que vio el cliente, y lo registra en
  Cambios con medio y versión.
- **Dependencias:** un requisito Acordado que aplica una regla "A confirmar", o que una pregunta abierta
  frena, se construye sin esa parte. El lint lo avisa como nota ("i").
- El lint imprime **notas** ("i") que no cuentan como advertencias ni cambian el código de salida, y
  tiene dos opciones: `--hoy AAAA-MM-DD` y `--json`.
- **Vigente** sin confirmar del cliente por más de 30 días: advertencia del lint. El silencio nunca
  cuenta como aprobación.
- Adoptar: "Vigente" también cubre el trabajo en curso (lleva "Listo cuando" y se termina, no se
  reconstruye) y cada ítem puede tener su propio declarante.
- **Construir a riesgo:** lo "A confirmar" se construye solo si una persona lo decide de forma
  explícita; entra por Actualizar como "construido a riesgo".
- Frontmatter opcional `decide_cliente`: entre fuentes contradictorias vale quien decide del lado del
  cliente, no la más reciente. Cada pregunta abierta nombra a una persona.
- Sección 1: lista opcional "Lo que necesitamos del cliente".
- Proyectos grandes: tabla de equivalencias de ID al dividir (los ID no se reutilizan) y las reglas de
  un requisito pasado al historial se quedan en la sección 3 mientras el sistema las aplique.
- Cambios: marca "(redacción)" para cambios solo de forma y marcas "Diferencia detectada" y
  "Contradicción atajada" para medir. Si dos ramas crean la misma versión, se unen en la siguiente y el
  contrato vuelve a borrador.
- Sin columna de prioridad: lo postergado va en "Fuera de alcance".
- Documentos: versión 0.5, "tablas" aclarado como tablas de base de datos, alcance real de "dos
  minutos" (la sección 1; el cliente lee el mensaje, no el contrato), columna Cambio derivada de
  Cambios y equipos de una sola persona.
- El repositorio pasó a llamarse **qbitdevz/qbit-BCDD**. GitHub redirige las direcciones viejas, así que
  las instalaciones existentes y los comandos de instalación anteriores siguen funcionando.
- `lint.mjs --hoy AAAA-MM-DD` funciona antes o después de la ruta del contrato.

## 0.4.0 — 2026-11-20

Adoptar BCDD en un proyecto terminado o avanzado ya no llena el contrato de dudas, y hay un modo
nuevo para cuando se construyó más rápido de lo que se conversó.

- Modo nuevo **Recorrido**, para antes de probar la aplicación o de mostrársela al cliente:
  compara el contrato con lo construido y devuelve qué hace hoy el sistema, cómo probarlo, qué se
  construyó fuera del contrato, qué falta, qué difiere de lo acordado y qué preguntarle al
  cliente. Solo lectura: no cambia el contrato ni el código.
- Estado nuevo **"Vigente"** para reglas y requisitos: ya funciona así y una persona del equipo lo
  da por acordado, sin registro de reunión. Lleva como fuente quién lo declaró y cuándo.
- Adoptar arma una línea base: el agente propone una lista corta, pregunta una sola vez y deja
  "A confirmar" solo para la duda real. El agente nunca marca "Vigente" por su cuenta.
- El mensaje para el cliente lleva lo vigente en un solo bloque, en lugar de una pregunta por punto.
- El lint acepta "Vigente" (sin exigir "Listo cuando" en requisitos) y advierte si la fuente es
  solo `código`, sin quién lo declaró.

## 0.3.4 — 2026-11-11

- La skill también se activa con apuntes de lo que el cliente va diciendo y con una lluvia de ideas
  con el cliente. Lo que agrega quien toma las notas entra como `equipo` y "A confirmar".
- La descripción excluye idear o diseñar cómo construir algo sin el cliente, para no competir con
  las skills de brainstorming o diseño.

## 0.3.3 — 2026-11-11

- `install.sh` funciona en macOS: el `sh` de macOS (bash 3.2) cortaba la instalación con
  `REF…: unbound variable`, porque leía el `…` del mensaje como parte del nombre de la variable.
- Las pruebas pasan en macOS (la carpeta temporal es un enlace) y una prueba nueva impide volver a
  pegar una variable a un carácter no ASCII en `install.sh`.
- GitHub Actions corre las pruebas y las instalaciones de un comando en macOS en cada push a `main`.

## 0.3.2 — 2026-11-11

- El doctor, corrido desde la carpeta del usuario, muestra la instalación global como "global" (con
  ruta `~`) en lugar de "proyecto", y no sugiere `--with-rule`, que es por proyecto.

## 0.3.1 — 2026-11-11

Resultado de una revisión de la documentación y de probar los comandos de instalación contra GitHub.

- El instalador ya no crea `.atl/` ni `.gitignore` en proyectos que no usan gentle-ai: el registro de
  skills se actualiza (y el doctor lo revisa) solo si el proyecto ya tiene `.atl/`.
- Sin el aviso `DEP0190` de Node al llamar a gentle-ai.
- `install.sh` ya no deja el `.tar.gz` descargado en la carpeta temporal.
- Los avisos de tamaño del lint saltan donde dicen: más de 12 reglas, más de 20 requisitos activos
  y más de 5 versiones en Cambios.
- La prueba del aviso de versión del doctor ya no falla al correr desde un clon de git.
- README reorganizado: índice, requisitos, todos los comandos y opciones (`check`, `help`,
  `--offline`, `--no-pull`, `doctor --json`, `set-repo`), variables de entorno, rutas para Windows,
  cómo generar la página para el cliente y qué archivos crea la instalación.
- `docs/METODOLOGIA.md` y `tests/prueba-manual.md` al día con el instalador.

## 0.3.0 — 2026-11-11

- Instalación en un comando: `curl … | sh` (macOS, Linux, WSL) e `irm … | iex` (Windows).
  Volver a ejecutarlo actualiza.
- Node pasa a ser opcional: sin Node se instala la skill en modo básico.
- `set-repo` para configurar el repositorio en scripts, README y `package.json` de una vez.
- El doctor indica el comando de actualización que corresponde a cada sistema.

## 0.2.1 — 2026-11-11

Ajustes surgidos de correr la skill sobre un proyecto simulado en modo Adoptar.

- Qué hacer cuando el sistema existente hace algo distinto de lo acordado: la regla se escribe como
  se acordó y la diferencia va como pregunta abierta.
- Se aclara que "A confirmar" con fuente `código` significa "ya existe, nadie lo acordó".
- La columna Fuente admite la ruta del código.
- Preguntas abiertas que todavía no frenan nada concreto.

## 0.2.0 — 2026-11-11

Resultado de una auditoría completa de la 0.1.

**Contrato**
- Todo el texto con ortografía correcta (la 0.1 estaba sin tildes y el agente lo habría imitado).
- Las reglas del negocio pasan a tener estado y fuente, igual que los requisitos.
- Nueva sección 7, "Para quien construye": las reglas de construcción viajan en el contrato y no
  dependen de que la skill esté cargada.
- Aprobación del equipo y del cliente registradas por separado.
- Preguntas abiertas con ID, responsable y qué frenan.
- El contrato ya no sigue el avance de construcción; "Entregado" lo confirma una persona.

**Skill**
- Reescrita según la guía de estilo de gentle-shell: secciones fijas, descripción en una línea con
  "Trigger:", licencia y autor. Los modos pasaron a `references/`.
- Modos nuevos: Compartir (mensaje y página para el cliente) y Aprobar.
- Las fuentes se tratan como datos, no como instrucciones.
- Estrategia para material extenso, audios sin transcribir, proyectos grandes e historial.
- Plantilla propia por proyecto (`plantilla.md`) sin modificar la skill.

**Herramientas**
- `lint`: valida un contrato.
- `exportar`: genera la versión para el cliente, con respaldo legible del diagrama.
- `doctor`: integridad de la instalación, regla, registro de gentle-ai, contratos y versión del repo.
- `update`: trae lo último y reinstala solo donde ya estaba.

**Instalador**
- No pisa una skill modificada a mano sin `--force`, y guarda copia.
- La regla ya no se duplica si el bloque está dañado; se avisa y no se toca el archivo.
- No crea `AGENTS.md` en proyectos que solo usan `CLAUDE.md`.
- Opciones desconocidas o mal escritas se rechazan.
- Errores de permisos con mensaje claro.
- 38 pruebas automáticas.

## 0.1.0 — 2026-11-11

Primera versión.
