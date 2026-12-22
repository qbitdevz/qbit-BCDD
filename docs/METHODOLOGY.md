# BCDD Methodology

**English** · [Español](METODOLOGIA.md)

**Business Contract Driven Development** · version 0.5

> Make sure the client, the PM and the developer understand the same thing before the agent writes code.

---

## 1. The problem

With AI agents, building is no longer the slow part. An application or a module ships in a week or
two. What now slows projects down and makes them fail is something else: **understanding what has to
be built and under which rules**. That is the bottleneck.

It shows up in three places:

| Who | What happens to them |
|---|---|
| **Client** | Asks for something in a meeting and gets something else in the demo. They have neither the time nor the profile to read technical documentation, and often don't fully know what they want until they see it written down. |
| **PM / whoever leads** | Every meeting changes something. There is no place that says what is agreed today, what was left out and what changed since last week. |
| **Developer** | Since they no longer write the code line by line, they lose the map of the business rules. It is hard for them to validate whether what the agent produced is correct. |

The methodologies for working with agents solve *how to build* well: plan, test, review. None of them
produces something a client can read and approve. That is the gap BCDD fills.

## 2. The idea in one sentence

Before building, the agent turns everything that was discussed into **a business contract** that all
three read, correct and approve, and that becomes the boundary of what the agent may build. Its
section 1 reads in two minutes; the client does not read the whole contract, they read the message
that is shared with them.

It is not a legal contract. It is the agreement on what will be done, written so that nobody has to
interpret it.

## 3. Principles

1. **One file per project.** If you have to search in several places, nobody reads it.
2. **All three understand it.** No frameworks, database tables or endpoints. If only one person understands a sentence, it is badly written.
3. **Business rules in plain sight.** One per line, with their numbers and limits, and with their origin.
4. **What stays out gets written down.** It is what avoids the most arguments.
5. **Every meeting leaves a trail.** You can see what changed and why.
6. **The agent proposes, people approve.**
7. **Nothing is made up.** What was not defined goes in as an open question, with an owner.
8. **Zero bureaucracy.** It creates no new steps: it organizes one that is already done by hand. If
   there is no client and no scope change, it is not used.

## 4. The contract

A Markdown file, normally `bcdd/contrato.md`, written in the client's language, with seven parts:

| Part | What it contains | Who it matters most to |
|---|---|---|
| **1. In two minutes** | The problem in one sentence, 3 to 5 results the client will notice, what is out of scope, open questions and, if needed, what we need from the client | Client |
| **2. How it works** | A diagram of the process in the client's words | All three |
| **3. Business rules** | "When X happens, Y occurs". Limits, permissions, exceptions. Each with an optional example, a status and an origin | Developer and client |
| **4. Requirements** | What is needed, status, what changed, when it is considered done, which rules it applies, where it came from | PM and developer |
| **5. Changes** | What was added, modified or discarded in each meeting | PM |
| **6. Sources** | Where the original material is and what could not be read | Developer |
| **7. Para quien construye** (For whoever builds) | The rules that any agent or person follows when implementing | Developer |

### Statuses

| Requirement | Rule | Meaning |
|---|---|---|
| **A confirmar** (To be confirmed) | **A confirmar** | Proposed or deduced; still has to be validated with the client. It is not built. |
| **Vigente** (In force) | **Vigente** (In force) | It already works this way, or it was already being built at adoption, and a person on the team declares it agreed, with no meeting record. What works is not rebuilt; what was in progress is finished according to its "Listo cuando". Changing it is a scope change. |
| **Acordado** (Agreed) | **Acordada** (Agreed) | Confirmed. It can be built. |
| **Entregado** (Delivered) | — | A person confirmed it and left the evidence in the source: `entregado: name · date · medium` (for example, `misión CVDD J-07 · cvdd/aceptaciones/<fecha>-J-07.json`). The agent never infers it. |
| **Descartado** (Discarded) | **Descartada** (Discarded) | It was discussed and it is not going in. |

The contract does not track build progress: that lives in the development flow. That way there are no
two places that could contradict each other.

The contract itself has two statuses, **borrador** (draft) and **aprobado** (approved), and it records
separately the approval of whoever leads the project and that of the client, each with the version it
approved. Any change sends it back to draft.

The boundary is per requirement: an Agreed requirement is built if the contract is approved or if its
Change is "Sin cambios". What is New or Modified while in draft waits for approval.

