# Feature Garden Core

Feature Garden is an opinionated, tree-based, modular architectural methodology for structuring front-end applications.

- [Terminology](#terminology)
- [Goal](#goal)
- [Core Idea](#core-idea)
- [Libraries vs Features](#libraries-vs-features)
- [Feature Tree](#feature-tree)
- [Rules](#rules)

## Terminology

- **Architectural module** — an independent structural unit of the system that encapsulates functionality behind a public interface
- **Module** — an architectural module implemented as a single file
- **Feature** — an architectural module implemented as a folder that organizes modules and nested features
- **Library** — a collection of modules grouped around a single concern
- **External library** — package installed via a package manager like npm
- **Directed acyclic graph (DAG)** — a graph where modules are connected by directional dependencies, and following those dependencies can never lead back to the same module

## Goal

The goal of Feature Garden is to manage the application's structural complexity by controlling module visibility.

## Core Idea
The application consists of three layers:

- **Libraries** — provide reuse
- **Features** — define structure
- **App** — composes the application

### Libraries

Libraries serve two purposes:

- **Reuse** — provide building blocks shared across features
- **Encapsulation** — act as facades over external libraries, infrastructure,
  or domain knowledge, hiding them from the rest of the application

Each library represents a clear application concern, such as UI, API, or domain.

Libraries are typically independent and unaware of each other.
However, dependencies between libraries are allowed.

### Features

All folders at any depth inside the features layer are features. Technical folders like `ui`, `api`, or `model` are not allowed.

Features are the main mechanism for managing structural complexity.
They compose library modules into cohesive architectural modules.
Root-level features typically represent user-facing capabilities.
Modules inside a feature are private by default and become public only through the feature’s public entry point (`index.ts`).
Features can be nested, forming a [Feature Tree](#feature-tree) that helps manage complexity.

Features live in `features/`. A root-level feature is imported by the app layer, while a nested feature is imported only by its immediate parent through its public entry point. Independent root-level features do not import one another.

### App
The App layer is the application's composition root: it composes features into the final application and supplies their dependencies. Composition should follow the framework’s conventions and mechanisms.

It selects implementations and wires them to consumers through explicit contracts, props, or providers. It also configures application-wide providers, stores, clients, and other global setups. Cross-feature composition belongs in this layer.

## Libraries vs Features

| Property | Library | Feature |
| --- | --- | --- |
| **Design priority** | Direct reuse of individual modules | Encapsulation of internal modules |
| **Cross-feature reuse** | Direct imports | Composition in the app layer |
| **Recursive decomposition by default** | ❌ | ✅ |
| **Same-layer dependencies** | Explicit DAG | Tree |
| **Typical public API** | Often broad, exposing individual modules directly | A small, focused interface that hides substantial functionality |
| **Information hiding** | Opt-in (`_` prefix) | By default (`index.ts`) |

## Feature Tree

Dependencies form a directed graph. In a healthy codebase, this graph must not have cycles. Such a graph is a directed acyclic graph, or DAG.

A tree is a DAG with an additional constraint: each node can have only one parent.

This constraint dramatically limits complexity. A connected module dependency DAG with `n` modules can have from `n - 1` up to `O(n²)` dependency edges. A tree always has exactly `n - 1` edges, keeping relationships linear and predictable.

Can we make a DAG visible in the project folder structure? Not really. A folder structure is naturally a tree, while a DAG can contain arbitrary acyclic relationships.

Conveniently, UI composition is often tree-shaped: the DOM is a tree, and component-based UI is usually described as a tree of components.

What if we could simplify the dependency DAG into a tree and express it explicitly through the folder structure? This is the core idea of Feature Garden.

To make this work, Feature Garden enforces strict import rules inside a feature:

- Modules inside a feature must not import from the parent feature. Restrict `..**`.
- Modules inside a feature must not import private modules from nested features. Restrict `./*/**`.

This enables symmetric isolation:

- A nested feature does not know its location in the tree.
- A parent feature does not know its child features' internal structure.

This combination of symmetric isolation and explicit tree structure gives Feature Garden unique properties:

- **Local decomposition** — a growing feature can be split inward into nested features without exposing internal complexity to the rest of the app.
- **Scoped names** — nested feature names describe local responsibility instead of carrying their parent context as a prefix.
- **Simple promotion** — a nested feature can move to the root of `features/` without changing imports inside its subtree, because it does not depend on its parent. Cross-feature use, when needed, is then wired in the app layer.
- **Nesting is cheap** — depth does not make any import paths longer, so nested features avoid common deep nesting issues.

Unlike layer-based approaches like FSD, where isolation applies primarily between slices of the same layer, these properties hold recursively at every nesting level.

These advantages are powerful, but trees are not universal enough to represent the full dependency graph of a real application. Feature Garden’s trade-off is to use trees by default, and fall back to libraries and feature composition in the app layer when reuse requires a more general DAG.

## Rules

Allowed dependency directions between layers:

```mermaid
graph LR
    libs["libs"]
    app["app"]

    features["features"]

    features --> libs
    app --> features
    app --> libs
```

| Rule | Enforced by |
| --- | --- |
| Module imports must form a directed acyclic graph. | Linter (`import-x/no-cycle`) |
| Imports between layers must follow the directions above. | Linter (`boundaries/dependencies`) |
| Dependencies between libraries must be explicitly declared. | Linter (`boundaries/dependencies`) |
| App imports only root features through their public entry points. | Linter (`boundaries/dependencies`) |
| Feature modules cannot import from their parent: `..**` is restricted. | Linter (`no-restricted-imports`) |
| Feature modules cannot import private modules of child features: `./*/**` is restricted. | Linter (`no-restricted-imports`) |
| Feature modules cannot import through the features-root alias: `@/features/**` is restricted. | Linter (`no-restricted-imports`) |
| Folders at any depth inside `features/` represent features; technical folders are not allowed there. | Review / agent |
| Cross-feature dependency injection and composition happen only in the app layer. | Review / agent |

## Read next

- [Engineering Guide](./engineering-guide.md) — learn how to apply Feature Garden in real projects.
