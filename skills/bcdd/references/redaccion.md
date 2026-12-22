# Cómo redactar el contrato

Tres lectores tienen que entenderlo sin ayuda: el **cliente** (confirma que eso necesita), quien
**dirige el proyecto** (ve qué entra, qué no y qué cambió) y el **desarrollador** (recupera el mapa
de reglas que ya no arma escribiendo el código). Si una frase la entiende solo uno, reescribila.

Escribí con ortografía correcta, en el idioma del cliente. Si no es español, traducí también los
títulos y los estados, y mantené la numeración de secciones (1 a 7) y los ID.

## Sección 1 — En dos minutos

- **Problema:** una frase, sobre el negocio y no sobre el software.
- **Qué va a notar:** 3 a 5 resultados que el cliente va a poder ver o hacer.
- **Fuera de alcance:** todo lo conversado que no entra, con su motivo. No la dejes vacía sin preguntar.
- **Preguntas abiertas:** ID (P-01), la persona que responde (con nombre; no alcanza "el cliente") y
  qué requisito o regla frena. Si todavía no frena nada concreto, decilo en pocas palabras.
  Formulalas para que se respondan en una línea.
- **Lo que necesitamos del cliente** (opcional): datos, accesos o decisiones que el cliente tiene que
  aportar, y para qué REQ o RN.
- Límite: unas 300 palabras. Si se pasa, sobra detalle.

## Sección 2 — Cómo funciona

Un `flowchart` de Mermaid de hasta unos 12 nodos, con palabras del cliente. Si el proceso es un ida
y vuelta entre partes, `sequenceDiagram`. Sin nombres de sistemas internos ni términos técnicos.

## Sección 3 — Reglas del negocio

Es el centro del contrato.

- Una regla por fila: "Cuando [situación], [qué pasa]" o "[Quién] puede / no puede [qué]".
- Con los números y límites que dio el cliente: montos, plazos, porcentajes, roles.
- Valor no definido: escribí "a definir", estado "A confirmar" y abrí una pregunta. No lo inventes.
- Excepciones y casos borde son reglas propias, no una cláusula escondida.
- **Ejemplo** (opcional, "—" si no hace falta): una línea "situación → resultado". Puede usar nombres y
  montos ilustrativos; los umbrales y valores de negocio no se inventan. Si lo propone el equipo o el
  agente, termina en "(a confirmar)".
- Entre 5 y 12 reglas por contrato; si hay más, ver Proyectos grandes.
- Estados: **A confirmar**, **Vigente**, **Acordada**, **Descartada**. "Vigente": ya funciona así
  y una persona del equipo lo da por acordado, sin registro de reunión. Solo se marca cuando esa
  persona lo declara, nunca por lo que muestra el código.

Ejemplo bien escrito: «Almacén Sur tiene $50.000 de crédito y pide $80.000 → el pedido espera la aprobación del encargado (a confirmar)».

| Mal | Bien |
|---|---|
| El sistema valida el crédito | Cuando un pedido hace que el comprador supere su límite, queda frenado hasta que el encargado lo aprueba |
| Manejo de permisos por rol | Cada vendedor ve únicamente a sus propios compradores |
| Descuentos configurables | El descuento máximo sin autorización es 10 %; por encima lo autoriza el gerente |

## Sección 4 — Requisitos

- **Requisito:** qué necesita el negocio, no cómo se hace. Los requisitos de calidad que el negocio
  pide (tiempos de respuesta, disponibilidad, quién puede ver qué) también van como REQ, con su
  "Listo cuando" medible.
- **Estado:** A confirmar, Vigente, Acordado, Entregado, Descartado. El contrato no sigue el avance
  de construcción; "Entregado" se marca solo cuando una persona lo confirma, y su Fuente suma la
  evidencia (ver Punteros de fuente). "Vigente" es para lo que ya funcionaba o ya se estaba
  construyendo al adoptar BCDD: una fila por capacidad. Si funciona, sin "Listo cuando" (va "—");
  si estaba en curso, lleva "Listo cuando" y se termina.
