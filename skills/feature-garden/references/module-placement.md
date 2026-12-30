# Module Placement

Before deciding, read `feature-garden.config.yaml` and [Libraries](./libraries.md) to understand the existing libraries and their responsibilities.

## Decision Flow

1. If the module belongs to an existing library's concern, put it there.
2. If modules directly inside one feature need it, keep it there as a local module or a nested feature used by that parent.
3. If separate feature subtrees need to import the same code, including sibling features, ask whether the reuse would violate SRP. If the answer is yes or uncertain, keep local implementations and accept duplication.
4. If reuse preserves one stable responsibility, create a focused library when no existing library fits. A business library may combine multiple libraries through explicitly declared, acyclic dependencies.
5. Consider promotion to a root feature only in the exceptional cases below. Do not use it as the default answer to cross-feature reuse.

## Exceptional Promotion to a Root Feature

Promotion is appropriate when a large, cohesive subtree of an existing feature is already recursively decomposed and must be reused independently, or when a business library has grown so complex that many private modules need recursive decomposition behind a narrow public API. File count alone is not a reason to promote.

Move the cohesive unit under `features/` as a root feature. Put the consumer-facing contract in a suitable library. The app layer acts as the composition root: it imports the implementing feature's public API and injects it into consumers through props, callbacks, or a provider. Consumers do not import another root feature directly.

When a contract is needed deep inside a feature, a context contract may live in a library and the app can supply its implementation. Do not wire one child feature to another inside the feature tree. Review app-level wiring in addition to running ESLint, because static imports do not reveal every injected dependency.

## Reuse Within a Single Feature

Modules directly inside one feature can share a local module or import the same nested feature through its public entry point. A parent can compose its own child features, but a child cannot import modules from its parent or a sibling. If sibling features both need to import the same code, reconsider their boundaries, extract a focused library when the reuse preserves SRP, or keep separate implementations.

## Key Heuristics

- Domain logic with no infrastructure dependencies often belongs in a domain library.
- Data access or caching often belongs in an API library.
- A domain-independent UI primitive often belongs in a UI library.
- A small, cohesive business capability reused across features can have its own business library, even when it composes UI and API modules.
- If a library needs a recursive tree of private modules, consider the exceptional promotion above.
- If reuse may be coincidental, keep implementations local and revisit later.