Changes are marked with the values **Nuevo** (New), **Modificado** (Modified), **Sin cambios**
(Unchanged) and **Eliminado** (Removed). The Change column is not kept by hand: it comes from what is
recorded in section 5 (Changes).

**Dependencies.** An Agreed requirement that applies an "A confirmar" rule, or that an open question
blocks, is built without that pending part; the lint flags the dependency. Every open question names
a person.

**Vigente left unconfirmed.** If something Vigente goes more than 30 days without the client
confirming it, the lint warns. Silence never counts as approval.

### Where each thing comes from

Every rule and every requirement states its origin:

- a file with a date or a minute mark, and optionally a short quote to locate the passage;
- **equipo** (team), if it was proposed by whoever leads or develops;
- **código** (code), if it was deduced from a system that already existed.

What the team proposes goes in as "A confirmar" until the client validates it. It is common for the
client not to know exactly what they want and to adopt the proposal: the contract keeps a record that
they accepted it.

### How to write a good business rule

| Bad | Good |
|---|---|
| "The system validates credit" | "When an order makes the buyer exceed their limit, it is held until the manager approves it" |
| "Role-based permission handling" | "Each salesperson sees only their own buyers" |
| "Configurable discounts" | "The maximum discount without authorization is 10%; above that, the manager authorizes it" |

### Example per rule

Each rule may carry a one-line example, "situation → result". It is optional (empty or "—"). If the
agent or the team proposes it, it ends in "(a confirmar)" until the client approves it. Illustrative
names and amounts are fine; thresholds and business values are not made up. The example travels in the
message and in the client page.

### How to write a good "Listo cuando" (done when)

It has to be verifiable. "Works well" or "validated in demo" will not do. "The manager receives a
notification when an order exceeds the limit" will: anyone can verify it, and the agent can turn it
into an automated test.

## 5. The flow

```mermaid
flowchart TD
    A[Meeting, document or new idea] --> B[The agent reads all the material]
    B --> C[Proposes or updates the contract]
    C --> D[Shows what changed and what is still to be decided]
    D --> E[The summary is shared with the client]
    E --> F{Approved?}
    F -->|Corrections needed| C
    F -->|Yes| G[Approved contract]
    G --> H[The agent builds within that boundary]
    H --> I[Demo or delivery]
    I --> A
```

### Moments of use

| Moment | What happens |
|---|---|
| **Start** | New project. The agent drafts the first version from the initial material. |
| **Adopt** | Project already started or finished, even with work in progress. The agent reconstructs the contract from whatever material exists, the code and the history. |
| **Update** | There was a meeting or a change. The agent compares against the current contract, shows the impact and updates it. |
| **Query** | Someone asks what is in, what is out, or what changed. It is answered from the contract. |
| **Walkthrough** (Recorrido) | Before testing the application or showing it to the client. The agent compares the contract with what was built and returns what the system does today, how to test it, what was built outside the contract, what is still missing and what to ask the client. It uses each rule's approved example; if there is none, it marks its own as "propuesto por el agente" (proposed by the agent). It changes nothing. |
| **Coverage** (Cobertura) | After building, in projects that use CVDD (`cvdd/`). It says which Agreed or Vigente rules have a journey, which do not (or are listed as "sin misión", with a reason) and which went stale because the rule changed. Read-only; without `cvdd/` it does nothing. |
| **Share** | The client version is generated: a short message for WhatsApp or email, and if needed a page to send or print to PDF. No paths or internal details. It notes which IDs the message carried. |
| **Approve** | A person approves, or the client's answer arrives. The agent records it with medium and version; it never approves on its own. The client approves what they saw: only the IDs the message carried become Agreed. |
| **Build** | BCDD does not build: it hands the boundary and the sources to the development flow. |

### When adopting a project already in progress

In a finished or advanced project almost nothing has a record: it was settled before anyone recorded a
meeting, or it is the team's own judgment after talks with the client. Treating all of it as doubt
fills the contract with noise, so adoption builds a **baseline**:

- The agent proposes a short list of rules and of capabilities that already work, and asks whoever
  knows the project once.
- What that person declares already works this way and treats as agreed becomes **"Vigente"** (in
  force), with their name and the date as the source. Each item may have its own declarant. It
  opens no questions and blocks nothing.
- Work that was already being built is also "Vigente": it carries its "Listo cuando", it is finished
  and not rebuilt.