- **Cambio:** respecto de la versión anterior — Nuevo, Modificado, Sin cambios, Eliminado. Se deriva
  de la entrada de Cambios de esta versión: lo que no figura ahí es "Sin cambios".
- **Listo cuando:** una condición que cualquiera puede comprobar. No sirven "funciona bien" ni
  "validado en demo".
- **Reglas:** los RN que ese requisito debe cumplir. Toda regla Acordada debería estar asociada a
  algún requisito.

## Punteros de fuente

Formato: `archivo · fecha o minuto · «cita breve»`. La cita, de hasta 10 palabras, es opcional y
sirve para encontrar el pasaje. Otros valores: `equipo` (lo propuso quien dirige o desarrolla; en
lo "Vigente" lleva quién lo declaró y cuándo: `equipo · Ana · 2026-04-01`),
`código` (se dedujo del sistema existente; podés agregar la ruta para que el desarrollador lo
encuentre: `código · src/reservas.js`). La columna Fuente es el único lugar del contrato donde van
rutas de archivos. Nunca cites pasajes largos.

**Entregado:** al pasar un requisito a Entregado, su Fuente suma `entregado: nombre · fecha · medio`
(por ejemplo `entregado: Ana · 2026-05-02 · mail`). El medio puede ser una tarea cerrada o
`misión CVDD J-NN · cvdd/aceptaciones/<fecha>-J-NN.json`. Lo confirma una persona; el agente no lo infiere.

## Sección 5 — Cambios

La versión más nueva arriba. Marcas que se usan al escribir las entradas:

- **(redacción):** cambio solo de forma (ortografía, claridad); no altera el alcance. En una regla o
  un ejemplo, solo cuenta si cambian espacios, mayúsculas o tildes; eso no altera el sello de CVDD.
- **Diferencia detectada:** el sistema hace algo distinto de lo acordado.
- **Contradicción atajada:** dos fuentes se contradecían y se resolvió antes de escribir.

## Proyectos grandes

Si el contrato supera unos 20 requisitos activos o hay módulos claramente independientes, dividí:

- `bcdd/contrato.md` queda como índice: problema general, resultados y una tabla de módulos con su
  estado y enlace.
- `bcdd/<módulo>.md` es un contrato completo por módulo, con su propio frontmatter `bcdd: 1`.
- Los ID llevan prefijo del módulo: `VEN-REQ-01`, `VEN-RN-01`.
- Al dividir un contrato existente, el índice lleva una tabla de equivalencias con formato fijo (ver
  abajo). Los ID anteriores no se reutilizan.

**Tabla de equivalencias.** Va en el índice, bajo el encabezado `## Equivalencias de ID` (en inglés
`## ID equivalences`), con las columnas `| ID anterior | ID nuevo |` (en inglés `| Previous ID | New ID |`):

```markdown
## Equivalencias de ID

| ID anterior | ID nuevo |
|---|---|
| RN-02 | VEN-RN-02 |
| REQ-01 | VEN-REQ-01 |
```

Una fila por cada ID que cambió, reglas y requisitos. Cada celda es un ID válido (`RN-NN` o `REQ-NN`,
con o sin prefijo de módulo); una regla pasa a una regla y un requisito a un requisito; el ID anterior
no se repite y es distinto del nuevo. El lint lo comprueba, y la cobertura lo usa para seguir los
journeys que todavía citan un ID anterior.

Proponé la división antes de hacerla.

## Historial

Para que el archivo siga siendo liviano: cuando Cambios tenga más de 5 versiones, o haya más de 15
requisitos Entregados, mové lo más viejo a `historial.md` junto al contrato y dejá una línea que lo
indique. Los ID no se reutilizan aunque la fila ya no esté. Las reglas de un requisito movido al
historial se quedan en la sección 3 mientras el sistema las aplique.

## Plantilla propia

Si existe `plantilla.md` en la carpeta del contrato, usala en lugar de `assets/plantilla-contrato.md`.
Así un equipo adapta el formato sin modificar la skill.
