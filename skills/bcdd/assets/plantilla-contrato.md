---
bcdd: 1
proyecto: [Nombre del proyecto]
cliente: [Nombre del cliente o área]
version: 1
estado: borrador
actualizado: [AAAA-MM-DD]
ultima_fuente: [último material incorporado]
aprobado_equipo:    # nombre · fecha · vN
aprobado_cliente:   # nombre · fecha · medio · vN
# decide_cliente: [nombre y rol de quien decide del lado del cliente]  (opcional)
---

# Contrato de negocio — [Proyecto]

<!-- Solo si se adoptó un proyecto en marcha o faltan fuentes; si no, borrar este bloque:
> **Aviso:** línea base armada a partir de [código / carpeta] y declarada por [nombre] el [fecha]. Sin registro de reuniones anteriores a [fecha].
> Lo marcado "Vigente" ya funciona así y el equipo lo da por acordado. Lo marcado "A confirmar" todavía no fue validado.
-->

## 1. En dos minutos

**Problema que resolvemos:** [Una frase, sobre el negocio.]

**Qué va a notar el cliente:**
- **[Resultado 1]:** [en lenguaje llano]
- **[Resultado 2]:** [...]
- **[Resultado 3]:** [...]

**Fuera de alcance:**
- [Cosa conversada que no entra] — [motivo breve]

**Preguntas abiertas:**
- **P-01:** [Decisión que falta] — responde: [persona] — frena: [REQ o RN que depende de esto]

<!-- Opcional; si no hace falta, borrar este bloque -->
**Lo que necesitamos del cliente:**
- [Dato, acceso o decisión que el cliente tiene que aportar] — para: [REQ o RN]

## 2. Cómo funciona

```mermaid
flowchart TD
    A[Quién inicia y qué hace] --> B{Decisión, en palabras del cliente}
    B -->|Sí| C[Qué pasa]
    B -->|No| D[Qué pasa]
    C --> E[Resultado visible]
```

## 3. Reglas del negocio

| ID | Regla | Ejemplo | Estado | Fuente |
|---|---|---|---|---|
| RN-01 | Cuando [situación], [qué pasa]. | [situación → resultado] | Acordada | [archivo · fecha o minuto · «cita breve»] |
| RN-02 | [Quién] puede / no puede [qué], [límite concreto]. | — | A confirmar | equipo |

## 4. Requisitos

| ID | Requisito | Estado | Cambio | Listo cuando | Reglas | Fuente |
|---|---|---|---|---|---|---|
| REQ-01 | [Qué necesita el negocio] | Acordado | Nuevo | [Condición que cualquiera puede comprobar] | RN-01 | [archivo · fecha o minuto] |

## 5. Cambios

### v1 — [AAAA-MM-DD] — [reunión inicial / adopción]
- Versión inicial.

## 6. Fuentes

- [ruta/] — [qué contiene]
- Externo (no leído por el agente): [Drive, mails, audios sin transcribir…]

## 7. Para quien construye

- Este contrato define el alcance. No se construye nada de "Fuera de alcance" ni lo que esté "A confirmar" o "Descartado".
- Lo "Vigente" ya funciona y no se reconstruye. Cambiarlo es un cambio de alcance: entra por BCDD. Si estaba en curso al adoptar, se termina según su "Listo cuando"; no se rehace.
- Antes de construir un requisito, leé la fuente original que indica su columna Fuente: acá está el resumen, allá el detalle.
- Cada "Listo cuando" y cada regla (RN) asociada al requisito se convierte en una verificación o prueba.
- Si la fuente original contradice una regla o un "Listo cuando", frená y preguntá antes de seguir.
- Un requisito Acordado se construye si el contrato está `aprobado` o si su Cambio es "Sin cambios". Lo Nuevo o Modificado en `borrador` espera la aprobación.
- Si un requisito aplica una regla "A confirmar", o una pregunta abierta lo frena, construilo sin esa parte.
- Lo "A confirmar" se construye solo si una persona lo decide de forma explícita; entra por BCDD como "construido a riesgo".
- No edites este archivo al construir. Los cambios de alcance entran por BCDD.