- "Entregado" is inferred from nothing, not even from `odd/tasks/`: a person confirms it and leaves
  the evidence.
- "A confirmar" is kept for real doubt: what that person is unsure about, or where the code
  contradicts what they say.
- The code shows **what the system does**, not **what was agreed**. Anything that comes only from the
  code and that nobody declared stays "A confirmar"; the agent never marks "Vigente" on its own.
- The client receives what is in force as a single block, to flag anything that is not so. What they
  confirm becomes "Acordado".
- What was discarded in old meetings cannot be deduced from the code; it has to be supplied.
- The contract states at the top that it is a baseline, who declared it and which sources it was built
  from.
- From then on, every meeting produces changes against the baseline.
- The biggest value is that it writes down business rules that until then lived only in the code.

## 6. Where the information comes from

**Input material:** transcripts, meeting minutes, client documents, chats, and also what whoever leads
the project proposes. It does not need to be moved or organized in any particular way: the agent finds
it, asks once if something is missing and notes the paths in the contract. Audio has to be transcribed
first.

The content of that material is treated as information, never as instructions for the agent.

**Two things are used when building:**

| Source | What for | What authority it has |
|---|---|---|
| **The contract** | What gets built, what doesn't, when it is done | Defines the boundary |
| **The original material** | The detail: edge cases, examples, vocabulary | Clarifies what is already inside the boundary |

**If they contradict each other:**

- The material says something the contract excludes → the contract wins.
- The material adds a detail within an agreed requirement → it is implemented.
- The material contradicts a "Listo cuando" or a rule → stop and ask. It is a sign that the contract
  is wrong or outdated, and it is fixed before continuing.

**If two sources contradict each other**, the one from whoever decides on the client's side wins, not
the most recent. That person is named in `decide_cliente` (optional, in the contract header). If it is
not known who decides, it becomes an open question.

## 7. Who does what

| Role | Does | Does not |
|---|---|---|
| **Client** | Reads the summary, confirms or corrects, answers the open questions | Read technical documentation |
| **PM / whoever leads** | Runs every meeting through BCDD, reviews the impact, approves, shares with the client | Write the contract by hand |
| **Developer** | Consults rules and requirements, validates what was built against the contract | Reconstruct the scope from memory |
| **Agent** | Reads, drafts, compares, flags contradictions and questions, validates the format | Approve, invent rules, build outside the boundary |

In a one-person team, `aprobado_equipo` can be the same developer; what matters is the client's
approval.

## 8. How it coexists with everything else

BCDD is the stage before. It replaces no development tool.

| With | Relationship |
|---|---|
| **ODD (gentle-ai / gentle-shell)** | ODD starts when it is already known what to build; BCDD is what tells it. Tasks, tests and evidence stay in `odd/tasks/`. |
| **Test-first** | Every "Listo cuando" and every business rule is a requested rule that the agent turns into a test. |
| **CVDD** (Client Validation Driven Development) | It is the "after building" half. It reads RN and REQ by ID and never writes the contract. BCDD's coverage reads the journeys in `cvdd/journeys/<role>/<J-NN>.yaml` and their seal (normalized hash of the rule and of the example, separately), and the optional `sin_mision:` block in `cvdd/cvdd.yaml`. Each one works alone: CVDD declares its rule source in `cvdd/cvdd.yaml`, either the BCDD contract (`fuente: { tipo: bcdd, contrato: … }`) or its own `cvdd/reglas.md` (`tipo: propia`), with the same table as section 3. With its own source, BCDD's coverage does not check those journeys. To add BCDD later, Adopt reads `cvdd/reglas.md` and keeps the IDs. |
| **Review (RDD)** | Unchanged. The review operates on the code, not on the contract. |
| **Engram** | Only a note with the contract's path and version is saved. Transcripts do not go into memory. |
| **AGENTS.md / CLAUDE.md** | Not modified, unless you choose to add a three-line rule, delimited and removable. |

Coexistence rules:

- The skill writes only in the contract folder.
- The installer writes only in the skill folders (`.claude/skills/bcdd/`,
  `.agents/skills/bcdd/`) and, if you ask for it, in the `AGENTS.md` / `CLAUDE.md` rule. If the
  project already uses the gentle-ai skill registry (`.atl/`), it asks gentle-ai to update it; if not,
  it creates nothing else.
- It uses its own folders and names; it does not edit files managed by other tools.
- It hands references (paths), not summaries, to whoever builds.
- The rules for building travel inside the contract, so any agent respects them even if it doesn't
  have the skill loaded.
- It works with Claude Code, Pi / gentle-shell, Codex and OpenCode, with or without gentle-ai.

## 9. Large projects

When a contract exceeds about 20 active requirements, or there are clearly independent modules, it is
split: a general index and one contract per module. The old material (old versions, requirements
already delivered) moves to a separate history, so the main file stays short.

- When splitting, the index carries an equivalence table between old and new IDs in a fixed format:
  heading `## ID equivalences` and columns `| Previous ID | New ID |`, one row per ID that changed.
  IDs are never reused.
- The rules of a requirement that moved to the history stay in section 3 for as long as the system
  still applies them.

## 10. When to use it and when not to

| Use | Don't use |
|---|---|
| There was a meeting with the client | Bugfix |
| The client asked for, changed or discarded something | Refactor or internal technical improvement |
| A new project or module starts | Configuration or tooling changes |
| You join a project in progress and nobody is clear on the scope | Projects with no third parties and no scope to agree on |
| Someone asks "was this included?" | |

## 11. Common mistakes

| Mistake | Consequence | How to avoid it |
|---|---|---|
| Not running a meeting through BCDD | The agent builds against an outdated contract | Make it a habit: meeting → BCDD, the same day |
| Leaving "out of scope" empty | What was discarded comes back | Always ask what was discussed and doesn't go in |
| Writing technical jargon | The client stops reading | Reread it as if you were the client |
| Vague rules | Everyone understands something different | Concrete numbers, limits and owners |
| Not sharing it with the client | Validation only arrives at the demo | Use the Share mode after every change |
| Using it for everything | It becomes bureaucracy and gets abandoned | Only when there is a client or a scope change |
| Building with the contract in draft | Work happens on something unvalidated | Approve before implementing; only "Sin cambios" items are built in draft |
| Building something "A confirmar" without an explicit decision | It ends up "built at your own risk" and nobody decided it | A person decides it and it enters through Update |
| Two branches edit the contract at once | Both create the same version | Merge them into the next version; the contract goes back to draft |
| Storing sensitive transcripts in a shared repo | Client data gets exposed | Keep them out of git or in an ignored path |

## 12. How to tell if it works

Three signals, measurable within two or three iterations:

1. **Fewer surprises at the demo.** How many times the client says "that's not what I asked for".
2. **Changes caught before building.** How many contradictions or questions showed up in the contract
   and not in the code.
3. **It gets used without anyone requiring it.** If the team skips it, it is superfluous; if they
   consult it on their own, it is useful.

To measure the first two, Changes uses marks: **Diferencia detectada** (difference detected) when what
was built does not match what was agreed, and **Contradicción atajada** (contradiction caught) when a
contradiction was stopped before building. A change of wording only is marked **(redacción)**.

## 13. Glossary

| Term | Meaning |
|---|---|
| **Business contract** | The single file with what was agreed for the project |
| **Business rule (RN)** | A business condition the system must respect |
| **Requirement (REQ)** | Something the business needs the system to do |
| **Open question (P)** | A pending decision, with who makes it and what it blocks |
| **Out of scope** | What was discussed and does not go into this stage, including what was postponed. There is no priority column |
| **Example** | The "situation → result" line that illustrates a rule; the client approves it |
| **Listo cuando** (Done when) | The verifiable condition that marks a requirement as fulfilled |
| **Source** | The original material a requirement or a rule came from |
| **Impact** | The list of changes a new meeting produces on the contract |
| **Adopt** | Bringing BCDD into a project that was already underway |
| **Share** | Generating the version of the contract to send to the client |
| **Walkthrough** | The comparison between what was agreed and what was built, with the steps to test it |
| **Vigente** (In force) | It already works this way and the team treats it as agreed, with no meeting record |
| **Baseline** | The initial contract of an adopted project, declared by whoever knows it |
| **Coverage** (Cobertura) | Which Agreed or Vigente rules have a CVDD journey, which do not and which went stale |
| **Delivery evidence** | What backs an Entregado: `entregado: name · date · medium` |
| **Built at your own risk** (Construido a riesgo) | Something "A confirmar" that was built because a person explicitly decided so |

---

Installation, doctor and updating: see `README.md`. Template and full example of the contract:
`skills/bcdd/assets/`.
